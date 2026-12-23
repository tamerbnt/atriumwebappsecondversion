export const MOTION_DURATIONS_MS = {
  fast: 150,
  normal: 240,
  medium: 480,
  slow: 700,
  navBlob: 620,
  countUp: 1200,
  toast: 3200,
  shake: 360,
  loadingSpin: 900,
  loadingResetDelay: 1200,
} as const;

export const MOTION_EASINGS = {
  standard: 'cubic-bezier(0.22, 1, 0.36, 1)',
  outQuart: 'cubic-bezier(0.165, 0.84, 0.44, 1)',
  spring: 'cubic-bezier(0.24, 1.34, 0.38, 1)',
} as const;

export const MOTION_BEHAVIOR = {
  scrollLerp: 0.1,
  lenisLerp: 0.1,
  headerCompactPx: 40,
  headerCompactScrollPx: 40,
  heroParallaxRatio: 0.25,
  parallaxFactor: 0.25,
  svgDrawMultiplier: 1,
  revealStaggerMs: 60,
  revealStaggerCap: 6,
  magneticStrength: 0.22,
  magneticFactorX: 0.22,
  magneticFactorY: 0.22,
  magneticMaxOffsetPx: 10,
} as const;

export function evalEaseOutQuart(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 4);
}

export function simulateWheelLerpCurve(steps = 12, lerp = MOTION_BEHAVIOR.scrollLerp): number[] {
  const out: number[] = [];
  let cur = 0;
  for (let i = 0; i < steps; i++) {
    cur += (1 - cur) * lerp;
    out.push(Number(cur.toFixed(4)));
  }
  return out;
}

export const SITE_MOTION_CSS = `
[data-atrium-site="true"] {
  --site-motion-fast: ${MOTION_DURATIONS_MS.fast}ms;
  --site-motion-normal: ${MOTION_DURATIONS_MS.normal}ms;
  --site-motion-medium: ${MOTION_DURATIONS_MS.medium}ms;
  --site-motion-slow: ${MOTION_DURATIONS_MS.slow}ms;
  --site-ease-standard: ${MOTION_EASINGS.standard};
}
[data-atrium-site="true"][data-reduced-motion="true"] *,
[data-atrium-site="true"][data-reduced-motion="true"] *::before,
[data-atrium-site="true"][data-reduced-motion="true"] *::after {
  animation-duration: 0.001ms !important;
  transition-duration: 0.001ms !important;
}
`;
