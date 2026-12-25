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

// Continuous Step 11 -> Finale constants (exact gravity & drop rhythm continuity with normal steps)
const OUTRO_GRAVITY = GRAVITY; // identical Newtonian weight & hang time as Steps 0..11
const OUTRO_DROP_Y = COL_STEP_DROP_Y; // exact same 265-unit vertical step drop onto the mountain plateau
const OUTRO_TOUCHDOWN_OFFSET_X = COL_SPACING_X - ROLL_STOP_DIST; // exact same +436 horizontal arc as a normal step!
const OUTRO_ROLL_TRAVEL_DESKTOP = 780; // long lateral tracking roll so camera genuinely leaves the column behind
const OUTRO_ROLL_TRAVEL_COMPACT = 470;
const OUTRO_HERO_ZOOM_DESKTOP = 1.04; // sweeping hero push-in after wide establishing crane
const OUTRO_HERO_ZOOM_COMPACT = 0.98;
const OUTRO_POISE_SEC = 0.58; // quiet sculptural stillness before transformation begins
const OUTRO_MORPH_SEC = 1.32; // slow, understated morph into flat #CF5A2E rounded diamond
const OUTRO_HANDOFF_FADE_SEC = 0.14; // brief overlap under crisp vector SVG handoff

// Exact official Atrium diamond geometry (in 45°-rotated space: half=80, cr=28 -> matches MARK_DIAMOND)
const BRAND_ORANGE_RGB: readonly [number, number, number] = [207, 90, 46]; // #CF5A2E
const LOCKUP_DESKTOP_SVG_H = 82;
const LOCKUP_DESKTOP_VIEWBOX_H = 625;
const LOCKUP_DESKTOP_OPTICAL_Y = 0.465;
const LOCKUP_MOBILE_SVG_H = 128;
const LOCKUP_MOBILE_VIEWBOX_H = 1144;
const LOCKUP_MOBILE_MARK_SCALE = 0.8;
const LOCKUP_MOBILE_OPTICAL_Y = 0.43;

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
  | 'outro_poise'
  | 'outro_morph'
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
  // Continuous launch outro state (zero cut from Step 11 ball/column)
  outroElapsed: number;
  outroGroundY: number;
  outroTouchdownX: number;
  outroRestX: number;
  outroColX: number;
  outroColY: number;
  outroTipX: number;
  outroLipX: number;
  outroFreefallVx: number;
  outroGroundLeftWorldX: number; // starts right past Step 11 column (remaining content space)
  outroGroundExpand: number; // 0 = right content-zone slab, 1 = full-screen edge-to-edge ground
  outroGroundAlpha: number;
  outroGroundRisePx: number; // subtle bottom-bezel entrance mirroring opening launch terrace
  outroGroundDropPx: number;
  outroCenterBlend: number; // 0 = left 36vw anchor, 1 = dead viewport center w*0.5
  outroMorphT: number; // 0 = 3D lit ceramic sphere, 1 = exact flat #CF5A2E rounded diamond
  outroPoiseSec: number;
  outroDoneSec: number;
  outroNotified: boolean;
  outroMorphStartX: number;
  outroMorphStartY: number;
  outroMorphStartR: number;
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
    outroGroundY: initialPos.y + OUTRO_DROP_Y,
    outroTouchdownX: initialPos.x + OUTRO_TOUCHDOWN_OFFSET_X,
    outroRestX: initialPos.x + OUTRO_TOUCHDOWN_OFFSET_X + (compact ? OUTRO_ROLL_TRAVEL_COMPACT : OUTRO_ROLL_TRAVEL_DESKTOP),
    outroColX: initialPos.x,
    outroColY: initialPos.y,
    outroTipX: initialPos.x + CAP_RX * 0.96,
    outroLipX: initialPos.x + CAP_RX * 0.72,
    outroFreefallVx: 480,
    outroGroundLeftWorldX: initialPos.x + CAP_RX + 92,
    outroGroundExpand: 0,
    outroGroundAlpha: 0,
    outroGroundRisePx: 0,
    outroGroundDropPx: 0,
    outroCenterBlend: 0,
    outroMorphT: 0,
    outroPoiseSec: 0,
    outroDoneSec: 0,
    outroNotified: false,
    outroMorphStartX: 0,
    outroMorphStartY: 0,
    outroMorphStartR: 0,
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

      // 1. Clear transparent when layered over ThermalGradientCanvas, or fill solid #FAF9F7
      if (transparentBackdrop) {
        ctx.clearRect(0, 0, w, h);
      } else {
        ctx.fillStyle = STAGE_BG;
        ctx.fillRect(0, 0, w, h);
      }

      // When rendered fullscreen behind the right panel, anchor cleanly inside the left 36vw focal zone;
      // during launch outro, glide smoothly from left anchor to exact viewport center w * 0.50
      const stageW = fullscreen ? Math.min(500, Math.max(340, w * 0.36)) : w;
      const baseScale = compact
        ? Math.min((w * 0.42) / (CAP_RX * 2), (h * 0.62) / 360)
        : Math.min((stageW * 0.69) / (CAP_RX * 2), (h * 0.50) / 380);
      const finalScale = baseScale * p.zoom;

      const isOutroPhase =
        p.phase === 'outro_roll' ||
        p.phase === 'outro_tip' ||
        p.phase === 'outro_fall' ||
        p.phase === 'outro_settle' ||
        p.phase === 'outro_poise' ||
        p.phase === 'outro_morph' ||
        p.phase === 'outro_done';

      const baseAnchorX = fullscreen ? stageW * 0.50 : w * 0.50;
      const anchorScreenX = isOutroPhase
        ? lerp(baseAnchorX, w * 0.50, p.outroCenterBlend)
        : baseAnchorX;
      const anchorScreenY = compact ? h * 0.72 : h * 0.60;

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
      // Zero per-frame gradient allocations, zero blur filters, half the previous fill-rate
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

      // Subtle warm bounce glow via tight pre-baked sprite (relaxes away calmly during morph)
      const outroGlowFade = isOutroPhase ? 1 - smoothstep(p.outroMorphT / 0.55) : 1;
      if (p.ballAlpha > 0.02 && outroGlowFade > 0.02) {
        const sphereScreenX = anchorScreenX + (p.bx - p.camX) * finalScale;
        const sphereScreenY = anchorScreenY + (p.by - p.camY) * finalScale - BALL_R * 0.85 * finalScale;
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

      // 1d. Sculpted Mountain-Edge Basalt Massif (fixed in world space facing the Step 11 column):
      // Crisp, faceted volcanic cliff silhouette opposite the column across an open chasm.
      // As the ball rolls far rightward, the camera tracks across the plateau so the massif fills
      // the full viewport naturally and the column is genuinely left behind off-screen left.
      if (isOutroPhase && p.outroGroundAlpha > 0.008) {
        const contactLineY =
          anchorScreenY +
          (p.outroGroundY - p.camY) * finalScale +
          10 * finalScale +
          p.outroGroundRisePx +
          p.outroGroundDropPx;

        // Cliff brow anchor fixed in world coordinates (no sliding/expanding cheat)
        const cliffX = anchorScreenX + (p.outroGroundLeftWorldX - p.camX) * finalScale;
        const plateauBackPx = 58 * finalScale;
        const plateauBackY = contactLineY - plateauBackPx;
        const bodyRightX = w + 80;
        const bottomY = h + 160;
        const groundAlpha = clamp01(p.outroGroundAlpha);
        const ballScreenX = anchorScreenX + (p.bx - p.camX) * finalScale;

        // Helper mapping local geological coordinates (in world units relative to cliff brow)
        const mx = (dx: number) => cliffX + dx * finalScale;
        const my = (dy: number) => contactLineY + dy * finalScale;

        // Outer left cliff profile facing the column (steep sculpted buttress plunging deep downward-left)
        const cliffProfile: ReadonlyArray<readonly [number, number]> = [
          [-24, 0],
          [-48, 76],
          [-38, 134],
          [-86, 252],
          [-74, 318],
          [-146, 468],
          [-132, 540],
          [-224, 725],
          [-296, 940],
          [-378, 1260],
        ];

        // Primary geological ridge spine dividing dark column-facing shear plane from sunlit right bevel
        const ridgeSpine: ReadonlyArray<readonly [number, number]> = [
          [-4, 0],
          [16, 126],
          [6, 198],
          [78, 336],
          [64, 428],
          [148, 610],
          [128, 735],
          [242, 990],
          [295, 1260],
        ];

        // Front lip of the top plateau (subtle faceted basalt brow — avoids ruler-straight ribbon seam)
        const plateauFrontPts: ReadonlyArray<readonly [number, number]> = [
          [-24, 0],
          [12, 28],
          [74, 34],
          [168, 28],
          [290, 38],
          [440, 30],
          [620, 40],
          [840, 32],
          [1100, 38],
          [1400, 32],
          [1750, 36],
          [2200, 34],
        ];

        const tracePlateauPath = (offsetY = 0) => {
          ctx.beginPath();
          // Back ridge crest sweeping diagonally into the cliff brow peak
          ctx.moveTo(mx(16), plateauBackY + offsetY);
          ctx.lineTo(mx(-4), plateauBackY + 12 * finalScale + offsetY);
          ctx.lineTo(mx(-18), my(-24) + offsetY);
          ctx.lineTo(mx(-24), my(0) + offsetY);
          // Faceted front mesa lip
          for (let i = 1; i < plateauFrontPts.length; i++) {
            const [dx, dy] = plateauFrontPts[i];
            const px = mx(dx);
            ctx.lineTo(px, my(dy) + offsetY);
            if (px > bodyRightX) break;
          }
          ctx.lineTo(bodyRightX, my(34) + offsetY);
          ctx.lineTo(bodyRightX, plateauBackY + offsetY);
          ctx.closePath();
        };

        const traceMassifPath = () => {
          ctx.beginPath();
          ctx.moveTo(mx(16), plateauBackY);
          ctx.lineTo(mx(-4), plateauBackY + 12 * finalScale);
          ctx.lineTo(mx(-18), my(-24));
          for (let i = 0; i < cliffProfile.length; i++) {
            ctx.lineTo(mx(cliffProfile[i][0]), my(cliffProfile[i][1]));
          }
          ctx.lineTo(mx(-420), bottomY);
          ctx.lineTo(bodyRightX, bottomY);
          ctx.lineTo(bodyRightX, plateauBackY);
          ctx.closePath();
        };

        const cliffVisibleRight = mx(-380) < w + 80;
        const cliffVisibleLeft = mx(0) > -420;
        const cliffInView = cliffVisibleLeft && cliffVisibleRight;

        if (plateauBackY < h + 60 && cliffVisibleRight) {
          const grainPat = ctx.createPattern(getGrainTile(), 'repeat');
          const worldGrainOffsetX = -(p.camX * finalScale) % 256;
          const massLeft = Math.max(-420, mx(-380));
          const massW = Math.max(0, bodyRightX - massLeft);

          ctx.save();
          ctx.globalAlpha = groundAlpha;

          // 1) Monumental Mountain Massif Body
          ctx.save();
          traceMassifPath();
          ctx.clip();

          // Base volcanic-to-sunlit-coral rock fill matched to sprites.column 7-stop palette
          const wallGrad = ctx.createLinearGradient(0, contactLineY, w, contactLineY);
          wallGrad.addColorStop(0.0, '#180000');
          wallGrad.addColorStop(0.24, '#320000');
          wallGrad.addColorStop(0.46, '#5A0000');
          wallGrad.addColorStop(0.68, '#920800');
          wallGrad.addColorStop(0.84, '#CC2206');
          wallGrad.addColorStop(0.95, '#E1421E');
          wallGrad.addColorStop(1.0, '#EA6442');
          ctx.fillStyle = wallGrad;
          ctx.fillRect(massLeft, plateauBackY, massW, bottomY - plateauBackY);

          // Sculpted geological facets along the column-facing mountain edge
          if (cliffInView) {
            // A) Deep obsidian-burgundy column-facing shear plane (left of main ridge spine)
            ctx.beginPath();
            ctx.moveTo(mx(-18), my(-24));
            for (let i = 0; i < cliffProfile.length; i++) {
              ctx.lineTo(mx(cliffProfile[i][0]), my(cliffProfile[i][1]));
            }
            ctx.lineTo(mx(ridgeSpine[ridgeSpine.length - 1][0]), my(ridgeSpine[ridgeSpine.length - 1][1]));
            for (let i = ridgeSpine.length - 2; i >= 0; i--) {
              ctx.lineTo(mx(ridgeSpine[i][0]), my(ridgeSpine[i][1]));
            }
            ctx.closePath();
            const shearGrad = ctx.createLinearGradient(mx(-260), my(220), mx(180), my(360));
            shearGrad.addColorStop(0.0, 'rgba(18, 0, 0, 0.88)');
            shearGrad.addColorStop(0.55, 'rgba(28, 0, 0, 0.72)');
            shearGrad.addColorStop(1.0, 'rgba(42, 0, 0, 0.50)');
            ctx.fillStyle = shearGrad;
            ctx.fill();

            // B) Secondary recessed shadow cleft tucked under upper overhang notch (-48, 76) -> (78, 336)
            ctx.beginPath();
            ctx.moveTo(mx(-48), my(76));
            ctx.lineTo(mx(-38), my(134));
            ctx.lineTo(mx(-86), my(252));
            ctx.lineTo(mx(6), my(198));
            ctx.lineTo(mx(16), my(126));
            ctx.closePath();
            ctx.fillStyle = 'rgba(12, 0, 0, 0.42)';
            ctx.fill();

            // C) Sunlit angular counter-ridge plane (right of ridge spine catching front-right studio lamp)
            ctx.beginPath();
            for (let i = 0; i < ridgeSpine.length; i++) {
              const [dx, dy] = ridgeSpine[i];
              if (i === 0) ctx.moveTo(mx(dx), my(dy));
              else ctx.lineTo(mx(dx), my(dy));
            }
            ctx.lineTo(mx(540), my(1260));
            ctx.lineTo(mx(420), my(780));
            ctx.lineTo(mx(296), my(430));
            ctx.lineTo(mx(168), my(220));
            ctx.lineTo(mx(74), my(34));
            ctx.closePath();
            const bevelGrad = ctx.createLinearGradient(mx(0), my(180), mx(420), my(520));
            bevelGrad.addColorStop(0.0, 'rgba(218, 44, 14, 0.34)');
            bevelGrad.addColorStop(0.35, 'rgba(182, 24, 6, 0.22)');
            bevelGrad.addColorStop(1.0, 'rgba(120, 8, 0, 0)');
            ctx.fillStyle = bevelGrad;
            ctx.fill();

            // D) Stepped diagonal basalt rock shelf sweeping across mid-cliff
            ctx.beginPath();
            ctx.moveTo(mx(-146), my(468));
            ctx.lineTo(mx(-74), my(318));
            ctx.lineTo(mx(78), my(336));
            ctx.lineTo(mx(198), my(396));
            ctx.lineTo(mx(148), my(610));
            ctx.lineTo(mx(-132), my(540));
            ctx.closePath();
            const shelfGrad = ctx.createLinearGradient(mx(-120), my(360), mx(180), my(540));
            shelfGrad.addColorStop(0.0, 'rgba(16, 0, 0, 0.38)');
            shelfGrad.addColorStop(0.6, 'rgba(42, 0, 0, 0.14)');
            shelfGrad.addColorStop(1.0, 'rgba(180, 28, 8, 0.08)');
            ctx.fillStyle = shelfGrad;
            ctx.fill();

            // Crisp razor-thin sunlit spine catchlight splitting left shear plane & right bevel
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 134, 86, 0.26)';
            ctx.lineWidth = Math.max(1, 1.8 * finalScale);
            ctx.lineJoin = 'bevel';
            ctx.beginPath();
            for (let i = 0; i < ridgeSpine.length; i++) {
              const [dx, dy] = ridgeSpine[i];
              if (i === 0) ctx.moveTo(mx(dx), my(dy));
              else ctx.lineTo(mx(dx), my(dy));
            }
            ctx.stroke();
            ctx.restore();

            // Whisper-thin rim light kissing the outer column-facing cliff profile
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 108, 66, 0.20)';
            ctx.lineWidth = Math.max(1, 1.6 * finalScale);
            ctx.beginPath();
            ctx.moveTo(mx(-18), my(-24));
            for (let i = 0; i < cliffProfile.length; i++) {
              ctx.lineTo(mx(cliffProfile[i][0]), my(cliffProfile[i][1]));
            }
            ctx.stroke();
            ctx.restore();
          }

          // Layered faceted overhang crease immediately beneath the mesa brow (zero stroke artifacts)
          const creaseLayers: ReadonlyArray<readonly [number, number]> = [
            [8, 0.062],
            [20, 0.052],
            [36, 0.044],
            [56, 0.036],
            [84, 0.028],
            [122, 0.018],
            [172, 0.010],
          ];
          for (let i = 0; i < creaseLayers.length; i++) {
            const [dy, a] = creaseLayers[i];
            tracePlateauPath(dy * finalScale);
            ctx.fillStyle = `rgba(14, 0, 0, ${a})`;
            ctx.fill();
          }

          // Subtle vertical gallery weight darkening toward bottom bezel
          const depthGrad = ctx.createLinearGradient(0, my(36), 0, h);
          depthGrad.addColorStop(0.0, 'rgba(14, 0, 0, 0)');
          depthGrad.addColorStop(0.66, 'rgba(14, 0, 0, 0.08)');
          depthGrad.addColorStop(1.0, 'rgba(12, 0, 0, 0.24)');
          ctx.fillStyle = depthGrad;
          ctx.fillRect(massLeft, my(36), massW, Math.max(0, h - my(36) + 120));

          // Two-pass world-locked stipple grain (identical stone texture to sprites.column)
          if (grainPat) {
            ctx.save();
            ctx.translate(worldGrainOffsetX, 0);
            ctx.globalCompositeOperation = 'overlay';
            ctx.globalAlpha = groundAlpha * 0.28;
            ctx.fillStyle = grainPat;
            ctx.fillRect(
              massLeft - worldGrainOffsetX - 256,
              plateauBackY,
              massW + 512,
              bottomY - plateauBackY
            );

            ctx.globalCompositeOperation = 'soft-light';
            ctx.globalAlpha = groundAlpha * 0.30;
            const sunlitX = Math.max(massLeft, w * 0.38);
            ctx.fillRect(
              sunlitX - worldGrainOffsetX - 256,
              plateauBackY,
              bodyRightX - sunlitX + 512,
              bottomY - plateauBackY
            );
            ctx.restore();
          }
          ctx.restore();

          // 2) Sculpted Vivid Vermilion Top Mesa Plateau
          ctx.save();
          tracePlateauPath();
          ctx.clip();

          const plateauKeyX = Math.max(w * 0.64, ballScreenX + w * 0.16);
          const plateauKeyY = contactLineY + 26 * finalScale;
          const plateauKeyR = Math.max(w * 1.15, 760 * finalScale);
          const capGrad = ctx.createRadialGradient(
            plateauKeyX,
            plateauKeyY,
            18 * finalScale,
            plateauKeyX * 0.65 + w * 0.2,
            contactLineY,
            plateauKeyR
          );
          capGrad.addColorStop(0.0, '#FF3212');
          capGrad.addColorStop(0.28, '#FF1B00');
          capGrad.addColorStop(0.66, '#E80000');
          capGrad.addColorStop(1.0, '#B90000');
          ctx.fillStyle = capGrad;
          ctx.fillRect(massLeft, plateauBackY, massW, plateauBackPx + 50 * finalScale);

          // Crisp darkened rock chamfer along the exposed cliff brow facing the column
          if (cliffInView) {
            const browGrad = ctx.createLinearGradient(mx(-26), contactLineY, mx(110), contactLineY);
            browGrad.addColorStop(0.0, 'rgba(116, 0, 0, 0.34)');
            browGrad.addColorStop(0.5, 'rgba(148, 0, 0, 0.10)');
            browGrad.addColorStop(1.0, 'rgba(148, 0, 0, 0)');
            ctx.fillStyle = browGrad;
            ctx.fillRect(mx(-32), plateauBackY, 150 * finalScale, plateauBackPx + 50 * finalScale);

            // Delicate sunlit edge bevel catching the key lamp along the top cliff ridge
            ctx.strokeStyle = 'rgba(255, 198, 174, 0.32)';
            ctx.lineWidth = Math.max(1, 2.0 * finalScale);
            ctx.beginPath();
            ctx.moveTo(mx(16), plateauBackY + 1);
            ctx.lineTo(mx(-4), plateauBackY + 12 * finalScale);
            ctx.lineTo(mx(-18), my(-24));
            ctx.lineTo(mx(-24), my(0));
            ctx.stroke();
          }

          if (grainPat) {
            ctx.save();
            ctx.translate(worldGrainOffsetX, 0);
            ctx.globalCompositeOperation = 'soft-light';
            ctx.globalAlpha = groundAlpha * 0.15;
            ctx.fillStyle = grainPat;
            ctx.fillRect(
              massLeft - worldGrainOffsetX - 256,
              plateauBackY,
              massW + 512,
              plateauBackPx + 50 * finalScale
            );
            ctx.restore();
          }
          ctx.restore();

          // 3) Cast shadow & pinpoint contact AO kiss strictly clipped to the top plateau polygon
          const shadowFade = 1 - smoothstep(p.outroMorphT / 0.48);
          const heightAboveDeck = p.outroGroundY - p.by;
          if (shadowFade > 0.01 && heightAboveDeck >= -36) {
            const hf = Math.max(0, heightAboveDeck);
            const altNorm = hf / 265;
            const rayCos = -0.87;
            const raySin = 0.49;
            const rayAngle = Math.atan2(raySin, rayCos);
            const projX = ballScreenX + hf * rayCos * 0.44 * finalScale;
            const projY = contactLineY + 8 * finalScale + Math.max(0, hf * raySin * 0.32 * finalScale);
            const castAlpha = (0.90 / (1 + altNorm * 1.65)) * shadowFade;

            ctx.save();
            tracePlateauPath();
            ctx.clip();

            if (castAlpha > 0.015) {
              const csScaleX = finalScale * (1 + altNorm * 0.30);
              const csScaleY = finalScale * (1 + altNorm * 0.42);
              ctx.save();
              ctx.translate(projX, projY);
              ctx.rotate(rayAngle);
              ctx.globalAlpha = clamp01(groundAlpha * castAlpha);
              ctx.drawImage(
                sprites.castShadow,
                -56 * csScaleX,
                -(sprites.castShadowH * 0.5) * csScaleY,
                sprites.castShadowW * csScaleX,
                sprites.castShadowH * csScaleY
              );
              ctx.restore();
            }

            // Extra tight dark occlusion crease & crisp pinpoint kiss when rolling directly on plateau
            const contactProximity = Math.exp(-hf / 22);
            const contactAlpha = contactProximity * shadowFade;
            if (contactAlpha > 0.02) {
              const ctDrawW = sprites.contactShadowW * finalScale * 1.06;
              const ctDrawH = sprites.contactShadowH * finalScale * 1.06;
              ctx.save();
              ctx.globalAlpha = clamp01(groundAlpha * contactAlpha);
              ctx.drawImage(
                sprites.contactShadow,
                ballScreenX - ctDrawW * 0.5,
                contactLineY + 9.5 * finalScale - ctDrawH * 0.5,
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

      // 2. Render only active + adjacent transition columns (hidden lower column stays unseen at rest)
      const sortedVisible = Array.from(p.visibleSteps).sort((a, b) => a - b);

      for (const sIdx of sortedVisible) {
        const colPos = columnWorldCenter(sIdx);
        const sx = anchorScreenX + (colPos.x - p.camX) * finalScale;
        const sy = anchorScreenY + (colPos.y - p.camY) * finalScale;

        // During outro, keep the column 100% solid so the camera tracking rightward genuinely
        // leaves it behind off the left edge of the viewport (zero artificial vanishing).
        const colRightScreenX = sx + sprites.colW * 0.5 * finalScale;
        if (isOutroPhase && colRightScreenX < -48) continue;

        // Soft atmospheric perspective fade into #FAF9F7 / #FFFFFF only during normal steps
        const distNorm = Math.hypot(
          (colPos.x - p.camX) / COL_SPACING_X,
          (colPos.y - p.camY) / Math.max(200, COL_STEP_DROP_Y * 1.35)
        );
        const colAlpha = isOutroPhase
          ? 1
          : Math.max(0, Math.min(1, 1 - Math.max(0, distNorm - 0.20) * 0.88));
        if (colAlpha <= 0.01) continue;

        ctx.save();
        ctx.globalAlpha = colAlpha;
        ctx.drawImage(
          sprites.column,
          sx - sprites.colW * 0.5 * finalScale,
          sy - (sprites.colPadTop + CAP_RY) * finalScale,
          sprites.colW * finalScale,
          sprites.colH * finalScale
        );

        // Physically derived directional cast shadow from the fixed front-right studio lamp
        const dxToBall = p.bx - colPos.x;
        const heightAboveCap = colPos.y - p.by;
        if (Math.abs(dxToBall) < CAP_RX * 1.48 && heightAboveCap >= -42) {
          // Ray vector pointing from studio key lamp toward back-left / slightly downward on cap
          const rayCos = -0.87;
          const raySin = 0.49;
          const rayAngle = Math.atan2(raySin, rayCos);
          const h = Math.max(0, heightAboveCap);
          const altNorm = h / 260;

          // Raised ball casts shadow further down-left along the incoming light ray
          const projX = dxToBall + h * rayCos * 0.44;
          const projY = h * raySin * 0.38;

          // Proximity smoothly dims shadow as sphere moves away from the cap edge
          const lateralDist = Math.abs(projX) / (CAP_RX * 1.32);
          const proximity = Math.max(0, 1 - Math.max(0, lateralDist - 0.18) * 1.12);
          const baseAlpha = (0.90 / (1 + altNorm * 1.75)) * proximity * colAlpha * p.ballAlpha;

          if (baseAlpha > 0.015) {
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(sx, sy, CAP_RX * finalScale, CAP_RY * finalScale, 0, 0, Math.PI * 2);
            ctx.clip();

            // Exact sphere tangent anchor matched to contactScreenY (+10) with slight curvature tuck
            const anchorX = sx + projX * finalScale;
            const anchorY = sy + (8 + projY) * finalScale;

            // 1. Pre-baked directional softbox shadow along studio light ray (1 blit instead of 8 gradients!)
            const spread = 1 + altNorm * 0.42;
            const csScaleX = finalScale * (1 + altNorm * 0.28);
            const csScaleY = finalScale * spread;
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

            // 2. Pre-baked tight contact AO + pinpoint kiss (1 blit instead of 2 gradients!)
            const contactFade = Math.exp(-h / 20);
            const contactAlpha = contactFade * proximity * colAlpha;
            if (contactAlpha > 0.02) {
              const ctDrawW = sprites.contactShadowW * finalScale;
              const ctDrawH = sprites.contactShadowH * finalScale;
              ctx.save();
              ctx.globalAlpha = Math.min(1, contactAlpha);
              ctx.drawImage(
                sprites.contactShadow,
                sx + dxToBall * finalScale - ctDrawW * 0.5,
                sy + 9.5 * finalScale - ctDrawH * 0.5,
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

      // 3. Draw Sphere: fixed room lighting + rotating grain + dynamic studio lighting,
      // smoothly morphing into flat #CF5A2E diamond during outro_morph
      if (p.ballAlpha > 0.01) {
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

          // a) Subtle key-lamp specular glint gliding gently with horizontal travel toward the right studio lamp
          const specX = lx + rDraw * (0.48 + lampBiasX * 0.14);
          const specY = ly + rDraw * (0.20 - Math.min(0.14, hAboveSurf / 1400));
          const specR = rDraw * 0.62;
          const specGrad = ctx.createRadialGradient(specX, specY, rDraw * 0.02, specX, specY, specR);
          const specAlpha = (0.13 + Math.max(0, lampBiasX) * 0.08) * weight;
          specGrad.addColorStop(0, `rgba(255, 240, 228, ${specAlpha.toFixed(3)})`);
          specGrad.addColorStop(0.45, `rgba(255, 198, 172, ${(specAlpha * 0.38).toFixed(3)})`);
          specGrad.addColorStop(1, 'rgba(255, 198, 172, 0)');
          ctx.fillStyle = specGrad;
          ctx.fillRect(lx - rDraw, ly - rDraw, rDraw * 2, rDraw * 2);

          // b) Lower-hemisphere warm vermilion bounce reflection off the lit deck directly underneath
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

          // c) Tight ground-contact ambient darkening along the very bottom curve when pressing on the deck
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

          // d) Delicate matte-porcelain upper-left back-rim highlight separating shadow side from #FAF9F7
          ctx.strokeStyle = `rgba(255, 194, 166, ${(0.16 * weight).toFixed(3)})`;
          ctx.lineWidth = Math.max(1, 2.2 * (rDraw / BALL_R));
          ctx.beginPath();
          ctx.arc(lx, ly, Math.max(1, rDraw - 0.8), Math.PI * 0.96, Math.PI * 1.48);
          ctx.stroke();
        };

        const isMorphOrDone = p.phase === 'outro_morph' || p.phase === 'outro_done';

        if (isMorphOrDone) {
          const t = p.phase === 'outro_done' ? 1 : p.outroMorphT;
          const shapeEase = smootherstep(t);
          const colorEase = smoothstep(clamp01((t - 0.08) / 0.72));
          const rotEase = smootherstep(clamp01(t / 0.88));

          const svgScale = compact
            ? (LOCKUP_MOBILE_SVG_H / LOCKUP_MOBILE_VIEWBOX_H) * LOCKUP_MOBILE_MARK_SCALE
            : LOCKUP_DESKTOP_SVG_H / LOCKUP_DESKTOP_VIEWBOX_H;
          const targetCenterX = w * 0.5;
          const targetCenterY = h * (compact ? LOCKUP_MOBILE_OPTICAL_Y : LOCKUP_DESKTOP_OPTICAL_Y);
          const targetHalf = 80.0 * svgScale;
          const targetCornerR = 28.0 * svgScale;

          const startR = p.outroMorphStartR > 0 ? p.outroMorphStartR : BALL_R * finalScale;
          const cx = lerp(p.outroMorphStartX, targetCenterX, shapeEase);
          const cy = lerp(p.outroMorphStartY, targetCenterY, shapeEase);
          const halfSide = lerp(startR, targetHalf, shapeEase);
          const cornerR = lerp(startR, targetCornerR, shapeEase);
          const angle = lerp(0, Math.PI / 4, rotEase);

          // Fade canvas diamond smoothly right after crisp SVG diamond takes over on top
          const handoffFade =
            p.phase === 'outro_done'
              ? 1 - clamp01(p.outroDoneSec / OUTRO_HANDOFF_FADE_SEC)
              : 1;

          if (handoffFade > 0.004) {
            ctx.save();
            ctx.globalAlpha = clamp01(p.ballAlpha * handoffFade);
            ctx.translate(cx, cy);
            ctx.rotate(angle);
            traceRoundedSquare(ctx, halfSide, cornerR);
            ctx.clip();

            // Base brand orange fill emerges smoothly underneath relaxing ceramic studio light
            ctx.fillStyle = `rgb(${BRAND_ORANGE_RGB[0]}, ${BRAND_ORANGE_RGB[1]}, ${BRAND_ORANGE_RGB[2]})`;
            ctx.fillRect(-halfSide - 2, -halfSide - 2, (halfSide + 2) * 2, (halfSide + 2) * 2);

            const litFade = 1 - colorEase;
            if (litFade > 0.006) {
              const spriteDraw = halfSide * (sprites.ballSize / BALL_R);
              ctx.save();
              ctx.rotate(-angle); // keep studio room lighting anchored while silhouette aligns
              ctx.globalAlpha = clamp01(p.ballAlpha * handoffFade * litFade);
              ctx.drawImage(
                sprites.ballLit,
                -spriteDraw * 0.5,
                -spriteDraw * 0.5,
                spriteDraw,
                spriteDraw
              );
              ctx.save();
              ctx.rotate(p.theta);
              ctx.drawImage(
                sprites.ballGrain,
                -spriteDraw * 0.5,
                -spriteDraw * 0.5,
                spriteDraw,
                spriteDraw
              );
              ctx.restore();
              // Preserve exact dynamic lighting from poise and dissolve seamlessly into flat brand orange
              drawSphereDynamicLighting(0, 0, halfSide, 0, litFade, cx);
              ctx.restore();
            }

            ctx.restore();
          }
        } else {
          const contactScreenX = anchorScreenX + (p.bx - p.camX) * finalScale;
          const contactScreenY =
            anchorScreenY + (p.by - p.camY) * finalScale + 10 * finalScale + floorRisePx;
          const ballVisualScale = finalScale * Math.min(1, p.ballScale);
          const drawBallSize = sprites.ballSize * ballVisualScale;
          const sphereCenterX = contactScreenX;
          const sphereCenterY = contactScreenY - BALL_R * ballVisualScale;

          // Velocity-coupled ember wake streaming strictly opposite the sphere's real motion vector
          if (p.wakeAlpha > 0.015) {
            const speed = Math.hypot(p.vx, p.vy);
            if (speed > 40) {
              const moveAngle = Math.atan2(p.vy, p.vx);
              const stretch = Math.min(1.65, 0.55 + speed / 780);
              const wakeDrawW = BALL_R * 2.9 * stretch * ballVisualScale;
              const wakeDrawH = BALL_R * 2.1 * (1 - Math.min(0.28, speed / 3600)) * ballVisualScale;
              ctx.save();
              ctx.translate(sphereCenterX, sphereCenterY);
              ctx.rotate(moveAngle);
              ctx.globalAlpha = Math.max(0, Math.min(0.9, p.wakeAlpha));
              ctx.drawImage(
                sprites.emberWake,
                -wakeDrawW * 0.78,
                -wakeDrawH * 0.5,
                wakeDrawW,
                wakeDrawH
              );
              ctx.restore();
            }
          }

          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, p.ballAlpha));
          ctx.beginPath();
          ctx.arc(sphereCenterX, sphereCenterY, BALL_R * ballVisualScale, 0, Math.PI * 2);
          ctx.clip();

          // Fixed studio lighting layer
          ctx.drawImage(
            sprites.ballLit,
            sphereCenterX - drawBallSize * 0.5,
            sphereCenterY - drawBallSize * 0.5,
            drawBallSize,
            drawBallSize
          );

          // Physically rotated pre-tinted stipple disc (single hardware source-over pass — zero CPU readback)
          ctx.save();
          ctx.translate(sphereCenterX, sphereCenterY);
          ctx.rotate(p.theta);
          ctx.drawImage(sprites.ballGrain, -drawBallSize * 0.5, -drawBallSize * 0.5, drawBallSize, drawBallSize);
          ctx.restore();

          // Dynamic studio lighting pass: key-light specular parallax, surface scarlet bounce & contact AO kiss
          const rDraw = BALL_R * ballVisualScale;
          const surfaceY = isOutroPhase
            ? p.outroGroundY
            : columnWorldCenter(p.toStep).y;
          const hAboveSurf = Math.max(0, surfaceY - p.by);
          drawSphereDynamicLighting(sphereCenterX, sphereCenterY, rDraw, hAboveSurf, 1);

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
      // Right-zone monolith ground rises smoothly into the exact space vacated by the fading content
      const riseT = clamp01(p.outroElapsed / 0.58);
      p.outroGroundRisePx = (compact ? 95 : 145) * (1 - smootherstep(riseT));
      p.outroGroundAlpha = smoothstep(clamp01(p.outroElapsed / 0.42));
      p.outroGroundExpand = 0;
      p.outroCenterBlend = 0; // Keep column firmly anchored left during push-off!
      p.wakeAlpha = 0;
      p.authGlowAlpha = 0;

      // Exact same heavy-ceramic push-off physics as normal step transitions (roll_off)
      const distRemaining = Math.max(0, p.outroLipX - p.bx);
      const cruiseVx = p.outroFreefallVx * 0.90;
      const ax = (cruiseVx - p.vx) * 6.4;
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
      const riseT = clamp01(p.outroElapsed / 0.58);
      p.outroGroundRisePx = (compact ? 95 : 145) * (1 - smootherstep(riseT));
      p.outroGroundAlpha = smoothstep(clamp01(p.outroElapsed / 0.42));
      p.outroGroundExpand = 0;
      p.outroCenterBlend = 0;

      // Exact same parallel-axis fulcrum tip-over as normal steps (tipping)
      const span = Math.max(12, p.outroTipX - p.outroLipX);
      const tipProgress = clamp01((p.bx - p.outroLipX) / span);
      const phi = tipProgress * (Math.PI * 0.31);
      const tangentialG = (5 / 7) * OUTRO_GRAVITY * Math.max(0.18, Math.sin(phi));
      p.vy += tangentialG * dt;
      p.vx += (p.outroFreefallVx - p.vx) * 5.2 * dt;
      p.bx += p.vx * dt;
      p.by += p.vy * dt;
      p.omega = (Math.hypot(p.vx, p.vy * 0.4) / BALL_R) * 0.96;
      p.theta += p.omega * dt;

      if (p.bx >= p.outroTipX) {
        const remDropY = Math.max(10, p.outroGroundY - p.by);
        const disc = p.vy * p.vy + 2 * OUTRO_GRAVITY * remDropY;
        const tFall = Math.max(0.08, (-p.vy + Math.sqrt(disc)) / OUTRO_GRAVITY);
        const dragComp = Math.max(0.85, 1 - 0.5 * AIR_DRAG * tFall);
        p.vx = (p.outroTouchdownX - p.bx) / (tFall * dragComp);
        p.phase = 'outro_fall';
      }
    } else if (p.phase === 'outro_fall') {
      p.outroElapsed += dt;
      const riseT = clamp01(p.outroElapsed / 0.58);
      p.outroGroundRisePx = (compact ? 95 : 145) * (1 - smootherstep(riseT));
      p.outroGroundAlpha = 1;
      // Whisper of anchor glide begins cleanly mid-fall toward the right-zone deck
      const fallFrac = clamp01((p.by - p.outroColY) / Math.max(1, p.outroGroundY - p.outroColY));
      p.outroCenterBlend = fallFrac * fallFrac * 0.14;
      p.outroGroundExpand = 0;

      // Exact same pure Newtonian gravity freefall as normal steps (freefall)
      p.vy += OUTRO_GRAVITY * dt;
      p.vx *= Math.max(0, 1 - AIR_DRAG * dt);
      p.bx += p.vx * dt;
      p.by += p.vy * dt;
      p.omega *= Math.max(0, 1 - 0.10 * dt);
      p.theta += p.omega * dt;

      if (p.vy > 0 && p.by >= p.outroGroundY) {
        const impactVy = p.vy;
        p.by = p.outroGroundY;
        p.vy = 0;
        p.outroGroundRisePx = 0;

        // Exact velvety ceramic weight absorption into the fluid-head camera (zero bounce)
        const thudImpulse = Math.min(96, impactVy * 0.092);
        p.camVy += thudImpulse;

        // Classical rough-surface rolling-slip impulse tuned for a majestic, unhurried tracking roll
        // across the mountain plateau so the camera leaves the Step 11 column cleanly off-screen left
        const remRoll = p.outroRestX - p.bx;
        const rollDir = Math.sign(remRoll) || 1;
        const dist = Math.max(24, Math.abs(remRoll));
        const postImpactVx = ((5 / 7) * p.vx + (2 / 7) * p.omega * BALL_R) * 0.90;
        const targetSettleSec = compact ? 1.55 : 1.85;
        const desiredEntry = (2 * dist) / targetSettleSec;
        const entrySpeed = Math.max(
          Math.abs(postImpactVx) * 1.15,
          Math.min(compact ? 780 : 1080, desiredEntry)
        );
        p.rollDir = rollDir;
        p.vx = rollDir * entrySpeed;
        p.arrestDecel = (entrySpeed * entrySpeed) / (2 * dist);
        p.phase = 'outro_settle';
      }
    } else if (p.phase === 'outro_settle') {
      p.outroElapsed += dt;
      p.outroGroundAlpha = 1;
      p.outroGroundRisePx = 0;

      const rem = (p.outroRestX - p.bx) * p.rollDir;
      const spd = p.vx * p.rollDir;
      const totalRollDist = Math.max(1, Math.abs(p.outroRestX - p.outroTouchdownX));
      const rollProgress = clamp01(1 - Math.max(0, rem) / totalRollDist);

      // Ground grows seamlessly leftward from the content space to full viewport width as the ball rolls
      p.outroGroundExpand = clamp01(rollProgress / 0.86);
      // Camera viewport anchor glides in lockstep from left 36vw zone to exact dead-center (w * 0.50)
      p.outroCenterBlend = lerp(0.14, 1.0, smootherstep(rollProgress));

      if (rem <= 0.6 || spd <= 5) {
        p.bx = p.outroRestX;
        p.by = p.outroGroundY;
        p.vx = 0;
        p.vy = 0;
        p.omega = 0;
        p.outroGroundExpand = 1;
        p.outroCenterBlend = 1;
        p.outroPoiseSec = 0;
        p.phase = 'outro_poise';
      } else {
        const nextSpd = Math.max(0, spd - p.arrestDecel * dt);
        p.vx = p.rollDir * nextSpd;
        p.bx += p.vx * dt;
        if ((p.outroRestX - p.bx) * p.rollDir <= 0) {
          p.bx = p.outroRestX;
          p.vx = 0;
          p.omega = 0;
          p.outroGroundExpand = 1;
          p.outroCenterBlend = 1;
          p.outroPoiseSec = 0;
          p.phase = 'outro_poise';
        } else {
          p.omega = p.vx / BALL_R;
          p.theta += p.omega * dt;
        }
        p.by = p.outroGroundY;
      }
    } else if (p.phase === 'outro_poise') {
      p.outroElapsed += dt;
      p.outroCenterBlend = 1;
      p.outroGroundExpand = 1;
      p.outroGroundAlpha = 1;
      p.outroGroundRisePx = 0;
      p.outroPoiseSec += dt;

      if (p.outroPoiseSec >= OUTRO_POISE_SEC) {
        // Snapshot exact current pixel center & radius for 0px-jump morph into SVG MARK_DIAMOND
        const vp = viewportRef.current;
        const currentScale = vp.baseScale * p.zoom;
        p.outroMorphStartX = vp.anchorScreenX + (p.bx - p.camX) * currentScale;
        p.outroMorphStartY =
          vp.anchorScreenY + (p.by - p.camY) * currentScale + 10 * currentScale - BALL_R * currentScale;
        p.outroMorphStartR = BALL_R * currentScale;
        p.outroMorphT = 0;
        p.phase = 'outro_morph';
      }
    } else if (p.phase === 'outro_morph') {
      p.outroElapsed += dt;
      p.outroCenterBlend = 1;
      p.outroMorphT = clamp01(p.outroMorphT + dt / OUTRO_MORPH_SEC);

      // Textured monolith ground lowers and dissolves peacefully into pure white
      const gEase = smootherstep(clamp01(p.outroMorphT / 0.85));
      p.outroGroundDropPx = gEase * (compact ? 110 : 190);
      p.outroGroundAlpha = 1 - smoothstep(clamp01(p.outroMorphT / 0.68));

      if (p.outroMorphT >= 1) {
        p.outroMorphT = 1;
        p.outroGroundAlpha = 0;
        p.outroDoneSec = 0;
        p.phase = 'outro_done';
        if (!p.outroNotified) {
          p.outroNotified = true;
          onLaunchLockupReadyRef.current?.();
        }
      }
    } else if (p.phase === 'outro_done') {
      p.outroDoneSec += dt;
      p.outroGroundAlpha = 0;
      p.outroMorphT = 1;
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
      // Act 1 — Intimate lock & anticipation: subtle forward lead, gentle lens breath out
      const lipSpan = Math.max(1, p.outroLipX - p.outroColX);
      const rollFrac = clamp01((p.bx - p.outroColX) / lipSpan);
      const sm = smoothstep(rollFrac);
      camTargetX = p.bx + p.vx * (0.08 + 0.14 * sm);
      camTargetY = p.outroColY + sm * sm * 36;
      zoomTarget = 0.88 - sm * 0.045;
      camOmega = 5.4;
      camZeta = 0.98;
      zOmega = 3.2;
      zZeta = 1.0;
    } else if (p.phase === 'outro_tip') {
      // Act 2a — Crane reveal over the crest: widen and tilt right to frame the chasm & cliff brow
      const tipSpan = Math.max(1, p.outroTipX - p.outroLipX);
      const tf = clamp01((p.bx - p.outroLipX) / tipSpan);
      camTargetX = p.bx + p.vx * 0.22 + tf * 48;
      camTargetY = p.by + 42 + tf * 86 + p.vy * 0.10;
      zoomTarget = Math.max(0.70, 0.835 - tf * 0.115);
      camOmega = 6.2;
      camZeta = 0.96;
      zOmega = 3.8;
      zZeta = 1.0;
    } else if (p.phase === 'outro_fall') {
      // Act 2b — Wide establishing crane: frame both column (left) and mountain edge (right) across open chasm
      const dropSpanOutro = Math.max(1, p.outroGroundY - p.outroColY);
      const df = clamp01((p.by - p.outroColY) / dropSpanOutro);
      const preFrame = Math.sin(df * Math.PI);
      const xBlend = Math.min(0.50, df * 0.62);
      camTargetX =
        p.bx * (1 - xBlend) + p.outroTouchdownX * xBlend + p.vx * (0.14 - 0.08 * xBlend);
      camTargetY = p.by + p.vy * 0.13 + preFrame * 28;
      zoomTarget = Math.max(compact ? 0.68 : 0.66, 0.72 - Math.min(0.06, speed / 7800));
      camOmega = 7.4;
      camZeta = 0.98;
      zOmega = 4.0;
      zZeta = 1.0;
    } else if (p.phase === 'outro_settle' || p.phase === 'outro_poise') {
      // Act 3 & 4 — Sweeping lateral tracking dolly with forward lead-room & slow hero push-in
      // Leaves the column physically behind off-screen left as the plateau fills the entire viewport
      const totalRollDist = Math.max(1, Math.abs(p.outroRestX - p.outroTouchdownX));
      const remFrac =
        p.phase === 'outro_poise'
          ? 0
          : clamp01(Math.abs(p.outroRestX - p.bx) / totalRollDist);
      const progress = 1 - remFrac;
      const settleEase = smootherstep(progress);
      // Forward lead-room peaks mid-roll for kinetic momentum, then eases cleanly to dead center
      const leadBell = p.phase === 'outro_poise' ? 0 : Math.sin(progress * Math.PI);
      const leadPx = leadBell * (compact ? 48 : 95);
      camTargetX = p.bx + leadPx * (1 - settleEase * 0.35);
      // Gentle horizon drop settles calmly onto hero framing above the vermilion massif
      camTargetY = lerp(p.outroGroundY - 6, p.outroGroundY - (compact ? 24 : 38), settleEase);
      const heroZoom = compact ? OUTRO_HERO_ZOOM_COMPACT : OUTRO_HERO_ZOOM_DESKTOP;
      // Hold slightly wide right after impact so the mountain edge reads dramatically before pushing in
      const zoomEase = smootherstep(clamp01((progress - 0.14) / 0.86));
      zoomTarget = lerp(compact ? 0.69 : 0.67, heroZoom, zoomEase);
      camOmega = p.phase === 'outro_poise' ? 4.2 : 5.8;
      camZeta = 1.05; // velvety fluid-head stop absorbing touchdown with zero bounce
      zOmega = 2.4; // slow, authoritative cinema dolly push-in
      zZeta = 1.06;
    } else if (p.phase === 'outro_morph' || p.phase === 'outro_done') {
      // Hold camera steady while screen-space morph takes over cleanly with zero camera drift
      camTargetX = p.camX;
      camTargetY = p.camY;
      zoomTarget = p.zoom;
      p.camVx = 0;
      p.camVy = 0;
      p.zoomV = 0;
    }

    // Semi-implicit Euler damped spring-arm (zero sloppy overshoot)
    if (p.phase !== 'outro_morph' && p.phase !== 'outro_done') {
      const cax = camOmega * camOmega * (camTargetX - p.camX) - 2 * camZeta * camOmega * p.camVx;
      const cay = camOmega * camOmega * (camTargetY - p.camY) - 2 * camZeta * camOmega * p.camVy;
      p.camVx += cax * dt;
      p.camVy += cay * dt;
      p.camX += p.camVx * dt;
      p.camY += p.camVy * dt;

      // Heavier fluid-head dolly inertia on zoom lens
      const za = zOmega * zOmega * (zoomTarget - p.zoom) - 2 * zZeta * zOmega * p.zoomV;
      p.zoomV += za * dt;
      p.zoom += p.zoomV * dt;
    }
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

  // Continuous Step 11 -> Finale launch choreography (uses the EXACT real Step 11 ball, column & camera)
  useEffect(() => {
    const p = physRef.current;
    const inOutro =
      p.phase === 'outro_roll' ||
      p.phase === 'outro_tip' ||
      p.phase === 'outro_fall' ||
      p.phase === 'outro_settle' ||
      p.phase === 'outro_poise' ||
      p.phase === 'outro_morph' ||
      p.phase === 'outro_done';

    if (!isLaunching) {
      if (inOutro) {
        const colPos = columnWorldCenter(stepIndex);
        p.phase = 'settled';
        p.bx = colPos.x;
        p.by = colPos.y;
        p.vx = 0;
        p.vy = 0;
        p.omega = 0;
        p.camX = colPos.x;
        p.camY = colPos.y;
        p.camVx = 0;
        p.camVy = 0;
        p.zoom = isFinalStep || stepIndex >= maxStep ? 0.88 : 1.0;
        p.zoomV = 0;
        p.outroGroundAlpha = 0;
        p.outroGroundExpand = 0;
        p.outroGroundRisePx = 0;
        p.outroGroundDropPx = 0;
        p.outroCenterBlend = 0;
        p.outroMorphT = 0;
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
      p.outroGroundAlpha = 0;
      p.outroMorphT = 1;
      if (!p.outroNotified) {
        p.outroNotified = true;
        onLaunchLockupReadyRef.current?.();
      }
      drawFrameRef.current();
      return;
    }

    const colPos = columnWorldCenter(p.toStep);
    const vp = viewportRef.current;
    const step11Scale = Math.max(0.25, vp.baseScale * (isFinalStep || p.toStep >= maxStep ? 0.88 : 1.0));
    const baseAnchorX = fullscreen ? vp.stageW * 0.50 : vp.w * 0.50;
    const contentBoundaryWorldX = fullscreen
      ? colPos.x + (vp.stageW - baseAnchorX) / step11Scale
      : colPos.x + CAP_RX + 92;

    const lipX = colPos.x + CAP_RX * 0.72;
    const tipX = colPos.x + CAP_RX * 0.96;
    const touchdownX = colPos.x + OUTRO_TOUCHDOWN_OFFSET_X;
    const tFallEst = Math.sqrt((2 * OUTRO_DROP_Y) / OUTRO_GRAVITY);
    const freefallVx = Math.max(420, (touchdownX - tipX) / tFallEst);

    // Compute exact rolling distance required for the Step 11 column to exit cleanly past the
    // left edge of ANY viewport (including ultrawides) with zero artificial fading.
    const heroZoom = compact ? OUTRO_HERO_ZOOM_COMPACT : OUTRO_HERO_ZOOM_DESKTOP;
    const endScale = Math.max(0.25, vp.baseScale * heroZoom);
    const minWorldTravelPastCol = (vp.w * 0.50) / endScale + CAP_RX + 140;
    const rollTravel = Math.max(
      compact ? OUTRO_ROLL_TRAVEL_COMPACT : OUTRO_ROLL_TRAVEL_DESKTOP,
      minWorldTravelPastCol - OUTRO_TOUCHDOWN_OFFSET_X
    );

    // Place the sculpted mountain cliff brow inside the remaining content space facing the column,
    // leaving a crisp chasm on the left and a generous landing plateau for the sphere on the right.
    const cliffWorldX = Math.min(
      touchdownX - 72,
      Math.max(colPos.x + CAP_RX + (compact ? 96 : 142), contentBoundaryWorldX + 18)
    );

    p.outroColX = colPos.x;
    p.outroColY = colPos.y;
    p.outroLipX = lipX;
    p.outroTipX = tipX;
    p.outroFreefallVx = freefallVx;
    p.outroGroundY = colPos.y + OUTRO_DROP_Y;
    p.outroTouchdownX = touchdownX;
    p.outroRestX = touchdownX + rollTravel;
    p.outroGroundLeftWorldX = cliffWorldX;
    p.outroGroundExpand = 0;
    p.outroElapsed = 0;
    p.outroGroundAlpha = 0;
    p.outroGroundRisePx = compact ? 95 : 145;
    p.outroGroundDropPx = 0;
    p.outroCenterBlend = 0;
    p.outroMorphT = 0;
    p.outroPoiseSec = 0;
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
  }, [isLaunching, isAuthStage, isFinalStep, maxStep, stepIndex]);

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
