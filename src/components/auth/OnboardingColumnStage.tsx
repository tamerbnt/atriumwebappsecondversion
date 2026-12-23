import React, { useEffect, useRef } from 'react';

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
  /** Compact horizontal banner mode for mobile (< lg) */
  compact?: boolean;
  /** Full-viewport unclipped stage anchored over the left column zone (desktop >= lg) */
  fullscreen?: boolean;
  /** True on Step 0 Auth before account creation: shows fiery orange gradient instead of column */
  isAuthStage?: boolean;
  /** True on the final launch step for subtle wide climax framing */
  isFinalStep?: boolean;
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
const ROLL_STOP_DIST = 112; // lands cleanly on left half of cap, coasts smoothly to center
const AIR_DRAG = 0.06; // subtle aerodynamic drag during freefall
const FIXED_DT = 1 / 240; // sub-stepped Newtonian integration for 60Hz/120Hz determinism

interface BakedSprites {
  /** Fixed studio lighting sphere (peach highlight -> vermilion -> deep crimson) */
  ballLit: HTMLCanvasElement;
  /** Pure stippled surface grain disc rotated by rigid-body angle theta */
  ballGrain: HTMLCanvasElement;
  ballSize: number;
  /** Monolithic cylinder body + vermilion cap + stipple grain */
  column: HTMLCanvasElement;
  colW: number;
  colH: number;
  colPadX: number;
  colPadTop: number;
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

  // 1b. Rotating Analog Stipple Grain Disc (spins with angular velocity omega as the ball rolls!)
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

    const pat = gCtx.createPattern(grainTile, 'repeat');
    if (pat) {
      gCtx.fillStyle = pat;
      gCtx.fillRect(0, 0, ballSize, ballSize);
    }
    // Add a couple of ultra-subtle mineral flecks so rolling rotation is faintly perceptible
    const rng = mulberry32(420771);
    for (let i = 0; i < 42; i++) {
      const a = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * (BALL_R * 0.9);
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      gCtx.fillStyle = rng() > 0.5 ? 'rgba(60, 0, 0, 0.16)' : 'rgba(255, 220, 200, 0.16)';
      gCtx.beginPath();
      gCtx.arc(px, py, 0.9 + rng() * 1.4, 0, Math.PI * 2);
      gCtx.fill();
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

  cachedSprites = { ballLit, ballGrain, ballSize, column, colW, colH, colPadX, colPadTop, dpr: safeDpr };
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
  | 'emerge_drop'
  | 'settled'
  | 'roll_off'
  | 'tipping'
  | 'freefall'
  | 'roll_arrest'
  | 'glide';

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
  // Auth-to-column emergence state (gradient condenses into solid sphere)
  authGlowAlpha: number;
  ballAlpha: number;
  ballScale: number;
  emergeSec: number;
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
  // Subtle anticipatory lean when user picks an option (zero bounce, auto-returns to 0)
  leanX: number;
  leanVx: number;
  leanTarget: number;
  leanHoldSec: number;
  // Track last rendered time for fixed-step accumulation
  lastMs: number;
  accumSec: number;
  // Direct columns visible during transition
  visibleSteps: Set<number>;
}

export const OnboardingColumnStage: React.FC<OnboardingColumnStageProps> = ({
  stepIndex,
  maxStep = 11,
  pulseKey = 0,
  isLaunching = false,
  compact = false,
  fullscreen = false,
  isAuthStage = false,
  isFinalStep = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const prevPulseKeyRef = useRef(pulseKey);
  const prevAuthStageRef = useRef(isAuthStage);

  const initialPos = columnWorldCenter(stepIndex);
  const physRef = useRef<PhysicsState>({
    phase: isAuthStage ? 'auth_idle' : 'settled',
    fromStep: stepIndex,
    toStep: stepIndex,
    bx: initialPos.x,
    by: isAuthStage ? initialPos.y - 380 : initialPos.y,
    vx: 0,
    vy: 0,
    theta: 0,
    omega: 0,
    authGlowAlpha: isAuthStage ? 1 : 0,
    ballAlpha: isAuthStage ? 0 : 1,
    ballScale: isAuthStage ? 0.84 : 1,
    emergeSec: 0,
    lipX: initialPos.x,
    freefallVx: 0,
    touchdownX: initialPos.x,
    arrestDecel: 0,
    rollDir: 1,
    camX: initialPos.x,
    camY: isAuthStage ? initialPos.y - 240 : initialPos.y,
    camVx: 0,
    camVy: 0,
    zoom: isAuthStage ? 0.88 : isFinalStep || stepIndex >= maxStep ? 0.88 : 1.0,
    zoomV: 0,
    leanX: 0,
    leanVx: 0,
    leanTarget: 0,
    leanHoldSec: 0,
    lastMs: 0,
    accumSec: 0,
    visibleSteps: isAuthStage ? new Set() : new Set([stepIndex]),
  });

  const drawFrameRef = useRef<() => void>(() => {});

  useEffect(() => {
    mountedRef.current = true;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      drawFrameRef.current();
    };

    const draw = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const sprites = buildBakedSprites(dpr);
      const p = physRef.current;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Pure seamless off-white background matching the right form panel identically
      ctx.fillStyle = STAGE_BG;
      ctx.fillRect(0, 0, w, h);

      // When rendered fullscreen behind the right panel, anchor cleanly inside the left 36vw focal zone
      const stageW = fullscreen ? Math.min(500, Math.max(340, w * 0.36)) : w;
      const baseScale = compact
        ? Math.min((w * 0.42) / (CAP_RX * 2), (h * 0.62) / 360)
        : Math.min((stageW * 0.69) / (CAP_RX * 2), (h * 0.50) / 380);
      const finalScale = baseScale * p.zoom;

      const anchorScreenX = fullscreen ? stageW * 0.50 : w * 0.50;
      const anchorScreenY = compact ? h * 0.72 : h * 0.60;

      // 1b. Signature fiery orange-vermilion auth gradient (matching Sign In / Log In LIGHT_STOPS)
      // Dissolves gracefully into the solid falling sphere on account creation
      if (p.authGlowAlpha > 0.008) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.authGlowAlpha));
        // Primary left-lower silk plume sweeping softly upward
        const plumeCx = compact ? w * 0.24 : stageW * 0.26;
        const plumeCy = compact ? h * 0.78 : h * 0.86;
        const plumeR = Math.max(stageW * 1.15, h * 0.86);
        const plume = ctx.createRadialGradient(plumeCx, plumeCy, plumeR * 0.02, plumeCx, plumeCy, plumeR);
        plume.addColorStop(0.0, 'rgba(230, 74, 25, 0.78)');   // #E64A19 Atrium Flame Orange Crest
        plume.addColorStop(0.22, 'rgba(245, 102, 52, 0.56)'); // #F56634 Vivid Vermilion-Coral
        plume.addColorStop(0.44, 'rgba(255, 150, 102, 0.34)');// #FF9666 Warm Tangerine Glow
        plume.addColorStop(0.66, 'rgba(255, 195, 160, 0.18)');// #FFC3A0 Soft Sunlit Apricot
        plume.addColorStop(0.84, 'rgba(255, 228, 212, 0.08)');// #FFE4D4 Airy Peach Silk
        plume.addColorStop(1.0, 'rgba(250, 249, 247, 0)');
        ctx.fillStyle = plume;
        ctx.fillRect(0, 0, w, h);

        // Elevated birth-core aura right where the sphere condenses and drops
        const coreX = compact ? w * 0.50 : anchorScreenX - 18 * finalScale;
        const coreY = compact ? h * 0.36 : h * 0.31;
        const coreR = Math.min(stageW * 0.68, h * (compact ? 0.52 : 0.44));
        const core = ctx.createRadialGradient(coreX, coreY, coreR * 0.04, coreX, coreY, coreR);
        core.addColorStop(0.0, 'rgba(230, 74, 25, 0.62)');
        core.addColorStop(0.28, 'rgba(245, 102, 52, 0.36)');
        core.addColorStop(0.58, 'rgba(255, 165, 122, 0.14)');
        core.addColorStop(1.0, 'rgba(250, 249, 247, 0)');
        ctx.fillStyle = core;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // Subtle warm bounce glow fading completely into #FAF9F7 with zero hard edge anywhere
      if (p.ballAlpha > 0.02) {
        const sphereScreenX = anchorScreenX + (p.bx - p.camX) * finalScale;
        const sphereScreenY = anchorScreenY + (p.by - p.camY) * finalScale - BALL_R * 0.85 * finalScale;
        const glowR = Math.min(stageW * 0.58, h * (isLaunching ? 0.56 : 0.42));
        const glow = ctx.createRadialGradient(
          sphereScreenX + BALL_R * 0.25 * finalScale,
          sphereScreenY,
          glowR * 0.04,
          sphereScreenX + BALL_R * 0.15 * finalScale,
          sphereScreenY,
          glowR
        );
        glow.addColorStop(0, (isFinalStep || p.toStep >= maxStep) ? 'rgba(255, 118, 66, 0.09)' : 'rgba(255, 128, 84, 0.055)');
        glow.addColorStop(0.55, 'rgba(255, 170, 130, 0.02)');
        glow.addColorStop(1, 'rgba(250, 249, 247, 0)');
        ctx.save();
        ctx.globalAlpha = p.ballAlpha;
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // 2. Render only active + adjacent transition columns (hidden lower column stays unseen at rest)
      const sortedVisible = Array.from(p.visibleSteps).sort((a, b) => a - b);

      for (const sIdx of sortedVisible) {
        const colPos = columnWorldCenter(sIdx);
        const sx = anchorScreenX + (colPos.x - p.camX) * finalScale;
        const sy = anchorScreenY + (colPos.y - p.camY) * finalScale;

        // Soft atmospheric perspective fade into #FAF9F7 with distance from camera focus
        const distNorm = Math.hypot(
          (colPos.x - p.camX) / COL_SPACING_X,
          (colPos.y - p.camY) / Math.max(200, COL_STEP_DROP_Y * 1.35)
        );
        const colAlpha = Math.max(0, Math.min(1, 1 - Math.max(0, distNorm - 0.20) * 0.88));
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

            // Softbox penumbra spreads subtly with altitude
            const penumbraSpread = 1 + altNorm * 0.72;
            const shadowLen = (168 + altNorm * 85) * finalScale;

            // 1. Directional umbra + flaring soft penumbra (organic multi-slice radial ellipses, zero hard polygon corners)
            ctx.save();
            ctx.translate(anchorX, anchorY);
            ctx.rotate(rayAngle);

            // Slightly wider diffuse ambient bounce skirt along the whole shadow throw
            const skirtRx = shadowLen * 0.62;
            const skirtRy = (52 + altNorm * 22) * penumbraSpread * finalScale;
            const skirtCx = shadowLen * 0.42;
            ctx.save();
            ctx.translate(skirtCx, 0);
            ctx.scale(1, skirtRy / Math.max(1, skirtRx));
            const skirtGrad = ctx.createRadialGradient(0, 0, skirtRx * 0.08, 0, 0, skirtRx);
            skirtGrad.addColorStop(0, `rgba(68, 0, 0, ${baseAlpha * 0.34})`);
            skirtGrad.addColorStop(0.55, `rgba(115, 0, 0, ${baseAlpha * 0.16})`);
            skirtGrad.addColorStop(1, 'rgba(180, 0, 0, 0)');
            ctx.fillStyle = skirtGrad;
            ctx.beginPath();
            ctx.arc(0, 0, skirtRx, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // Stepped core shadow slices: narrow & deep dark burgundy under sphere, smoothly fanning & fading down-left
            const SLICES = 6;
            for (let i = 0; i < SLICES; i++) {
              const t = i / (SLICES - 1);
              const sliceX = (4 + t * (shadowLen * 0.78)) - (i === 0 ? 4 * finalScale : 0);
              const alongR = (30 + t * 38) * penumbraSpread * finalScale;
              const perpR = (34 + t * 24) * penumbraSpread * finalScale;
              // Exponentially richer near sphere base, smoothly dissolving toward outer cap rim
              const sliceAlpha =
                baseAlpha * (0.48 * Math.pow(1 - t * 0.80, 1.35)) * (i === 0 ? 1.15 : 1);
              if (sliceAlpha < 0.012) continue;

              const rDark = Math.round(28 + t * 44);
              ctx.save();
              ctx.translate(sliceX, 0);
              ctx.scale(1, perpR / Math.max(1, alongR));
              const sGrad = ctx.createRadialGradient(0, 0, alongR * 0.06, 0, 0, alongR);
              sGrad.addColorStop(0, `rgba(${rDark}, 0, 0, ${Math.min(0.86, sliceAlpha)})`);
              sGrad.addColorStop(0.46, `rgba(${Math.min(115, rDark + 22)}, 0, 0, ${sliceAlpha * 0.62})`);
              sGrad.addColorStop(1, 'rgba(155, 0, 0, 0)');
              ctx.fillStyle = sGrad;
              ctx.beginPath();
              ctx.arc(0, 0, alongR, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }

            // Elongated directional core crease tucked right behind the sphere base (gives crisp studio-key definition)
            const coreLen = (96 + altNorm * 28) * finalScale;
            const coreWidth = (28 + altNorm * 14) * penumbraSpread * finalScale;
            ctx.save();
            ctx.translate(coreLen * 0.40, 0);
            ctx.scale(1, coreWidth / Math.max(1, coreLen * 0.56));
            const coreGrad = ctx.createRadialGradient(0, 0, coreLen * 0.05, 0, 0, coreLen * 0.56);
            coreGrad.addColorStop(0, `rgba(26, 0, 0, ${baseAlpha * 0.56})`);
            coreGrad.addColorStop(0.5, `rgba(54, 0, 0, ${baseAlpha * 0.30})`);
            coreGrad.addColorStop(1, 'rgba(120, 0, 0, 0)');
            ctx.fillStyle = coreGrad;
            ctx.beginPath();
            ctx.arc(0, 0, coreLen * 0.56, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            ctx.restore(); // end rotated shadow frame

            // 2. Tight physical contact ambient occlusion (only when sphere touches or nearly touches cap!)
            const contactFade = Math.exp(-h / 22);
            const contactAlpha = 0.88 * contactFade * proximity * colAlpha;
            if (contactAlpha > 0.02) {
              const cRx = 44 * finalScale;
              const cRy = 13.5 * finalScale;
              const cX = sx + dxToBall * finalScale - 5 * finalScale;
              const cY = sy + 9.5 * finalScale;
              ctx.save();
              ctx.translate(cX, cY);
              ctx.scale(1, cRy / cRx);
              const ocGrad = ctx.createRadialGradient(0, 0, cRx * 0.04, 0, 0, cRx);
              ocGrad.addColorStop(0, `rgba(20, 0, 0, ${contactAlpha})`);
              ocGrad.addColorStop(0.42, `rgba(46, 0, 0, ${contactAlpha * 0.68})`);
              ocGrad.addColorStop(1, 'rgba(110, 0, 0, 0)');
              ctx.fillStyle = ocGrad;
              ctx.beginPath();
              ctx.arc(0, 0, cRx, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }

            // 3. Soft dark pin-point kiss directly beneath exact bottom pole
            const kissAlpha = 0.68 * Math.exp(-h / 10) * proximity * colAlpha;
            if (kissAlpha > 0.02) {
              const kRx = 18 * finalScale;
              const kRy = 5.5 * finalScale;
              ctx.save();
              ctx.translate(sx + dxToBall * finalScale - 2 * finalScale, sy + 9.5 * finalScale);
              ctx.scale(1, kRy / kRx);
              const kGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, kRx);
              kGrad.addColorStop(0, `rgba(14, 0, 0, ${kissAlpha})`);
              kGrad.addColorStop(1, 'rgba(38, 0, 0, 0)');
              ctx.fillStyle = kGrad;
              ctx.beginPath();
              ctx.arc(0, 0, kRx, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }

            ctx.restore();
          }
        }

        ctx.restore();
      }

      // 3. Draw Sphere: fixed room lighting + physically rotating stippled surface grain (zero bounce/squash!)
      if (p.ballAlpha > 0.01) {
        const contactScreenX = anchorScreenX + (p.bx - p.camX) * finalScale;
        const contactScreenY = anchorScreenY + (p.by - p.camY) * finalScale + 10 * finalScale;
        const ballVisualScale = finalScale * p.ballScale;
        const drawBallSize = sprites.ballSize * ballVisualScale;
        const sphereCenterX = contactScreenX;
        const sphereCenterY = contactScreenY - BALL_R * ballVisualScale;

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

        // Physically rotated stipple texture disc (shows authentic rolling angular momentum!)
        ctx.save();
        ctx.translate(sphereCenterX, sphereCenterY);
        ctx.rotate(p.theta);
        ctx.globalCompositeOperation = 'overlay';
        ctx.globalAlpha = 0.28;
        ctx.drawImage(sprites.ballGrain, -drawBallSize * 0.5, -drawBallSize * 0.5, drawBallSize, drawBallSize);
        ctx.globalCompositeOperation = 'soft-light';
        ctx.globalAlpha = 0.34;
        ctx.drawImage(sprites.ballGrain, -drawBallSize * 0.5, -drawBallSize * 0.5, drawBallSize, drawBallSize);
        ctx.restore();

        ctx.restore();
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
  }, [compact, fullscreen, isFinalStep, isLaunching, maxStep]);

  const stepPhysics = (dt: number) => {
    const p = physRef.current;
    const fromPos = columnWorldCenter(p.fromStep);
    const targetPos = columnWorldCenter(p.toStep);
    const restZoom = isFinalStep || p.toStep >= maxStep ? 0.88 : 1.0;

    // --- 1. Rigid-Body Sphere Simulation ---
    if (p.phase === 'auth_idle') {
      // Quiet fiery orange gradient resting state (zero movement, zero CPU drain)
      p.authGlowAlpha = 1;
      p.ballAlpha = 0;
      return;
    } else if (p.phase === 'emerge_drop') {
      // Signature opening shot: sphere condenses out of the Sign In orange gradient and drops into Column 0
      p.emergeSec += dt;
      const tCond = Math.min(1, p.emergeSec / 0.24);
      const easeCond = 1 - Math.pow(1 - tCond, 3);
      p.ballAlpha = easeCond;
      p.ballScale = 0.84 + 0.16 * easeCond;

      // Orange gradient dissolves smoothly into pure off-white as the solid sphere claims the frame
      p.authGlowAlpha = Math.max(0, 1 - Math.max(0, p.emergeSec - 0.08) / 0.62);

      // Overlap release slightly at 0.14s so condensation flows seamlessly into gravity fall
      if (p.emergeSec >= 0.14) {
        p.vy += GRAVITY * dt;
        p.by += p.vy * dt;
        // Soft centering drift from the gradient crest directly over Column 0
        p.bx += (targetPos.x - p.bx) * 5.2 * dt;
        p.omega = 0.55;
        p.theta += p.omega * dt;

        // Inelastic dead-weight touchdown onto Column 0 (zero bounce!)
        if (p.by >= targetPos.y) {
          const impactVy = p.vy;
          p.bx = targetPos.x;
          p.by = targetPos.y;
          p.vx = 0;
          p.vy = 0;
          p.omega = 0;
          p.ballAlpha = 1;
          p.ballScale = 1;
          p.camVy += Math.min(138, impactVy * 0.13);
          p.phase = 'settled';
        }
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

        // Heavy ceramic thud absorbed by the STONE PILLAR & CINEMA CAMERA — NOT by bouncing the ball!
        const thudImpulse = Math.min(132, impactVy * 0.13);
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
      // Subtle zero-bounce anticipatory lean when user selects an option card
      if (p.leanHoldSec > 0) {
        p.leanHoldSec = Math.max(0, p.leanHoldSec - dt);
        if (p.leanHoldSec === 0) {
          p.leanTarget = 0;
        }
      }
      if (Math.abs(p.leanX - p.leanTarget) > 0.02 || Math.abs(p.leanVx) > 0.05) {
        const prevLeanX = p.leanX;
        const leanOmega = 8.4;
        const leanZeta = 1.0; // critically damped: zero wobble, zero bounce
        const leanA = leanOmega * leanOmega * (p.leanTarget - p.leanX) - 2 * leanZeta * leanOmega * p.leanVx;
        p.leanVx += leanA * dt;
        p.leanX += p.leanVx * dt;
        p.bx = targetPos.x + p.leanX;
        p.by = targetPos.y;
        p.theta += (p.leanX - prevLeanX) / BALL_R;
      } else if (p.leanX !== 0 && p.leanTarget === 0) {
        p.leanX = 0;
        p.leanVx = 0;
        p.bx = targetPos.x;
        p.by = targetPos.y;
      }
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

    // Fade any leftover auth glow completely once past emerge_drop
    if (p.phase !== 'emerge_drop' && p.authGlowAlpha > 0) {
      p.authGlowAlpha = Math.max(0, p.authGlowAlpha - dt * 2.2);
    }

    if (p.phase === 'emerge_drop') {
      // Smooth cinema tilt following the newborn sphere from the orange crest down to Column 0
      const dropFrac = Math.max(0, Math.min(1, (p.by - (targetPos.y - 380)) / 380));
      const revealArc = Math.sin(dropFrac * Math.PI);
      camTargetX = targetPos.x;
      camTargetY = p.by + p.vy * 0.14 + (1 - dropFrac) * 55;
      zoomTarget = Math.max(0.81, restZoom - 0.10 - revealArc * 0.08);
      camOmega = 6.2;
      camZeta = 0.99;
      zOmega = 3.8;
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
      zoomTarget = restZoom - remFrac * 0.045;
      camOmega = 5.6;
      camZeta = 1.03; // velvety dead stop absorbing the downward thud without springiness
      zOmega = 3.6; // slow cinematic dolly push-in as the sphere settles
    } else if (p.phase === 'glide') {
      // Multi-step or reverse glide: smooth bell-curve pull-back peaking mid-flight
      const arc = Math.sin(travelProgress * Math.PI);
      camTargetX = p.bx + p.vx * 0.08;
      camTargetY = p.by + p.vy * 0.08;
      zoomTarget = Math.max(0.76, restZoom - arc * 0.18);
      camOmega = 6.2;
      camZeta = 0.98;
      zOmega = 4.0;
    }

    // Semi-implicit Euler damped spring-arm (zero sloppy overshoot)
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
  };

  const isSystemAtRest = (): boolean => {
    const p = physRef.current;
    if (p.phase === 'auth_idle') return true;
    if (p.phase !== 'settled') return false;
    const targetPos = columnWorldCenter(p.toStep);
    const restZoom = isFinalStep || p.toStep >= maxStep ? 0.88 : 1.0;
    return (
      p.authGlowAlpha <= 0.005 &&
      p.leanHoldSec <= 0 &&
      Math.abs(p.leanX) < 0.25 &&
      Math.abs(p.leanVx) < 0.8 &&
      Math.hypot(p.camX - targetPos.x, p.camY - targetPos.y) < 0.45 &&
      Math.hypot(p.camVx, p.camVy) < 1.5 &&
      Math.abs(p.zoom - restZoom) < 0.0015 &&
      Math.abs(p.zoomV) < 0.004
    );
  };

  const startLoop = () => {
    if (rafRef.current !== null) return;
    physRef.current.lastMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    physRef.current.accumSec = 0;

    const tick = (now: number) => {
      if (!mountedRef.current) {
        rafRef.current = null;
        return;
      }
      const p = physRef.current;
      const rawDt = Math.max(0, Math.min(0.05, (now - p.lastMs) / 1000));
      p.lastMs = now;
      p.accumSec += rawDt;

      // Deterministic fixed-timestep sub-stepping (identical physics on 60Hz & 120Hz)
      let steps = 0;
      while (p.accumSec >= FIXED_DT && steps < 20) {
        stepPhysics(FIXED_DT);
        p.accumSec -= FIXED_DT;
        steps++;
      }

      if (isSystemAtRest()) {
        const targetPos = columnWorldCenter(p.toStep);
        const restZoom = isFinalStep || p.toStep >= maxStep ? 0.88 : 1.0;
        if (p.phase !== 'auth_idle') {
          p.bx = targetPos.x;
          p.by = targetPos.y;
          p.camX = targetPos.x;
          p.camY = targetPos.y;
          p.camVx = 0;
          p.camVy = 0;
          p.zoom = restZoom;
          p.zoomV = 0;
          p.authGlowAlpha = 0;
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
      p.phase = 'settled';
      p.visibleSteps = new Set([stepIndex]);
      drawFrameRef.current();
      return;
    }

    p.fromStep = p.toStep;
    p.toStep = stepIndex;
    p.visibleSteps = new Set([p.fromStep, p.toStep]);
    // Hand off any anticipatory lean smoothly into the roll or glide
    p.leanTarget = 0;
    p.leanHoldSec = 0;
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

    if (isAuthStage) {
      // Returned to Auth screen: restore pure glowing orange gradient backdrop
      p.phase = 'auth_idle';
      p.fromStep = stepIndex;
      p.toStep = stepIndex;
      p.bx = targetPos.x;
      p.by = targetPos.y - 380;
      p.vx = 0;
      p.vy = 0;
      p.omega = 0;
      p.authGlowAlpha = 1;
      p.ballAlpha = 0;
      p.ballScale = 0.84;
      p.emergeSec = 0;
      p.camX = targetPos.x;
      p.camY = targetPos.y - 240;
      p.camVx = 0;
      p.camVy = 0;
      p.zoom = 0.88;
      p.zoomV = 0;
      p.visibleSteps = new Set();
      drawFrameRef.current();
      return;
    }

    // Leaving Auth into Language/Onboarding: trigger the signature orange-gradient drop!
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
      p.ballAlpha = 1;
      p.ballScale = 1;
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

    p.phase = 'emerge_drop';
    p.fromStep = stepIndex;
    p.toStep = stepIndex;
    p.bx = targetPos.x - 18;
    p.by = targetPos.y - 380;
    p.vx = 0;
    p.vy = 0;
    p.omega = 0.55;
    p.authGlowAlpha = 1;
    p.ballAlpha = 0;
    p.ballScale = 0.84;
    p.emergeSec = 0;
    p.camX = targetPos.x;
    p.camY = targetPos.y - 240;
    p.camVx = 0;
    p.camVy = 0;
    p.zoom = 0.88;
    p.zoomV = 0;
    p.leanX = 0;
    p.leanVx = 0;
    p.leanTarget = 0;
    p.leanHoldSec = 0;
    p.visibleSteps = new Set([stepIndex]);
    startLoop();
  }, [isAuthStage, isFinalStep, stepIndex]);

  // Subtle zero-bounce anticipatory forward lean when user picks an option card
  useEffect(() => {
    if (pulseKey === prevPulseKeyRef.current) return;
    prevPulseKeyRef.current = pulseKey;
    const p = physRef.current;
    if (p.phase !== 'settled' || isFinalStep || p.toStep >= maxStep || prefersReducedMotion()) return;
    p.leanTarget = 16;
    p.leanHoldSec = 0.28;
    startLoop();
  }, [pulseKey, maxStep, isFinalStep]);

  return (
    <div
      ref={containerRef}
      dir="ltr"
      aria-hidden="true"
      className={`${
        fullscreen
          ? 'absolute inset-0 w-full h-full pointer-events-none z-0'
          : 'relative'
      } overflow-hidden select-none bg-[#FAF9F7] ${className}`}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};
