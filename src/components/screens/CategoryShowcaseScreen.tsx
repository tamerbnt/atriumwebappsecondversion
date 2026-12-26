import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { BusinessCategory, SupportedLanguage } from '../../types/index';
import { CATEGORY_SECTOR_CONTEXT } from '../screens/settings/moduleCatalogContext';
import {
  CORE_MODULE_DEFS_BY_CATEGORY,
  getConfigurableModulesForCategory,
} from '../../utils/categoryCapabilities';
import { FULL_16_VERTICAL_CATALOG } from '../../utils/businessMapping';
import { isTradeComingSoon } from '../../utils/tradePresets';
import { CATEGORY_SHOWCASE_META } from '../auth/categoryShowcaseAssets';

const ALL_CATEGORIES = Object.keys(CATEGORY_SHOWCASE_META) as BusinessCategory[];

export interface CategoryShowcaseScreenProps {
  isOpen: boolean;
  onClose: () => void;
  onExited?: () => void;
  category: BusinessCategory | null;
  categoriesOrder?: ReadonlyArray<BusinessCategory>;
  isSelectedCategory?: boolean;
  isRecommendedCategory?: boolean;
  onChangeCategory?: (category: BusinessCategory) => void;
  onSelectAndContinue: (category: BusinessCategory) => void;
  language: SupportedLanguage;
}

const SHEET_EASE_IN = [0.16, 1, 0.3, 1] as const;
const SHEET_EASE_OUT = [0.32, 0.72, 0, 1] as const;

/** Mirror the .onb-pure-white-shell tokens inside the body portal without imposing flex-row. */
const ONB_PORTAL_TOKENS = {
  '--onb-canvas': '#FAF9F7',
  '--onb-surface': '#FFFFFF',
  '--onb-hairline': 'rgba(20, 17, 15, 0.08)',
  '--onb-border': 'rgba(20, 17, 15, 0.10)',
  '--onb-hover': 'rgba(20, 17, 15, 0.025)',
  '--onb-pressed': 'rgba(20, 17, 15, 0.055)',
  '--onb-selected': 'rgba(20, 17, 15, 0.035)',
  '--onb-ink': '#14110F',
  '--onb-ink-muted': '#6E6A65',
  '--onb-ink-subtle': 'rgba(20, 17, 15, 0.22)',
  '--pri': '#14110F',
  '--pri-h': '#2A2623',
  '--on-pri': '#FFFFFF',
} as React.CSSProperties;

export const CategoryShowcaseScreen: React.FC<CategoryShowcaseScreenProps> = ({
  isOpen,
  onClose,
  onExited,
  category,
  categoriesOrder,
  isSelectedCategory = false,
  isRecommendedCategory = false,
  onChangeCategory,
  onSelectAndContinue,
  language,
}) => {
  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const prefersReducedMotion = useReducedMotion();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const retainedCategoryRef = useRef<BusinessCategory | null>(category);

  if (isOpen && category) {
    retainedCategoryRef.current = category;
  }
  const activeCategory = isOpen ? category : retainedCategoryRef.current;

  const order = useMemo(
    () => (categoriesOrder && categoriesOrder.length > 0 ? categoriesOrder : ALL_CATEGORIES),
    [categoriesOrder]
  );

  const currentIdx = activeCategory ? order.indexOf(activeCategory) : -1;
  const prevCategory =
    order.length > 1 && currentIdx >= 0
      ? order[(currentIdx - 1 + order.length) % order.length]
      : null;
  const nextCategory =
    order.length > 1 && currentIdx >= 0
      ? order[(currentIdx + 1) % order.length]
      : null;

  // Lock background scroll while full-screen detail view is open
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Reset scroll cleanly when opening or switching categories
  useEffect(() => {
    if (isOpen && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [isOpen, activeCategory]);

  const handleBrowse = useCallback(
    (target: BusinessCategory | null) => {
      if (!target || !onChangeCategory) return;
      onChangeCategory(target);
    },
    [onChangeCategory]
  );

  // Keyboard shortcuts: Esc closes, Left/Right arrows step across categories
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (!onChangeCategory) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleBrowse(isAr ? prevCategory : nextCategory);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleBrowse(isAr ? nextCategory : prevCategory);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, isAr, prevCategory, nextCategory, onClose, onChangeCategory, handleBrowse]);

  const details = useMemo(() => {
    if (!activeCategory) return null;
    const sectorContext = CATEGORY_SECTOR_CONTEXT[activeCategory];
    const showcaseMeta = CATEGORY_SHOWCASE_META[activeCategory];
    const coreModules = CORE_MODULE_DEFS_BY_CATEGORY[activeCategory] || [];
    const configurable = getConfigurableModulesForCategory(activeCategory);
    const addonModules = [
      ...configurable.verticalPacks,
      ...configurable.crossApp,
      ...configurable.channels,
    ];
    const supportedTrades = FULL_16_VERTICAL_CATALOG.filter(
      (t) => t.category === activeCategory
    );

    return {
      sectorContext,
      showcaseMeta,
      coreModules,
      addonModules,
      supportedTrades,
    };
  }, [activeCategory]);

  const title = details
    ? details.sectorContext.title[language] || details.sectorContext.title.en
    : '';
  const promiseLine = details
    ? details.showcaseMeta.promise[language] || details.showcaseMeta.promise.en
    : '';

  const counterLabel =
    currentIdx >= 0 && order.length > 1
      ? `${String(currentIdx + 1).padStart(2, '0')} / ${String(order.length).padStart(2, '0')}`
      : null;

  const backLabel = isAr ? 'رجوع' : isFr ? 'Retour' : 'Back';
  const closeLabel = isAr ? 'إغلاق' : isFr ? 'Fermer' : 'Close';
  const suggestedLabel = isAr ? 'مقترح' : isFr ? 'Suggéré' : 'Suggested';
  const includedHeading = isAr
    ? 'المتضمن'
    : isFr
    ? 'Inclus'
    : 'What’s included';
  const optionalHeading = isAr
    ? 'إضافات مرنة'
    : isFr
    ? 'Options'
    : 'Optional';
  const builtForHeading = isAr
    ? 'مُصمّم لـ'
    : isFr
    ? 'Pensé pour'
    : 'Built for';
  const soonLabel = isAr ? 'قريباً' : isFr ? 'Bientôt' : 'Soon';
  const ctaLabel = isSelectedCategory
    ? isAr
      ? 'اعتماد والمتابعة'
      : isFr
      ? 'Confirmer et continuer'
      : 'Confirm & Continue'
    : isAr
    ? 'اختيار والمتابعة'
    : isFr
    ? 'Choisir et continuer'
    : 'Choose & Continue';

  const backdropVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        duration: prefersReducedMotion ? 0.14 : 0.28,
        ease: SHEET_EASE_IN,
      },
    },
    exit: {
      opacity: 0,
      transition: {
        duration: prefersReducedMotion ? 0.12 : 0.22,
        ease: SHEET_EASE_OUT,
      },
    },
  };

  const sheetVariants = prefersReducedMotion
    ? {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { duration: 0.14 } },
        exit: { opacity: 0, transition: { duration: 0.12 } },
      }
    : {
        hidden: {
          opacity: 0,
          y: '3.5%',
          scale: 0.985,
        },
        visible: {
          opacity: 1,
          y: '0%',
          scale: 1,
          transition: {
            duration: 0.36,
            ease: SHEET_EASE_IN,
          },
        },
        exit: {
          opacity: 0,
          y: '2.5%',
          scale: 0.988,
          transition: {
            duration: 0.24,
            ease: SHEET_EASE_OUT,
          },
        },
      };

  const displayTitleStyle: React.CSSProperties = isAr
    ? {
        fontFamily: "'Cairo', var(--font-display)",
        fontWeight: 700,
        fontSize: 'clamp(26px, 2.8vw, 34px)',
        lineHeight: 1.24,
        letterSpacing: 0,
        textTransform: 'none',
        textWrap: 'balance',
      }
    : {
        fontFamily: 'var(--font-display)',
        fontWeight: 700,
        fontSize: 'clamp(28px, 3.2vw, 40px)',
        lineHeight: 1.04,
        letterSpacing: '-0.01em',
        textTransform: 'uppercase',
        textWrap: 'balance',
      };

  const showcaseNode = (
    <AnimatePresence onExitComplete={onExited}>
      {isOpen && activeCategory && details && (
        <motion.div
          key="category-showcase-root"
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed inset-0 z-[9960] overflow-hidden"
        >
          {/* Quiet warm scrim behind full-screen detail sheet */}
          <motion.div
            aria-hidden="true"
            variants={backdropVariants}
            className="absolute inset-0 bg-[#14110F]/20 backdrop-blur-[8px] pointer-events-none"
          />

          {/* Full-Screen Monochrome Onboarding Detail Sheet */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            data-testid="category-showcase-screen"
            data-category={activeCategory}
            data-pal="default"
            data-theme="light"
            data-mode="light"
            dir={isAr ? 'rtl' : 'ltr'}
            style={ONB_PORTAL_TOKENS}
            variants={sheetVariants}
            className="relative flex flex-col w-full h-full overflow-hidden bg-[var(--onb-canvas)] text-[var(--onb-ink)] will-change-transform"
          >
            {/* 1. Minimal Top Bar */}
            <header className="shrink-0 w-full bg-[var(--onb-canvas)]/92 backdrop-blur-md">
              <div className="w-full max-w-[760px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
                <button
                  type="button"
                  data-no-liquid="true"
                  data-testid="category-showcase-back-btn"
                  onClick={onClose}
                  className="onb-btn-ghost -ms-3"
                >
                  <ChevronLeft
                    size={16}
                    strokeWidth={1.9}
                    aria-hidden="true"
                    className={isAr ? 'rotate-180' : ''}
                  />
                  <span>{backLabel}</span>
                </button>

                {counterLabel && (
                  <span
                    aria-live="polite"
                    className="text-[13px] font-medium tabular-nums text-[var(--onb-ink-muted)] tracking-[0.02em]"
                  >
                    {counterLabel}
                  </span>
                )}

                <button
                  type="button"
                  data-no-liquid="true"
                  aria-label={closeLabel}
                  title={`${closeLabel} (Esc)`}
                  onClick={onClose}
                  className="w-10 h-10 -me-2 rounded-[10px] grid place-items-center text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] hover:bg-[var(--onb-hover)] active:bg-[var(--onb-pressed)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--onb-ink)] focus-visible:outline-offset-2"
                >
                  <X size={18} strokeWidth={1.8} aria-hidden="true" />
                </button>
              </div>
            </header>

            {/* 2. Scrollable Monochrome Content */}
            <div
              ref={scrollContainerRef}
              className="flex-1 w-full overflow-y-auto overflow-x-hidden"
            >
              <main className="w-full max-w-[760px] mx-auto px-5 sm:px-8 py-10 sm:py-14">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeCategory}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{
                      duration: prefersReducedMotion ? 0.12 : 0.24,
                      ease: SHEET_EASE_IN,
                    }}
                    className="flex flex-col gap-12 sm:gap-16"
                  >
                    {/* Editorial Typographic Header (No Image, Matches Onboarding Title Scale) */}
                    <div className="flex flex-col items-start text-start gap-3">
                      {isRecommendedCategory && (
                        <span className="text-[13px] leading-[18px] font-medium text-[var(--onb-ink-muted)]">
                          {suggestedLabel}
                        </span>
                      )}
                      <h1
                        style={displayTitleStyle}
                        className="text-[var(--onb-ink)]"
                      >
                        {title}
                      </h1>
                      <p className="text-[15px] sm:text-[16px] leading-[1.6] font-normal text-[var(--onb-ink-muted)] max-w-[54ch]">
                        {promiseLine}
                      </p>
                    </div>

                    {/* Section A: What's Included */}
                    {details.coreModules.length > 0 && (
                      <section
                        aria-labelledby="showcase-included-heading"
                        className="flex flex-col gap-5 sm:gap-6"
                      >
                        <div className="flex items-baseline gap-2">
                          <h2
                            id="showcase-included-heading"
                            className="text-[14px] leading-[20px] font-semibold tracking-[-0.01em] text-[var(--onb-ink)]"
                          >
                            {includedHeading}
                          </h2>
                          <span className="text-[13px] leading-[18px] tabular-nums text-[var(--onb-ink-muted)]">
                            {details.coreModules.length}
                          </span>
                        </div>

                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 sm:gap-x-12 gap-y-4 sm:gap-y-5">
                          {details.coreModules.map((coreMod) => (
                            <li
                              key={coreMod.id}
                              className="flex items-start gap-3"
                            >
                              <span
                                aria-hidden="true"
                                className="mt-[3px] shrink-0 text-[var(--onb-ink)]"
                              >
                                <Check size={16} strokeWidth={2.2} />
                              </span>
                              <span
                                className={`text-[15px] sm:text-[16px] leading-[1.45] font-medium text-[var(--onb-ink)] ${
                                  isAr ? 'tracking-normal' : 'tracking-[-0.01em]'
                                }`}
                              >
                                {coreMod.label[language] || coreMod.label.en}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {/* Section B: Optional Modules */}
                    {details.addonModules.length > 0 && (
                      <section
                        aria-labelledby="showcase-optional-heading"
                        className="flex flex-col gap-5 sm:gap-6"
                      >
                        <div className="flex items-baseline gap-2">
                          <h2
                            id="showcase-optional-heading"
                            className="text-[14px] leading-[20px] font-semibold tracking-[-0.01em] text-[var(--onb-ink)]"
                          >
                            {optionalHeading}
                          </h2>
                          <span className="text-[13px] leading-[18px] tabular-nums text-[var(--onb-ink-muted)]">
                            {Math.min(details.addonModules.length, 6)}
                          </span>
                        </div>

                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 sm:gap-x-12 gap-y-6">
                          {details.addonModules.slice(0, 6).map((mod) => (
                            <li
                              key={mod.id}
                              className="flex flex-col gap-1"
                            >
                              <span
                                className={`text-[15px] leading-[21px] font-medium text-[var(--onb-ink)] ${
                                  isAr ? 'tracking-normal' : 'tracking-[-0.01em]'
                                }`}
                              >
                                {mod.label[language] || mod.label.en}
                              </span>
                              <span className="text-[14px] leading-[1.5] font-normal text-[var(--onb-ink-muted)]">
                                {mod.description[language] || mod.description.en}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {/* Section C: Built For */}
                    {details.supportedTrades.length > 0 && (
                      <section
                        aria-labelledby="showcase-trades-heading"
                        className="flex flex-col gap-5 sm:gap-6"
                      >
                        <div className="flex items-baseline gap-2">
                          <h2
                            id="showcase-trades-heading"
                            className="text-[14px] leading-[20px] font-semibold tracking-[-0.01em] text-[var(--onb-ink)]"
                          >
                            {builtForHeading}
                          </h2>
                          <span className="text-[13px] leading-[18px] tabular-nums text-[var(--onb-ink-muted)]">
                            {details.supportedTrades.length}
                          </span>
                        </div>

                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 sm:gap-x-12 gap-y-3.5">
                          {details.supportedTrades.map((trade) => {
                            const comingSoon = isTradeComingSoon(trade.id);
                            return (
                              <li
                                key={trade.id}
                                className="flex items-baseline justify-between gap-3"
                              >
                                <span
                                  className={`text-[15px] leading-[22px] ${
                                    isAr ? 'tracking-normal' : 'tracking-[-0.01em]'
                                  } ${
                                    comingSoon
                                      ? 'font-normal text-[var(--onb-ink-muted)]'
                                      : 'font-normal text-[var(--onb-ink)]'
                                  }`}
                                >
                                  {trade.name[language] || trade.name.en}
                                </span>
                                {comingSoon && (
                                  <span className="inline-flex items-center gap-1.5 shrink-0 text-[13px] leading-[18px] text-[var(--onb-ink-muted)]">
                                    <Clock
                                      size={13}
                                      strokeWidth={1.8}
                                      aria-hidden="true"
                                    />
                                    <span>{soonLabel}</span>
                                  </span>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    )}
                  </motion.div>
                </AnimatePresence>
              </main>
            </div>

            {/* 3. Sticky Bottom Action Bar */}
            <footer className="shrink-0 w-full bg-[var(--onb-canvas)]/92 backdrop-blur-md">
              <div className="w-full max-w-[760px] mx-auto px-5 sm:px-8 py-3.5 sm:py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  {onChangeCategory && prevCategory && nextCategory && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-no-liquid="true"
                        aria-label={
                          isAr
                            ? 'القطاع السابق'
                            : isFr
                            ? 'Secteur précédent'
                            : 'Previous category'
                        }
                        onClick={() => handleBrowse(prevCategory)}
                        className="onb-btn-secondary !w-10 !px-0"
                      >
                        <ChevronLeft
                          size={16}
                          strokeWidth={1.9}
                          aria-hidden="true"
                          className={isAr ? 'rotate-180' : ''}
                        />
                      </button>
                      <button
                        type="button"
                        data-no-liquid="true"
                        aria-label={
                          isAr
                            ? 'القطاع التالي'
                            : isFr
                            ? 'Secteur suivant'
                            : 'Next category'
                        }
                        onClick={() => handleBrowse(nextCategory)}
                        className="onb-btn-secondary !w-10 !px-0"
                      >
                        <ChevronRight
                          size={16}
                          strokeWidth={1.9}
                          aria-hidden="true"
                          className={isAr ? 'rotate-180' : ''}
                        />
                      </button>
                    </div>
                  )}

                  <span className="text-[14px] font-medium text-[var(--onb-ink-muted)] truncate hidden sm:inline">
                    {title}
                  </span>
                </div>

                <button
                  type="button"
                  data-no-liquid="true"
                  data-testid="category-modal-select-btn"
                  onClick={() => onSelectAndContinue(activeCategory)}
                  className="onb-btn-primary shrink-0"
                >
                  <span>{ctaLabel}</span>
                  <ArrowRight
                    size={16}
                    strokeWidth={2}
                    aria-hidden="true"
                    className={isAr ? 'rotate-180' : ''}
                  />
                </button>
              </div>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(showcaseNode, document.body) : showcaseNode;
};
