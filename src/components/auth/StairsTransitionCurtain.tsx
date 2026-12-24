import React, { useMemo } from 'react';

export type StairsTransitionPhase = 'single' | 'enter' | 'exit';
export type StairsTransitionTone = 'light' | 'warm';

export interface StairsTransitionCurtainProps {
  direction: 'forward' | 'reverse';
  columnCount: number;
  isAr: boolean;
  phase?: StairsTransitionPhase;
  tone?: StairsTransitionTone;
}

const COLUMN_DURATION_SEC = 1.12;
const ENTER_COLUMN_DURATION_SEC = 0.48;
const EXIT_COLUMN_DURATION_SEC = 0.58;
const STAGGER_SPREAD_SEC = 0.2;

/**
 * Safe midpoint (ms) when every monolith simultaneously seals the viewport
 * (last column starts at 0.20s + 0.48s enter = 0.68s) before behind-the-scenes swap.
 */
export const STAIRS_SWAP_DELAY_MS = Math.round(
  (ENTER_COLUMN_DURATION_SEC + STAGGER_SPREAD_SEC) * 1000 + 20
);

/**
 * Total lifecycle (ms) for single-pass mode until the final column clears offscreen.
 */
export const STAIRS_TOTAL_DURATION_MS = Math.round(
  (COLUMN_DURATION_SEC + STAGGER_SPREAD_SEC) * 1000 + 30
);

/**
 * Total lifecycle (ms) for the exit phase of two-phase mount-aware mode.
 */
export const STAIRS_EXIT_DURATION_MS = Math.round(
  (EXIT_COLUMN_DURATION_SEC + STAGGER_SPREAD_SEC) * 1000 + 30
);

// Deterministic PRNG & 256×256 warm analog grain tile shared with OnboardingColumnStage & ThermalGradientCanvas
let cachedGrainDataUrl: string | null = null;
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

function getCurtainGrainUrl(): string | null {
  if (typeof document === 'undefined') return null;
  if (cachedGrainDataUrl) return cachedGrainDataUrl;
  try {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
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
    cachedGrainDataUrl = `url("${c.toDataURL('image/png')}")`;
    return cachedGrainDataUrl;
  } catch {
    return null;
  }
}

/**
 * Architectural ease-out wave stagger — opening columns surge smoothly,
 * trailing columns glide in with weighted composure (never robotic uniform spacing).
 */
function getWaveDelaySec(index: number, count: number, isAr: boolean): number {
  if (count <= 1) return 0;
  const orderedIdx = isAr ? count - 1 - index : index;
  const normalized = orderedIdx / (count - 1);
  return Number((STAGGER_SPREAD_SEC * Math.pow(normalized, 0.84)).toFixed(4));
}

export const StairsTransitionCurtain: React.FC<StairsTransitionCurtainProps> = ({
  direction,
  columnCount,
  isAr,
  phase = 'single',
  tone = 'light',
}) => {
  const grainUrl = useMemo(() => getCurtainGrainUrl(), []);

  if (
    columnCount <= 0 ||
    (typeof document !== 'undefined' &&
      document.documentElement.getAttribute('data-atr-motion') === 'off')
  ) {
    return null;
  }

  return (
    <div
      className="stairs-curtain-root"
      aria-hidden="true"
      data-direction={direction}
      data-phase={phase}
      data-tone={tone}
      style={
        grainUrl
          ? ({ '--stairs-grain-url': grainUrl } as React.CSSProperties)
          : undefined
      }
    >
      {/* Synchronized warm porcelain-oxblood studio scrim behind monoliths */}
      <div className="stairs-curtain-scrim" />

      {/* GPU-composited ceramic monoliths with cross-curtain single-lamp lighting & warm film grain */}
      <div className="stairs-curtain-grid">
        {Array.from({ length: columnCount }, (_, idx) => {
          const delaySec = getWaveDelaySec(idx, columnCount, isAr);
          const orderedIdx = isAr ? columnCount - 1 - idx : idx;
          const lightProgress =
            columnCount <= 1 ? 0.5 : orderedIdx / (columnCount - 1);

          return (
            <div
              key={idx}
              className="stairs-curtain-col"
              data-direction={direction}
              style={
                {
                  '--stairs-delay': `${delaySec}s`,
                  '--stairs-light': lightProgress.toFixed(3),
                  '--stairs-idx': orderedIdx,
                } as React.CSSProperties
              }
            >
              <div className="stairs-curtain-col-fill" />
              <div className="stairs-curtain-col-rim" />
              <div className="stairs-curtain-col-grain" />
              <div className="stairs-curtain-crest stairs-curtain-crest--top" />
              <div className="stairs-curtain-crest stairs-curtain-crest--bottom" />
            </div>
          );
        })}
      </div>
    </div>
  );
};
