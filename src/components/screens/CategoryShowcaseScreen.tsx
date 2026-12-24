import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
import { CATEGORY_EMBLEM_SPECS } from '../../guide/emblems/v7NativeEmblems';
import { CATEGORY_SECTOR_CONTEXT } from '../screens/settings/moduleCatalogContext';
import {
  CORE_MODULE_DEFS_BY_CATEGORY,
  getConfigurableModulesForCategory,
} from '../../utils/categoryCapabilities';
import { FULL_16_VERTICAL_CATALOG } from '../../utils/businessMapping';
import { isTradeComingSoon } from '../../utils/tradePresets';
import { AtriumButton } from '../ui/AtriumButton';
import {
  CATEGORY_SHOWCASE_META,
  getCategoryShowcaseLqip,
  isCategoryPhotoDecoded,
  preloadCategoryShowcasePhoto,
} from '../auth/categoryShowcaseAssets';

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

const SURFACE = '#FFFFFF';
const SHEET_EASE_IN = [0.16, 1, 0.3, 1] as const;
const SHEET_EASE_OUT = [0.32, 0.72, 0, 1] as const;

export const CategoryShowcaseScreen: React.FC<CategoryShowcaseScreenProps> = ({
  isOpen,
  onClose,
  onExited,
  category,
  categoriesOrder,
  isSelectedCategory = false,
  onChangeCategory,
  onSelectAndContinue,
  language,
}) => {
  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const prefersReducedMotion = useReducedMotion();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const heroImgRef = useRef<HTMLImageElement | null>(null);
  const [loadedSrcs, setLoadedSrcs] = useState<Record<string, boolean>>({});
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});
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

  // Lock background scroll while full-screen showcase is open
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Preload adjacent photos so Prev/Next transitions feel instantaneous
  useEffect(() => {
    if (!isOpen) return;
    if (prevCategory) preloadCategoryShowcasePhoto(prevCategory);
    if (nextCategory) preloadCategoryShowcasePhoto(nextCategory);
  }, [isOpen, prevCategory, nextCategory]);

  // Reset scroll cleanly when switching categories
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
    const emblemSpec = CATEGORY_EMBLEM_SPECS[activeCategory];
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
      emblemSpec,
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
  const photoUrl = details?.showcaseMeta.imageUrl;
  const lqipUrl = activeCategory ? getCategoryShowcaseLqip(activeCategory) : undefined;
  const hasPhoto = Boolean(photoUrl && !failedSrcs[photoUrl]);
  const isDecodedCached = Boolean(activeCategory && isCategoryPhotoDecoded(activeCategory));
  const isPhotoLoaded = Boolean(photoUrl && (loadedSrcs[photoUrl] || isDecodedCached));

  // Synchronously detect already-cached/complete hero images on mount or category switch (zero flash)
  useLayoutEffect(() => {
    if (!isOpen || !photoUrl) return;
    const el = heroImgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoadedSrcs((prev) => (prev[photoUrl] ? prev : { ...prev, [photoUrl]: true }));
    }
  }, [isOpen, photoUrl, activeCategory]);

  const backLabel = isAr ? 'رجوع' : isFr ? 'Retour' : 'Back';
  const closeLabel = isAr ? 'إغلاق' : isFr ? 'Fermer' : 'Close';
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
        duration: prefersReducedMotion ? 0.14 : 0.36,
        ease: SHEET_EASE_IN,
      },
    },
    exit: {
      opacity: 0,
      transition: {
        duration: prefersReducedMotion ? 0.12 : 0.28,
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
          y: '5.5%',
          scale: 0.968,
          borderRadius: '28px',
        },
        visible: {
          opacity: 1,
          y: '0%',
          scale: 1,
          borderRadius: '0px',
          transition: {
            duration: 0.48,
            ease: SHEET_EASE_IN,
          },
        },
        exit: {
          opacity: 0,
          y: '4%',
          scale: 0.974,
          borderRadius: '24px',
          transition: {
            duration: 0.3,
            ease: SHEET_EASE_OUT,
          },
        },
      };

  const chromeVariants = prefersReducedMotion
    ? {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { duration: 0.12 } },
        exit: { opacity: 0, transition: { duration: 0.1 } },
      }
    : {
        hidden: { opacity: 0, y: -6, scale: 0.92 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: { duration: 0.36, delay: 0.14, ease: SHEET_EASE_IN },
        },
        exit: {
          opacity: 0,
          y: -4,
          scale: 0.94,
          transition: { duration: 0.14, ease: SHEET_EASE_OUT },
        },
      };

  const bodyVariants = prefersReducedMotion
    ? {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { duration: 0.14 } },
        exit: { opacity: 0, transition: { duration: 0.1 } },
      }
    : {
        hidden: { opacity: 0, y: 24 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.5, delay: 0.18, ease: SHEET_EASE_IN },
        },
        exit: {
          opacity: 0,
          y: 12,
          transition: { duration: 0.16, ease: SHEET_EASE_OUT },
        },
      };

  const footerVariants = prefersReducedMotion
    ? {
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { duration: 0.14 } },
        exit: { opacity: 0, transition: { duration: 0.1 } },
      }
    : {
        hidden: { opacity: 0, y: 18 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.42, delay: 0.14, ease: SHEET_EASE_IN },
        },
        exit: {
          opacity: 0,
          y: 14,
          transition: { duration: 0.18, ease: SHEET_EASE_OUT },
        },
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
          {/* Dimmed + blurred backdrop scrim so onboarding gently recedes on enter and returns on exit */}
          <motion.div
            aria-hidden="true"
            variants={backdropVariants}
            className="absolute inset-0 bg-[#0F0D0B]/22 backdrop-blur-[10px] pointer-events-none"
          />

          {/* Full-Screen White Showcase Sheet */}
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
            variants={sheetVariants}
            className="relative w-full h-full overflow-hidden bg-white text-[#0F0D0B] origin-bottom shadow-[0_-18px_64px_rgba(15,13,11,0.18)] will-change-transform"
          >
            {/* Floating Minimal Chrome (pinned to sheet frame so it never scrolls away) */}
            <motion.div
              variants={chromeVariants}
              className="absolute top-4 start-4 sm:top-6 sm:start-6 z-40"
            >
              <button
                type="button"
                data-no-liquid="true"
                data-testid="category-showcase-back-btn"
                onClick={onClose}
                className="h-10 px-4 rounded-full inline-flex items-center gap-1.5 text-[14px] font-medium text-[#14110F] hover:text-[#0F0D0B] bg-white/86 hover:bg-white border border-black/10 backdrop-blur-xl shadow-[0_6px_22px_rgba(15,13,11,0.12)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#14110F] focus-visible:outline-offset-2"
              >
                <ChevronLeft
                  size={16}
                  strokeWidth={2}
                  aria-hidden="true"
                  className={isAr ? 'rotate-180' : ''}
                />
                <span>{backLabel}</span>
              </button>
            </motion.div>

            <motion.div
              variants={chromeVariants}
              className="absolute top-4 end-4 sm:top-6 sm:end-6 z-40"
            >
              <button
                type="button"
                data-no-liquid="true"
                aria-label={closeLabel}
                title={`${closeLabel} (Esc)`}
                onClick={onClose}
                className="w-10 h-10 rounded-full grid place-items-center text-[#14110F] hover:text-[#0F0D0B] bg-white/86 hover:bg-white border border-black/10 backdrop-blur-xl shadow-[0_6px_22px_rgba(15,13,11,0.12)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#14110F] focus-visible:outline-offset-2"
              >
                <X size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </motion.div>

            {/* Scrollable Inner Canvas */}
            <div
              ref={scrollContainerRef}
              className="w-full h-full overflow-y-auto overflow-x-hidden bg-white"
            >
              {/* 1. Full-Bleed Apple-Style Photographic Hero */}
              <header className="relative w-full h-[64svh] min-h-[420px] max-h-[680px] overflow-hidden bg-[#FAF9F7]">
                <motion.div
                  initial={prefersReducedMotion ? false : { scale: 1.055 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.72, ease: SHEET_EASE_IN }}
                  className="absolute inset-0 w-full h-full"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={activeCategory}
                      initial={{ opacity: 0, scale: prefersReducedMotion ? 1 : 1.02 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: prefersReducedMotion ? 0.14 : 0.36, ease: SHEET_EASE_IN }}
                      className="absolute inset-0 w-full h-full"
                    >
                      {/* Instant blurred WebP LQIP placeholder (never flashes legacy SVG artwork) */}
                      {(!hasPhoto || !isPhotoLoaded) && (
                        lqipUrl && hasPhoto ? (
                          <img
                            src={lqipUrl}
                            alt=""
                            aria-hidden="true"
                            style={{
                              objectPosition: details.showcaseMeta.objectPosition || '50% 25%',
                            }}
                            className="absolute inset-0 w-full h-full object-cover scale-110 blur-xl pointer-events-none"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full pointer-events-none"
                            style={{
                              background: `radial-gradient(ellipse 80% 70% at 50% 35%, ${details.emblemSpec.accentHex}24 0%, ${SURFACE} 74%)`,
                            }}
                          />
                        )
                      )}

                      {hasPhoto && photoUrl && (
                        <img
                          ref={heroImgRef}
                          src={photoUrl}
                          alt={title}
                          referrerPolicy="no-referrer"
                          decoding="sync"
                          fetchPriority="high"
                          onLoad={() =>
                            setLoadedSrcs((prev) =>
                              prev[photoUrl] ? prev : { ...prev, [photoUrl]: true }
                            )
                          }
                          onError={() =>
                            setFailedSrcs((prev) =>
                              prev[photoUrl] ? prev : { ...prev, [photoUrl]: true }
                            )
                          }
                          style={{
                            objectPosition: details.showcaseMeta.objectPosition || '50% 25%',
                          }}
                          className={`absolute inset-0 w-full h-full object-cover ${
                            isPhotoLoaded ? 'opacity-100' : 'opacity-0 transition-opacity duration-200'
                          }`}
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </motion.div>

                {/* Subtle light top wash so floating buttons stay crisp on any photo */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-28"
                  style={{
                    background:
                      'linear-gradient(to bottom, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 100%)',
                  }}
                />

                {/* Bottom seamless dissolve directly into #FFFFFF for high-contrast dark typography */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[66%]"
                  style={{
                    background: `linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,0.26) 28%, rgba(255,255,255,0.72) 58%, rgba(255,255,255,0.95) 82%, ${SURFACE} 100%)`,
                  }}
                />

                {/* Only Two Text Elements: Large Title + One Clear Promise */}
                <div className="absolute inset-x-0 bottom-0 z-10 px-6 sm:px-10 pb-10 sm:pb-12 flex flex-col items-center text-center">
                  <motion.div
                    key={`hero-copy-${activeCategory}`}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: prefersReducedMotion ? 0.14 : 0.44,
                      delay: prefersReducedMotion ? 0 : 0.12,
                      ease: SHEET_EASE_IN,
                    }}
                    className="flex flex-col items-center gap-3 max-w-3xl"
                  >
                    <h1 className="text-[clamp(2.1rem,4.8vw,3.85rem)] font-semibold tracking-[-0.035em] leading-[1.04] text-[#0F0D0B]">
                      {title}
                    </h1>
                    <p className="text-[clamp(1rem,1.6vw,1.25rem)] font-normal leading-[1.45] text-[#3E3530] max-w-[44ch]">
                      {promiseLine}
                    </p>
                  </motion.div>
                </div>
              </header>

              {/* 2. Calm, Airy Body Sections (Zero Eyebrows, Zero Nested Box Clutter) */}
              <motion.main
                variants={bodyVariants}
                className="w-full max-w-5xl mx-auto px-6 sm:px-10 pt-14 sm:pt-20 pb-20 sm:pb-24 flex flex-col gap-16 sm:gap-24"
              >
                {/* Section A: What's Included */}
                <section
                  aria-labelledby="showcase-included-heading"
                  className="flex flex-col gap-8 sm:gap-10"
                >
                  <h2
                    id="showcase-included-heading"
                    className="text-[clamp(1.35rem,2.2vw,1.75rem)] font-semibold tracking-[-0.025em] text-[#0F0D0B]"
                  >
                    {includedHeading}
                  </h2>

                  <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-6">
                    {details.coreModules.map((coreMod) => (
                      <li
                        key={coreMod.id}
                        className="flex items-start gap-3"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-1 shrink-0 text-[#14110F]"
                        >
                          <Check size={17} strokeWidth={2.5} />
                        </span>
                        <span className="text-[16px] font-medium leading-[1.4] text-[#1A1512]">
                          {coreMod.label[language] || coreMod.label.en}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {details.addonModules.length > 0 && (
                    <div className="pt-10 border-t border-black/[0.08] flex flex-col gap-7">
                      <h3 className="text-[15px] font-medium text-[#5E5049]">
                        {optionalHeading}
                      </h3>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-5">
                        {details.addonModules.slice(0, 6).map((mod) => (
                          <li key={mod.id} className="flex flex-col gap-1">
                            <span className="text-[15px] font-medium text-[#1F1A17] leading-snug">
                              {mod.label[language] || mod.label.en}
                            </span>
                            <span className="text-[13px] text-[#685A52] leading-relaxed line-clamp-1">
                              {mod.description[language] || mod.description.en}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>

                {/* Section B: Built For */}
                <section
                  aria-labelledby="showcase-trades-heading"
                  className="pt-12 sm:pt-16 border-t border-black/[0.08] flex flex-col gap-8 sm:gap-10"
                >
                  <h2
                    id="showcase-trades-heading"
                    className="text-[clamp(1.35rem,2.2vw,1.75rem)] font-semibold tracking-[-0.025em] text-[#0F0D0B]"
                  >
                    {builtForHeading}
                  </h2>

                  <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-8 gap-y-4">
                    {details.supportedTrades.map((trade) => {
                      const comingSoon = isTradeComingSoon(trade.id);
                      return (
                        <li
                          key={trade.id}
                          className={`flex items-center gap-2 min-w-0 text-[15px] leading-snug ${
                            comingSoon ? 'text-[#8A7D75]' : 'text-[#241E1A]'
                          }`}
                        >
                          <span className="truncate">
                            {trade.name[language] || trade.name.en}
                          </span>
                          {comingSoon && (
                            <Clock
                              size={13}
                              strokeWidth={2}
                              aria-hidden="true"
                              className="shrink-0 opacity-75"
                            />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              </motion.main>

              {/* 3. Quiet Sticky Bottom Action Bar */}
              <motion.div
                variants={footerVariants}
                className="sticky bottom-0 z-30 w-full bg-white/88 backdrop-blur-xl border-t border-black/[0.08] shadow-[0_-1px_0_rgba(15,13,11,0.03)]"
              >
                <div className="w-full max-w-5xl mx-auto px-6 sm:px-10 py-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {onChangeCategory && prevCategory && nextCategory && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          data-no-liquid="true"
                          aria-label={isAr ? 'القطاع السابق' : isFr ? 'Secteur précédent' : 'Previous category'}
                          onClick={() => handleBrowse(prevCategory)}
                          className="w-9 h-9 rounded-full grid place-items-center text-[#3E3530] hover:text-[#0F0D0B] hover:bg-black/[0.06] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#14110F]"
                        >
                          <ChevronLeft
                            size={17}
                            strokeWidth={2}
                            aria-hidden="true"
                            className={isAr ? 'rotate-180' : ''}
                          />
                        </button>
                        <button
                          type="button"
                          data-no-liquid="true"
                          aria-label={isAr ? 'القطاع التالي' : isFr ? 'Secteur suivant' : 'Next category'}
                          onClick={() => handleBrowse(nextCategory)}
                          className="w-9 h-9 rounded-full grid place-items-center text-[#3E3530] hover:text-[#0F0D0B] hover:bg-black/[0.06] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#14110F]"
                        >
                          <ChevronRight
                            size={17}
                            strokeWidth={2}
                            aria-hidden="true"
                            className={isAr ? 'rotate-180' : ''}
                          />
                        </button>
                      </div>
                    )}

                    <span className="text-[15px] font-medium text-[#14110F] truncate hidden sm:inline">
                      {title}
                    </span>
                  </div>

                  <AtriumButton
                    type="button"
                    variant="primary"
                    size="md"
                    data-testid="category-modal-select-btn"
                    onClick={() => onSelectAndContinue(activeCategory)}
                    className="flex items-center gap-2 shrink-0"
                  >
                    <span>{ctaLabel}</span>
                    <ArrowRight
                      size={16}
                      strokeWidth={2}
                      aria-hidden="true"
                      className={isAr ? 'rotate-180' : ''}
                    />
                  </AtriumButton>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // Portal to document.body so the showcase sheet cleanly overlays fixed onboarding chrome
  return typeof document !== 'undefined' ? createPortal(showcaseNode, document.body) : showcaseNode;
};
