import React, { useEffect, useRef, useState } from 'react';
import type { SupportedLanguage } from '../../types/index';
import {
  BRAND_COLORS,
  LOCKUP_METRICS,
  MARK_DIAMOND,
  MARK_PETALS,
  WORDMARK_LETTERS,
  WORDMARK_ORDER,
} from '../../atrium/components/Logo/atriumBrandData';

export interface AtriumLaunchLoaderProps {
  isOpen: boolean;
  /** When false, holds transparent so the real OnboardingColumnStage canvas plays uninterrupted */
  revealed?: boolean;
  language: SupportedLanguage;
  workspaceName?: string;
  categoryTitle?: string;
  variant?: 'dark' | 'light';
}

// =========================================================================
// UNHURRIED, SERENE LOCKUP REVEAL (seconds after exact canvas handoff)
// =========================================================================
const T_PETAL_START = 0.14;     // Calm breath after the orange diamond arrives
const T_PETAL_STAGGER = 0.16;   // Measured clockwise cadence (no rushed burst)
const T_PETAL_DUR = 0.72;       // Critically damped gentle unfold
const T_LOCKUP_SHIFT = 0.92;    // Mark glides calmly into horizontal lockup seat
const T_LOCKUP_DUR = 0.78;
const T_WORD_START = 1.12;      // Wordmark letters rise serenely into baseline
const T_WORD_STAGGER = 0.055;
const T_WORD_DUR = 0.56;
const T_IDOT_START = 1.54;      // Quiet sympathetic orange diamond dot on 'i'
const T_IDOT_DUR = 0.50;
const T_LABEL_START = 1.72;     // Quiet "Loading your space" exhale
const T_LABEL_DUR = 0.64;
const T_SETTLED = 2.48;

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

function calmEaseOut(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3.4);
}

function getLoadingHeading(language: SupportedLanguage): string {
  if (language === 'ar') return 'جارٍ تجهيز مساحتك';
  if (language === 'fr') return 'Chargement de votre espace';
  return 'Loading your space';
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => {
      const attrOff =
        typeof document !== 'undefined' &&
        document.documentElement.getAttribute('data-atr-motion') === 'off';
      setReduced(mq.matches || attrOff);
    };
    read();
    mq.addEventListener?.('change', read);
    return () => mq.removeEventListener?.('change', read);
  }, []);

  return reduced;
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => setIsMobile(window.innerWidth < 1024);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return isMobile;
}

export const AtriumLaunchLoader: React.FC<AtriumLaunchLoaderProps> = ({
  isOpen,
  revealed = true,
  language,
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const isMobile = useIsMobileViewport();
  const isAr = language === 'ar';
  const heading = getLoadingHeading(language);

  const svgWrapRef = useRef<HTMLDivElement | null>(null);
  const markGroupRef = useRef<SVGGElement | null>(null);
  const diamondRef = useRef<SVGGElement | null>(null);
  const petalRefs = useRef<Array<SVGGElement | null>>([null, null, null, null]);
  const letterRefs = useRef<Array<SVGPathElement | null>>([]);
  const iDotRef = useRef<SVGGElement | null>(null);
  const labelRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    if (!isOpen || !revealed) return;

    const svgWrap = svgWrapRef.current;
    const markGroup = markGroupRef.current;
    const diamond = diamondRef.current;
    const labelEl = labelRef.current;

    if (reducedMotion) {
      if (svgWrap) svgWrap.style.opacity = '1';
      if (diamond) diamond.setAttribute('opacity', '1');
      if (markGroup) {
        markGroup.setAttribute(
          'transform',
          isMobile
            ? `translate(${LOCKUP_METRICS.stacked.markCenter[0]} ${LOCKUP_METRICS.stacked.markCenter[1]}) scale(${LOCKUP_METRICS.stacked.markScale})`
            : `translate(${LOCKUP_METRICS.horizontal.markCenter[0]} ${LOCKUP_METRICS.horizontal.markCenter[1]})`
        );
      }
      for (let i = 0; i < 4; i++) {
        const pt = petalRefs.current[i];
        if (!pt) continue;
        pt.setAttribute('opacity', '1');
        pt.setAttribute('transform', 'translate(0 0) rotate(0) scale(1)');
      }
      for (let i = 0; i < WORDMARK_ORDER.length; i++) {
        const lNode = letterRefs.current[i];
        if (!lNode) continue;
        lNode.setAttribute('opacity', '1');
        lNode.setAttribute('transform', 'translate(0 0)');
      }
      if (iDotRef.current) {
        const { iDotCenter, iDotScale } = LOCKUP_METRICS.horizontal;
        iDotRef.current.setAttribute('opacity', '1');
        iDotRef.current.setAttribute(
          'transform',
          `translate(${iDotCenter[0]} ${iDotCenter[1]}) scale(${iDotScale})`
        );
      }
      if (labelEl) {
        labelEl.style.opacity = '1';
        labelEl.style.transform = 'translate3d(-50%, 0, 0)';
      }
      return;
    }

    // Immediate frame-0 exact diamond placement (0px jump from canvas morph endpoint)
    if (svgWrap) svgWrap.style.opacity = '1';
    if (diamond) {
      diamond.setAttribute('opacity', '1');
      diamond.setAttribute('transform', 'scale(1)');
    }
    if (markGroup) {
      if (isMobile) {
        const startY = 1144 * 0.5;
        markGroup.setAttribute(
          'transform',
          `translate(${LOCKUP_METRICS.stacked.markCenter[0]} ${startY.toFixed(1)}) scale(${LOCKUP_METRICS.stacked.markScale})`
        );
      } else {
        const startX = 61 + LOCKUP_METRICS.horizontal.width / 2;
        markGroup.setAttribute(
          'transform',
          `translate(${startX.toFixed(1)} ${LOCKUP_METRICS.horizontal.markCenter[1]})`
        );
      }
    }
    for (let i = 0; i < 4; i++) {
      petalRefs.current[i]?.setAttribute('opacity', '0');
    }
    for (let i = 0; i < WORDMARK_ORDER.length; i++) {
      letterRefs.current[i]?.setAttribute('opacity', '0');
    }
    iDotRef.current?.setAttribute('opacity', '0');
    if (labelEl) {
      labelEl.style.opacity = '0';
      labelEl.style.transform = 'translate3d(-50%, 10px, 0)';
    }

    let rafId = 0;
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const renderFrame = (now: number) => {
      const elapsed = Math.max(0, (now - t0) / 1000);

      // 1. Official orange diamond sits calmly in place at exact center (no bounce, no tremor)
      if (diamond) {
        diamond.setAttribute('opacity', '1');
        diamond.setAttribute('transform', 'scale(1)');
      }

      // 2. Four ink petals fan open one by one clockwise with calm, critically damped motion
      for (let i = 0; i < 4; i++) {
        const pNode = petalRefs.current[i];
        if (!pNode) continue;
        const localT = elapsed - (T_PETAL_START + i * T_PETAL_STAGGER);
        if (localT <= 0) {
          pNode.setAttribute('opacity', '0');
          continue;
        }
        const norm = clamp01(localT / T_PETAL_DUR);
        const ease = calmEaseOut(norm);
        const rot = lerp(-16, 0, ease);
        const sc = lerp(0.86, 1.0, ease);
        const angle = (i * Math.PI) / 2 - Math.PI / 4;
        const dist = lerp(-34, 0, ease);
        const tx = Math.cos(angle) * dist;
        const ty = Math.sin(angle) * dist;
        pNode.setAttribute('opacity', smoothstep(norm / 0.55).toFixed(3));
        pNode.setAttribute(
          'transform',
          `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) rotate(${rot.toFixed(2)}) scale(${sc.toFixed(4)})`
        );
      }

      // 3. Complete mark glides calmly into its official lockup seat
      if (markGroup) {
        const shiftNorm = clamp01((elapsed - T_LOCKUP_SHIFT) / T_LOCKUP_DUR);
        const shiftEase = smootherstep(shiftNorm);
        if (isMobile) {
          const startY = 1144 * 0.5;
          const my = lerp(startY, LOCKUP_METRICS.stacked.markCenter[1], shiftEase);
          markGroup.setAttribute(
            'transform',
            `translate(${LOCKUP_METRICS.stacked.markCenter[0]} ${my.toFixed(1)}) scale(${LOCKUP_METRICS.stacked.markScale})`
          );
        } else {
          const startX = 61 + LOCKUP_METRICS.horizontal.width / 2;
          const mx = lerp(startX, LOCKUP_METRICS.horizontal.markCenter[0], shiftEase);
          markGroup.setAttribute(
            'transform',
            `translate(${mx.toFixed(1)} ${LOCKUP_METRICS.horizontal.markCenter[1]})`
          );
        }
      }

      // 4. Lowercase 'atrium' wordmark rises gently letter by letter
      for (let i = 0; i < WORDMARK_ORDER.length; i++) {
        const lNode = letterRefs.current[i];
        if (!lNode) continue;
        const localT = elapsed - (T_WORD_START + i * T_WORD_STAGGER);
        if (localT <= 0) {
          lNode.setAttribute('opacity', '0');
          continue;
        }
        const norm = clamp01(localT / T_WORD_DUR);
        const ease = calmEaseOut(norm);
        const ty = lerp(28, 0, ease);
        lNode.setAttribute('opacity', smoothstep(norm / 0.60).toFixed(3));
        lNode.setAttribute('transform', `translate(0 ${ty.toFixed(2)})`);
      }

      // 5. Sympathetic orange diamond dot on 'i' settles calmly into place
      const iDot = iDotRef.current;
      if (iDot) {
        const localT = elapsed - T_IDOT_START;
        const { iDotCenter, iDotScale } = LOCKUP_METRICS.horizontal;
        if (localT <= 0) {
          iDot.setAttribute('opacity', '0');
        } else {
          const norm = clamp01(localT / T_IDOT_DUR);
          const ease = calmEaseOut(norm);
          const dropY = lerp(-24, 0, ease);
          const sc = iDotScale * lerp(0.72, 1.0, ease);
          iDot.setAttribute('opacity', smoothstep(norm / 0.45).toFixed(3));
          iDot.setAttribute(
            'transform',
            `translate(${iDotCenter[0]} ${(iDotCenter[1] + dropY).toFixed(2)}) scale(${Math.max(0.01, sc).toFixed(4)})`
          );
        }
      }

      // 6. Quiet "Loading your space" exhale & gentle ambient breathing
      if (labelEl) {
        const localT = elapsed - T_LABEL_START;
        if (localT <= 0) {
          labelEl.style.opacity = '0';
          labelEl.style.transform = 'translate3d(-50%, 10px, 0)';
        } else {
          const norm = clamp01(localT / T_LABEL_DUR);
          const ease = calmEaseOut(norm);
          const breathe =
            elapsed > T_SETTLED
              ? 0.90 + 0.10 * Math.cos((elapsed - T_SETTLED) * 1.65)
              : 1;
          labelEl.style.opacity = (ease * breathe).toFixed(3);
          labelEl.style.transform = `translate3d(-50%, ${lerp(10, 0, ease).toFixed(2)}px, 0)`;
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [isOpen, revealed, reducedMotion, isMobile]);

  if (!isOpen) return null;

  const lockupSpec = isMobile ? LOCKUP_METRICS.stacked : LOCKUP_METRICS.horizontal;
  const wordmarkTransform = isMobile
    ? `translate(${LOCKUP_METRICS.stacked.wordTranslate[0]} ${LOCKUP_METRICS.stacked.wordTranslate[1]})`
    : undefined;
  const { iDotCenter, iDotScale } = LOCKUP_METRICS.horizontal;
  const svgH = isMobile ? 128 : 82;
  const opticalTop = isMobile ? '43%' : '46.5%';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={heading}
      data-testid="atrium-launch-loader"
      dir={isAr ? 'rtl' : 'ltr'}
      className={`fixed inset-0 z-[9985] overflow-hidden select-none pointer-events-none ${
        isMobile ? 'bg-white' : 'bg-transparent'
      }`}
      style={{
        opacity: isMobile ? (revealed ? 1 : 0) : 1,
        transition:
          isMobile && !reducedMotion
            ? 'opacity 480ms cubic-bezier(0.22, 1, 0.36, 1)'
            : 'none',
      }}
    >
      <div
        ref={svgWrapRef}
        style={{
          opacity: revealed && reducedMotion ? 1 : 0,
          height: svgH,
          top: opticalTop,
          left: '50%',
          transform: 'translate(-50%, -50%)',
          willChange: 'opacity',
        }}
        className="absolute flex items-center justify-center pointer-events-none"
      >
        <svg
          viewBox={lockupSpec.viewBox}
          height={svgH}
          width={(svgH * lockupSpec.width) / lockupSpec.height}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="block overflow-visible"
          aria-hidden="true"
        >
          <g transform={wordmarkTransform}>
            {WORDMARK_ORDER.map((ch, idx) => (
              <path
                key={ch}
                ref={(el) => {
                  letterRefs.current[idx] = el;
                }}
                d={WORDMARK_LETTERS[ch]}
                fill={BRAND_COLORS.ink}
                opacity={revealed && reducedMotion ? 1 : 0}
              />
            ))}
            <g
              ref={iDotRef}
              opacity={revealed && reducedMotion ? 1 : 0}
              transform={`translate(${iDotCenter[0]} ${iDotCenter[1]}) scale(${iDotScale})`}
            >
              <path d={MARK_DIAMOND} fill={BRAND_COLORS.orange} />
            </g>
          </g>

          <g
            ref={markGroupRef}
            transform={
              isMobile
                ? `translate(${LOCKUP_METRICS.stacked.markCenter[0]} ${LOCKUP_METRICS.stacked.markCenter[1]}) scale(${LOCKUP_METRICS.stacked.markScale})`
                : `translate(${LOCKUP_METRICS.horizontal.markCenter[0]} ${LOCKUP_METRICS.horizontal.markCenter[1]})`
            }
          >
            {MARK_PETALS.map((d, idx) => (
              <g
                key={idx}
                ref={(el) => {
                  petalRefs.current[idx] = el;
                }}
                data-testid={`atr-loader-petal-${idx}`}
                opacity={revealed && reducedMotion ? 1 : 0}
              >
                <path d={d} fill={BRAND_COLORS.ink} />
              </g>
            ))}

            <g
              ref={diamondRef}
              className="atr-loader-diamond"
              opacity={revealed && reducedMotion ? 1 : 0}
            >
              <path d={MARK_DIAMOND} fill={BRAND_COLORS.orange} />
            </g>
          </g>
        </svg>
      </div>

      <p
        ref={labelRef}
        style={{
          opacity: revealed && reducedMotion ? 1 : 0,
          top: `calc(${opticalTop} + ${svgH / 2 + 28}px)`,
          left: '50%',
          transform: 'translate3d(-50%, 0, 0)',
          color: 'rgba(20, 17, 15, 0.56)',
          letterSpacing: isAr ? '0' : '-0.01em',
          willChange: 'opacity, transform',
        }}
        className={`absolute text-[14px] leading-[20px] font-medium text-center whitespace-nowrap pointer-events-none ${
          isAr ? 'font-[var(--font-ar)]' : ''
        }`}
      >
        {heading}
      </p>
    </div>
  );
};

AtriumLaunchLoader.displayName = 'AtriumLaunchLoader';
