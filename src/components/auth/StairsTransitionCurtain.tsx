import React from 'react';

export type StairsTransitionPhase = 'single' | 'enter' | 'exit';
export type StairsTransitionTone = 'light' | 'warm';

export interface StairsTransitionCurtainProps {
  direction: 'forward' | 'reverse';
  columnCount: number;
  isAr: boolean;
  phase?: StairsTransitionPhase;
  tone?: StairsTransitionTone;
}

const COLUMN_DURATION_SEC = 1.48;
const ENTER_COLUMN_DURATION_SEC = 0.68;
const EXIT_COLUMN_DURATION_SEC = 0.78;
const STAGGER_SPREAD_SEC = 0.26;

/**
 * Safe midpoint (ms) when every white column simultaneously seals the viewport
 * (last column starts at 0.26s + 0.68s enter = 0.94s) before behind-the-scenes swap.
 */
export const STAIRS_SWAP_DELAY_MS = Math.round(
  (ENTER_COLUMN_DURATION_SEC + STAGGER_SPREAD_SEC) * 1000 + 40
);

/**
 * Total lifecycle (ms) for single-pass mode until the final column clears offscreen.
 */
export const STAIRS_TOTAL_DURATION_MS = Math.round(
  (COLUMN_DURATION_SEC + STAGGER_SPREAD_SEC) * 1000 + 40
);

/**
 * Total lifecycle (ms) for the exit phase of two-phase mount-aware mode.
 */
export const STAIRS_EXIT_DURATION_MS = Math.round(
  (EXIT_COLUMN_DURATION_SEC + STAGGER_SPREAD_SEC) * 1000 + 40
);

/**
 * Smooth cinematic wave stagger — gentle fluid progression across columns
 * without abrupt gaps or robotic uniform timing.
 */
function getWaveDelaySec(index: number, count: number, isAr: boolean): number {
  if (count <= 1) return 0;
  const orderedIdx = isAr ? count - 1 - index : index;
  const normalized = orderedIdx / (count - 1);
  return Number((STAGGER_SPREAD_SEC * Math.pow(normalized, 0.92)).toFixed(4));
}

export const StairsTransitionCurtain: React.FC<StairsTransitionCurtainProps> = ({
  direction,
  columnCount,
  isAr,
  phase = 'single',
  tone = 'light',
}) => {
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
    >
      {/* Subtle white wash scrim synchronized with the columns */}
      <div className="stairs-curtain-scrim" />

      {/* Seamless GPU-composited pure white columns */}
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
