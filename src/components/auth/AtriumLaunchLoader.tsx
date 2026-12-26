import React, { useEffect, useState } from 'react';
import type { SupportedLanguage } from '../../types/index';
import {
  BRAND_COLORS,
  LOCKUP_METRICS,
  MARK_DIAMOND,
  MARK_PETALS,
  WORDMARK_LETTERS,
  WORDMARK_ORDER,
} from '../../atrium/components/Logo/atriumBrandData';
import { StairsTransitionCurtain, STAIRS_SWAP_DELAY_MS } from './StairsTransitionCurtain';

export interface AtriumLaunchLoaderProps {
  isOpen: boolean;
  /** Flips true after the ball clears the viewport + calm breathing room, triggering our column transition */
  revealed?: boolean;
  language: SupportedLanguage;
  workspaceName?: string;
  categoryTitle?: string;
  variant?: 'dark' | 'light';
}

const DESKTOP_LOCKUP_H = 82;
const MOBILE_LOCKUP_H = 128;
const LOGO_REVEAL_LEAD_MS = 120; // Reveal logo cleanly right as the white columns seal the screen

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
  variant = 'light',
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const isMobile = useIsMobileViewport();
  const isAr = language === 'ar';
  const heading = getLoadingHeading(language);
  const [showLogoState, setShowLogoState] = useState(false);
  const [isCompactCols, setIsCompactCols] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => setIsCompactCols(window.innerWidth < 768);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  // Wait for the staggered white columns to seal the viewport, then unveil the living Atrium lockup
  useEffect(() => {
    if (!isOpen || !revealed) {
      setShowLogoState(false);
      return;
    }
    if (reducedMotion) {
      setShowLogoState(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setShowLogoState(true);
    }, Math.max(0, STAIRS_SWAP_DELAY_MS - LOGO_REVEAL_LEAD_MS));
    return () => window.clearTimeout(timer);
  }, [isOpen, revealed, reducedMotion]);

  if (!isOpen) return null;

  const isDark = variant === 'dark';
  const surfaceBg = isDark ? BRAND_COLORS.ink : BRAND_COLORS.paper;
  const inkColor = isDark ? BRAND_COLORS.paper : BRAND_COLORS.ink;
  const labelColor = isDark ? 'rgba(255, 255, 255, 0.56)' : 'rgba(20, 17, 15, 0.52)';

  const lockupSpec = isMobile ? LOCKUP_METRICS.stacked : LOCKUP_METRICS.horizontal;
  const svgH = isMobile ? MOBILE_LOCKUP_H : DESKTOP_LOCKUP_H;
  const svgW = (svgH * lockupSpec.width) / lockupSpec.height;
  const wordmarkTransform = isMobile
    ? `translate(${LOCKUP_METRICS.stacked.wordTranslate[0]} ${LOCKUP_METRICS.stacked.wordTranslate[1]})`
    : undefined;
  const markTransform = isMobile
    ? `translate(${LOCKUP_METRICS.stacked.markCenter[0]} ${LOCKUP_METRICS.stacked.markCenter[1]}) scale(${LOCKUP_METRICS.stacked.markScale})`
    : `translate(${LOCKUP_METRICS.horizontal.markCenter[0]} ${LOCKUP_METRICS.horizontal.markCenter[1]})`;
  const { iDotCenter, iDotScale } = LOCKUP_METRICS.horizontal;
  const visible = revealed && (reducedMotion || showLogoState);
  const animateAlive = visible && !reducedMotion;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={heading}
      data-testid="atrium-launch-loader"
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[9985] isolate overflow-hidden select-none pointer-events-none"
    >
      {/* Signature Atrium staggered column wipe sweeping downward after the ball leaves frame */}
      {revealed && !reducedMotion && (
        <StairsTransitionCurtain
          direction="reverse"
          columnCount={isCompactCols ? 5 : 6}
          isAr={isAr}
          phase="enter"
          tone="light"
        />
      )}

      {/* Calm Full-Viewport Living Logo Loading State (zero spinners, zero progress bars) */}
      <div
        className="absolute inset-0 z-[9999] flex flex-col items-center justify-center px-6"
        style={{
          backgroundColor: visible ? surfaceBg : 'transparent',
          transition: reducedMotion ? 'none' : 'background-color 280ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div
          className="flex flex-col items-center justify-center"
          style={{
            opacity: visible ? 1 : 0,
            transform: visible
              ? 'translate3d(0, 0, 0) scale(1)'
              : 'translate3d(0, 10px, 0) scale(0.985)',
            transition: reducedMotion
              ? 'none'
              : 'opacity 520ms cubic-bezier(0.22, 1, 0.36, 1), transform 580ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <svg
            viewBox={lockupSpec.viewBox}
            height={svgH}
            width={svgW}
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="block overflow-visible"
            aria-hidden="true"
          >
            <g transform={wordmarkTransform}>
              {/* Calm left-to-right tonal light wave across 'atrium' letters */}
              {WORDMARK_ORDER.map((ch, idx) => (
                <path
                  key={ch}
                  d={WORDMARK_LETTERS[ch]}
                  fill={inkColor}
                  style={{
                    animation: animateAlive
                      ? `atrium-letter-wave 2.1s cubic-bezier(0.45, 0, 0.55, 1) ${0.42 + idx * 0.085}s infinite`
                      : 'none',
                  }}
                />
              ))}

              {/* Sympathetic quiet heartbeat on the orange 'i'-dot */}
              <g transform={`translate(${iDotCenter[0]} ${iDotCenter[1]}) scale(${iDotScale})`}>
                <g
                  style={{
                    transformOrigin: '0px 0px',
                    animation: animateAlive
                      ? 'atrium-keystone-breath 1.85s cubic-bezier(0.45, 0, 0.55, 1) 0.15s infinite'
                      : 'none',
                  }}
                >
                  <path d={MARK_DIAMOND} fill={BRAND_COLORS.orange} />
                </g>
              </g>
            </g>

            <g transform={markTransform}>
              {/* Precision clockwise tonal cadence across all 4 petals (stays physically locked in place) */}
              {MARK_PETALS.map((d, idx) => (
                <g
                  key={idx}
                  data-testid={`atr-loader-petal-${idx}`}
                  style={{
                    animation: animateAlive
                      ? `atrium-petal-pulse 1.85s cubic-bezier(0.45, 0, 0.55, 1) ${0.15 + idx * 0.22}s infinite`
                      : 'none',
                  }}
                >
                  <path d={d} fill={inkColor} />
                </g>
              ))}

              {/* Sympathetic quiet heartbeat on the center orange keystone */}
              <g
                className="atr-loader-diamond"
                style={{
                  transformOrigin: '0px 0px',
                  animation: animateAlive
                    ? 'atrium-keystone-breath 1.85s cubic-bezier(0.45, 0, 0.55, 1) 0.15s infinite'
                    : 'none',
                }}
              >
                <path d={MARK_DIAMOND} fill={BRAND_COLORS.orange} />
              </g>
            </g>
          </svg>

          <p
            style={{
              marginTop: 26,
              color: labelColor,
              letterSpacing: isAr ? '0' : '-0.01em',
              opacity: visible ? 1 : 0,
              transform: visible ? 'translate3d(0, 0, 0)' : 'translate3d(0, 5px, 0)',
              transition: reducedMotion
                ? 'none'
                : 'opacity 460ms cubic-bezier(0.22, 1, 0.36, 1) 180ms, transform 500ms cubic-bezier(0.22, 1, 0.36, 1) 180ms',
            }}
            className={`text-[13.5px] leading-[20px] font-medium text-center whitespace-nowrap ${
              isAr ? 'font-[var(--font-ar)]' : ''
            }`}
          >
            {heading}
          </p>
        </div>
      </div>
    </div>
  );
};

AtriumLaunchLoader.displayName = 'AtriumLaunchLoader';
