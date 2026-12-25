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
  /** 'aperture_blossom' slides 4 ink tiles directly out from behind the diamond over the returning thermal canvas */
  handoffMode?: 'diamond_only' | 'full_mark' | 'aperture_blossom';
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

// Exact hero mark/diamond sizes landed by OnboardingColumnStage (0.00px / 0.00% handoff match)
const HERO_MARK_DESKTOP_H = 216;
const HERO_DIAMOND_HALF_DESKTOP = 50; // optical area match with 58px radius Concept C sphere
const DESKTOP_LOCKUP_H = 82;
const MOBILE_LOCKUP_H = 128;
const MOBILE_HERO_MULT = 1.24;
const MOBILE_DIAMOND_START_MULT = 1.65;
const FULL_MARK_SHIFT_START = 0.08;
const FULL_MARK_SHIFT_DUR = 0.88;
const FULL_MARK_WORD_START = 0.34;
const FULL_MARK_IDOT_START = 0.78;
const FULL_MARK_LABEL_START = 0.96;
const FULL_MARK_SETTLED = 1.66;
// Diamond-only timings
const DIAMOND_BREATHE_START = 0.04;
const DIAMOND_BREATHE_DUR = 0.62;
const D_PETAL_START = 0.16;
const D_PETAL_STAGGER = 0.12;
const D_PETAL_DUR = 0.60;
const D_LOCKUP_SHIFT = 0.78;
const D_LOCKUP_DUR = 0.84;
const D_WORD_START = 1.04;
const D_IDOT_START = 1.44;
const D_LABEL_START = 1.56;
const D_SETTLED = 2.24;
// Concept C — Aperture Blossom timings (total ~1.88s active choreography)
const AB_DIAMOND_START = 0.04;
const AB_DIAMOND_DUR = 0.56;
const AB_PETAL_PAIR1 = 0.06;   // NE (0) & SW (2) — echoed from returning gradient corners
const AB_PETAL_PAIR2 = 0.125;  // SE (1) & NW (3) — +65ms diagonal stagger
const AB_PETAL_DUR = 0.60;
const AB_SHIFT_START = 0.68;
const AB_SHIFT_DUR = 0.74;
const AB_WORD_START = 0.84;
const AB_WORD_STAGGER = 0.05;
const AB_WORD_DUR = 0.52;
const AB_IDOT_START = 1.18;
const AB_IDOT_DUR = 0.42;
const AB_LABEL_START = 1.30;
const AB_LABEL_DUR = 0.54;
const AB_SETTLED = 1.88;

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
  handoffMode = 'aperture_blossom',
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
        pt.style.filter = 'none';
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

    const isFullMark = handoffMode === 'full_mark';
    const isAperture = handoffMode === 'aperture_blossom';
    const desktopHeroMult = HERO_MARK_DESKTOP_H / DESKTOP_LOCKUP_H;
    const desktopDiamondStartScale =
      HERO_DIAMOND_HALF_DESKTOP / (80 * (HERO_MARK_DESKTOP_H / 625));
    const mobileHeroMult = MOBILE_HERO_MULT;
    const diamondBreatheStart = isAperture ? AB_DIAMOND_START : DIAMOND_BREATHE_START;
    const diamondBreatheDur = isAperture ? AB_DIAMOND_DUR : DIAMOND_BREATHE_DUR;
    const lockupShiftStart = isFullMark
      ? FULL_MARK_SHIFT_START
      : isAperture
        ? AB_SHIFT_START
        : D_LOCKUP_SHIFT;
    const lockupShiftDur = isFullMark
      ? FULL_MARK_SHIFT_DUR
      : isAperture
        ? AB_SHIFT_DUR
        : D_LOCKUP_DUR;
    const wordStart = isFullMark
      ? FULL_MARK_WORD_START
      : isAperture
        ? AB_WORD_START
        : D_WORD_START;
    const wordStagger = isAperture ? AB_WORD_STAGGER : T_WORD_STAGGER;
    const wordDur = isAperture ? AB_WORD_DUR : T_WORD_DUR;
    const iDotStart = isFullMark
      ? FULL_MARK_IDOT_START
      : isAperture
        ? AB_IDOT_START
        : D_IDOT_START;
    const iDotDur = isAperture ? AB_IDOT_DUR : T_IDOT_DUR;
    const labelStart = isFullMark
      ? FULL_MARK_LABEL_START
      : isAperture
        ? AB_LABEL_START
        : D_LABEL_START;
    const labelDur = isAperture ? AB_LABEL_DUR : T_LABEL_DUR;
    const settledAt = isFullMark
      ? FULL_MARK_SETTLED
      : isAperture
        ? AB_SETTLED
        : D_SETTLED;
    const petalStart = isFullMark ? T_PETAL_START : D_PETAL_START;
    const petalStagger = isFullMark ? T_PETAL_STAGGER : D_PETAL_STAGGER;
    const petalDur = isFullMark ? T_PETAL_DUR : D_PETAL_DUR;

    // Immediate frame-0 exact mark/diamond placement (0.00px / 0.00% jump from canvas endpoint!)
    if (svgWrap) svgWrap.style.opacity = '1';
    if (diamond) {
      diamond.setAttribute('opacity', '1');
      const d0 = isFullMark
        ? 1
        : isMobile
          ? MOBILE_DIAMOND_START_MULT
          : desktopDiamondStartScale;
      diamond.setAttribute('transform', `scale(${d0.toFixed(4)})`);
    }
    if (markGroup) {
      if (isMobile) {
        const startY = 1144 * 0.5;
        const startScale = LOCKUP_METRICS.stacked.markScale * mobileHeroMult;
        markGroup.setAttribute(
          'transform',
          `translate(${LOCKUP_METRICS.stacked.markCenter[0]} ${startY.toFixed(1)}) scale(${startScale.toFixed(4)})`
        );
      } else {
        const startX = 61 + LOCKUP_METRICS.horizontal.width / 2;
        markGroup.setAttribute(
          'transform',
          `translate(${startX.toFixed(1)} ${LOCKUP_METRICS.horizontal.markCenter[1]}) scale(${desktopHeroMult.toFixed(4)})`
        );
      }
    }
    for (let i = 0; i < 4; i++) {
      const pt = petalRefs.current[i];
      if (!pt) continue;
      pt.style.filter = 'none';
      if (isFullMark) {
        pt.setAttribute('opacity', '1');
        pt.setAttribute('transform', 'translate(0 0) rotate(0) scale(1)');
      } else {
        pt.setAttribute('opacity', '0');
      }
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

      // 1. Official orange diamond: locked at scale(1) in 'full_mark', or breathes logarithmically down
      //    from exact canvas flat diamond size (50px half-extent desktop) into the 216px hero mark!
      if (diamond) {
        diamond.setAttribute('opacity', '1');
        if (isFullMark) {
          diamond.setAttribute('transform', 'scale(1)');
        } else {
          const dStart = isMobile ? MOBILE_DIAMOND_START_MULT : desktopDiamondStartScale;
          const dNorm = clamp01((elapsed - diamondBreatheStart) / diamondBreatheDur);
          const dEase = smootherstep(dNorm);
          const dScale = dStart * Math.pow(1 / dStart, dEase);
          diamond.setAttribute('transform', `scale(${dScale.toFixed(4)})`);
        }
      }

      // 2. Four ink petals
      if (isFullMark) {
        for (let i = 0; i < 4; i++) {
          const pNode = petalRefs.current[i];
          if (!pNode) continue;
          pNode.setAttribute('opacity', '1');
          pNode.setAttribute('transform', 'translate(0 0) rotate(0) scale(1)');
          pNode.style.filter = 'none';
        }
      } else if (isAperture) {
        // Concept C — Aperture Blossom: diagonal paired stagger sliding straight out from behind the diamond
        // NE (0) & SW (2) emerge first, SE (1) & NW (3) trail by +65ms with zero spin and dissolving tile shadow
        for (let i = 0; i < 4; i++) {
          const pNode = petalRefs.current[i];
          if (!pNode) continue;
          const pairStart = i === 0 || i === 2 ? AB_PETAL_PAIR1 : AB_PETAL_PAIR2;
          const localT = elapsed - pairStart;
          if (localT <= 0) {
            pNode.setAttribute('opacity', '0');
            pNode.style.filter = 'none';
            continue;
          }
          const norm = clamp01(localT / AB_PETAL_DUR);
          const ease = calmEaseOut(norm);
          const angle = (i * Math.PI) / 2 - Math.PI / 4;
          const dist = lerp(-185, 0, ease);
          const sc = lerp(0.58, 1.0, ease);
          const tx = Math.cos(angle) * dist;
          const ty = Math.sin(angle) * dist;
          pNode.setAttribute('opacity', smoothstep(norm / 0.16).toFixed(3));
          pNode.setAttribute(
            'transform',
            `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) rotate(0) scale(${sc.toFixed(4)})`
          );
          if (ease >= 0.99) {
            pNode.style.filter = 'none';
          } else {
            const shadowAlpha = (0.10 * (1 - ease)).toFixed(3);
            pNode.style.filter = `drop-shadow(0 4px 10px rgba(44, 18, 12, ${shadowAlpha}))`;
          }
        }
      } else {
        for (let i = 0; i < 4; i++) {
          const pNode = petalRefs.current[i];
          if (!pNode) continue;
          const localT = elapsed - (petalStart + i * petalStagger);
          if (localT <= 0) {
            pNode.setAttribute('opacity', '0');
            continue;
          }
          const norm = clamp01(localT / petalDur);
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
          pNode.style.filter = 'none';
        }
      }

      // 3. Complete mark glides calmly into its official lockup seat with logarithmic scale settle
      if (markGroup) {
        const shiftNorm = clamp01((elapsed - lockupShiftStart) / lockupShiftDur);
        const shiftEase = smootherstep(shiftNorm);
        if (isMobile) {
          const startY = 1144 * 0.5;
          const my = lerp(startY, LOCKUP_METRICS.stacked.markCenter[1], shiftEase);
          const heroScale =
            LOCKUP_METRICS.stacked.markScale *
            mobileHeroMult *
            Math.pow(1 / mobileHeroMult, shiftEase);
          markGroup.setAttribute(
            'transform',
            `translate(${LOCKUP_METRICS.stacked.markCenter[0]} ${my.toFixed(1)}) scale(${heroScale.toFixed(4)})`
          );
        } else {
          const startX = 61 + LOCKUP_METRICS.horizontal.width / 2;
          const mx = lerp(startX, LOCKUP_METRICS.horizontal.markCenter[0], shiftEase);
          const heroScale = desktopHeroMult * Math.pow(1 / desktopHeroMult, shiftEase);
          markGroup.setAttribute(
            'transform',
            `translate(${mx.toFixed(1)} ${LOCKUP_METRICS.horizontal.markCenter[1]}) scale(${heroScale.toFixed(4)})`
          );
        }
      }

      // 4. Lowercase 'atrium' wordmark rises gently letter by letter
      for (let i = 0; i < WORDMARK_ORDER.length; i++) {
        const lNode = letterRefs.current[i];
        if (!lNode) continue;
        const localT = elapsed - (wordStart + i * wordStagger);
        if (localT <= 0) {
          lNode.setAttribute('opacity', '0');
          continue;
        }
        const norm = clamp01(localT / wordDur);
        const ease = calmEaseOut(norm);
        const ty = lerp(28, 0, ease);
        lNode.setAttribute('opacity', smoothstep(norm / 0.60).toFixed(3));
        lNode.setAttribute('transform', `translate(0 ${ty.toFixed(2)})`);
      }

      // 5. Sympathetic orange diamond dot on 'i' settles calmly into place
      const iDot = iDotRef.current;
      if (iDot) {
        const localT = elapsed - iDotStart;
        const { iDotCenter, iDotScale } = LOCKUP_METRICS.horizontal;
        if (localT <= 0) {
          iDot.setAttribute('opacity', '0');
        } else {
          const norm = clamp01(localT / iDotDur);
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
        const localT = elapsed - labelStart;
        if (localT <= 0) {
          labelEl.style.opacity = '0';
          labelEl.style.transform = 'translate3d(-50%, 10px, 0)';
        } else {
          const norm = clamp01(localT / labelDur);
          const ease = calmEaseOut(norm);
          const breathe =
            elapsed > settledAt
              ? 0.90 + 0.10 * Math.cos((elapsed - settledAt) * 1.65)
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
  }, [isOpen, revealed, reducedMotion, isMobile, handoffMode]);

  if (!isOpen) return null;

  const lockupSpec = isMobile ? LOCKUP_METRICS.stacked : LOCKUP_METRICS.horizontal;
  const wordmarkTransform = isMobile
    ? `translate(${LOCKUP_METRICS.stacked.wordTranslate[0]} ${LOCKUP_METRICS.stacked.wordTranslate[1]})`
    : undefined;
  const { iDotCenter, iDotScale } = LOCKUP_METRICS.horizontal;
  const svgH = isMobile ? MOBILE_LOCKUP_H : DESKTOP_LOCKUP_H;
  const opticalTop = isMobile ? '43%' : '46.5%';
  const initFullMark = handoffMode === 'full_mark' && !reducedMotion;
  const initDesktopHeroMult = HERO_MARK_DESKTOP_H / DESKTOP_LOCKUP_H;
  const initMobileStartScale = LOCKUP_METRICS.stacked.markScale * MOBILE_HERO_MULT;
  const initDiamondScale = reducedMotion || initFullMark
    ? 1
    : isMobile
      ? MOBILE_DIAMOND_START_MULT
      : HERO_DIAMOND_HALF_DESKTOP / (80 * (HERO_MARK_DESKTOP_H / 625));
  const initialMarkTransform = isMobile
    ? !reducedMotion
      ? `translate(${LOCKUP_METRICS.stacked.markCenter[0]} ${(1144 * 0.5).toFixed(1)}) scale(${initMobileStartScale.toFixed(4)})`
      : `translate(${LOCKUP_METRICS.stacked.markCenter[0]} ${LOCKUP_METRICS.stacked.markCenter[1]}) scale(${LOCKUP_METRICS.stacked.markScale})`
    : !reducedMotion
      ? `translate(${(61 + LOCKUP_METRICS.horizontal.width / 2).toFixed(1)} ${LOCKUP_METRICS.horizontal.markCenter[1]}) scale(${initDesktopHeroMult.toFixed(4)})`
      : `translate(${LOCKUP_METRICS.horizontal.markCenter[0]} ${LOCKUP_METRICS.horizontal.markCenter[1]})`;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={heading}
      data-testid="atrium-launch-loader"
      dir={isAr ? 'rtl' : 'ltr'}
      className={`fixed inset-0 z-[9985] overflow-hidden select-none pointer-events-none ${
        isMobile && handoffMode !== 'aperture_blossom' ? 'bg-white' : 'bg-transparent'
      }`}
      style={{
        opacity: isMobile && handoffMode !== 'aperture_blossom' ? (revealed ? 1 : 0) : 1,
        transition:
          isMobile && handoffMode !== 'aperture_blossom' && !reducedMotion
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

          <g ref={markGroupRef} transform={initialMarkTransform}>
            {MARK_PETALS.map((d, idx) => (
              <g
                key={idx}
                ref={(el) => {
                  petalRefs.current[idx] = el;
                }}
                data-testid={`atr-loader-petal-${idx}`}
                opacity={revealed && (reducedMotion || initFullMark) ? 1 : 0}
              >
                <path d={d} fill={BRAND_COLORS.ink} />
              </g>
            ))}

            <g
              ref={diamondRef}
              className="atr-loader-diamond"
              transform={`scale(${initDiamondScale.toFixed(4)})`}
              opacity={revealed ? 1 : 0}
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
