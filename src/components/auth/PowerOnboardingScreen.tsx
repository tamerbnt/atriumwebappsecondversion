import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Rocket,
  MapPin,
  Sparkles,
  Users,
  Search,
  ShieldCheck,
  Calendar,
  Clock,
  Boxes,
  Receipt,
  FileText,
  CreditCard,
  Building,
  ArrowRight,
  Eye,
  EyeOff,
  Instagram,
  Linkedin,
  Youtube,
  Facebook,
  MessagesSquare,
  Bot,
  Newspaper,
  CalendarDays,
  Ellipsis,
  Laptop,
  Utensils,
  Scissors,
  Dumbbell,
  Briefcase,
  Stethoscope,
  Truck,
  Phone,
  Mail,
  Lock,
  User,
  AlertCircle,
  TrendingUp,
  X,
  KeyRound,
  Globe,
  CheckCircle2,
  MessageCircle,
  Copy,
  ExternalLink,
  ChevronDown,
  Minus,
  Layers,
  Play,
  LogOut,
  Plus,
  Store,
  GraduationCap,
  Wrench,
  Factory,
  Scale,
  HardHat,
  Sprout,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  selectCurrentBusinessFromState,
  setAtriumPersistDeferred,
  shallowEqualObjects,
  useAtriumActions,
  useAtriumSelector,
} from '../../services/store';
import {
  preloadCategoryScreensStaggered,
  preloadDashboardDestination,
} from '../screens/lazyScreens';
import { loadCategoryGuidePack } from '../../guide/categories';
import { BusinessCategory, BusinessSize, OnboardingParams } from '../../types/index';
import {
  CATEGORY_METADATA,
  FULL_16_VERTICAL_CATALOG,
  searchBusinessCatalog,
  CatalogBusinessTrade,
  OnboardingTeamScale,
} from '../../utils/businessMapping';
import {
  FeatureBlueprintModal,
  UniversalStrategicGoalId,
} from '../modals/FeatureBlueprintModal';
import { CategoryShowcaseScreen } from '../screens/CategoryShowcaseScreen';
import {
  preloadAllCategoryShowcasePhotos,
  preloadCategoryShowcasePhoto,
} from './categoryShowcaseAssets';
import { LabelInput } from '../ui/LabelInput';
import { LabelSelect } from '../ui/LabelSelect';
import {
  BUSINESS_SIZE_TIERS,
  getBusinessSizeMeta,
  getStandardRolesForCategorySize,
} from '../../utils/roleCatalog';
import { getTradePresetById, isTradeComingSoon } from '../../utils/tradePresets';
import { ALGERIAN_WILAYAS } from '../../utils/algerianWilayas';
import {
  CORE_MODULE_DEFS_BY_CATEGORY,
  getConfigurableModulesForCategory,
} from '../../utils/categoryCapabilities';
import { CATEGORY_SECTOR_CONTEXT } from '../screens/settings/moduleCatalogContext';
import { V7NativeEmblem } from '../../guide/emblems/V7NativeEmblem';
import type { PaywallOnboardingLaunchPayload } from '../screens/PaywallScreen';
import { isSupabaseConfigured } from '../../lib/supabase/client';
import {
  authService,
  isOAuthPopupHandoffActive,
  setOAuthPopupHandoffActive,
} from '../../lib/supabase/services/authService';
import { tenantService } from '../../lib/supabase/services/tenantService';
import { referralService } from '../../lib/supabase/services/referralService';
import { resolveTransitionOrigin } from '../../utils/themeTransition';
import { OnboardingColumnStage, type OnboardingColumnStageHandle } from './OnboardingColumnStage';
import { ThermalGradientCanvas } from './ThermalGradientCanvas';
import { ThermalShapeDevSwitcher } from './thermalShapePreference';
import { OnboardingLanguageStep } from './OnboardingLanguageStep';
import { OnboardingPasswordStep } from './OnboardingPasswordStep';
import { OnboardingTailorStep } from './OnboardingTailorStep';
import {
  buildDefaultTailoringAnswers,
  buildOnboardingModulePlan,
  mergeTailoringForCategorySwitch,
  type WorkspaceTailoringAnswers,
} from '../../utils/onboardingModulePlanner';
import { saveAutoIdHardwareProfile } from '../../services/scanBus';
import { validateStaffPassword } from '../../utils/passwordSecurity';
import { OnboardingAppearanceStep } from './OnboardingAppearanceStep';
import {
  OnbChoiceRow,
  OnbFormRow,
  OnbNoticeRow,
  OnbRowGroup,
  OnbSelect,
  OnbTrailingCheck,
} from './OnboardingRowSystem';
import { AtriumLaunchLoader } from './AtriumLaunchLoader';
const STAIRS_TOTAL_DURATION_MS = 600;
import {
  buildCatalogSectors,
  DISCOVERY_STEP_COUNT,
  getOnboardingInitialDefaults,
  getStage08Greeting,
  getStage09Greeting,
  getStage10Greeting,
  getStage11Greeting,
  MAX_ONBOARDING_STEP,
  scoreOnboardingVerticalRecommendation,
  shouldTriggerStageCurtain,
} from './onboardingConfig';
import {
  buildPaywallComparisonMatrix,
  buildPaywallFaqs,
  formatLicensingAmount,
  getCycleSampleVoucherCode,
  getLicensingSupportContact,
  getTierCycleSavings,
  LICENSING_CONFIG,
  PAID_TIER_ORDER,
  TIER_CATALOG_SPECS,
  type BillingCycleKey,
  type PaidTierKey,
} from '../../utils/membershipUpgradeContext';
import { validateVoucherCode } from '../../utils/rules';
import { RollingDigits } from '@/atrium/charts';
import { ScrollJumpPill } from '../ui/ScrollJumpPill';
import { LiquidButton, notifyModalValidationError } from '@/atrium/core';
import { AtriumButton } from '../ui/AtriumButton';
import { isPhase2_5Enabled } from '../../config/featureFlags';
import {
  BRAND_COLORS,
  LOCKUP_METRICS,
  MARK_DIAMOND,
  MARK_PETALS,
  WORDMARK_LETTERS,
  WORDMARK_ORDER,
} from '../../atrium/components/Logo/atriumBrandData';

const ONB_PETAL_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [14, -14],
  [14, 14],
  [-14, 14],
  [-14, -14],
];

const OnboardingBrandLockup: React.FC<{
  variant: 'horizontal' | 'mark';
  height: number;
  stepKey?: number;
  isReducedMotion?: boolean;
}> = ({ variant, height, stepKey, isReducedMotion = false }) => {
  const spec = LOCKUP_METRICS[variant];
  const width = (height * spec.width) / spec.height;
  const [mx, my] =
    variant === 'horizontal' ? LOCKUP_METRICS.horizontal.markCenter : LOCKUP_METRICS.mark.center;
  const { iDotCenter, iDotScale } = LOCKUP_METRICS.horizontal;

  return (
    <svg
      role="img"
      aria-label={variant === 'mark' ? 'Atrium mark' : 'Atrium'}
      data-icon-role="logo"
      data-logo-variant={variant}
      viewBox={spec.viewBox}
      width={width}
      height={height}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="block shrink-0 select-none overflow-visible"
    >
      <g transform={`translate(${mx} ${my})`}>
        {MARK_PETALS.map((d, idx) => {
          const [px, py] = ONB_PETAL_OFFSETS[idx] || [0, 0];
          return (
            <g
              key={idx}
              className="atr-onb-brand-petal"
              style={
                {
                  '--atr-px': `${px}px`,
                  '--atr-py': `${py}px`,
                  '--atr-asm-delay': `${idx * 55}ms`,
                } as React.CSSProperties
              }
            >
              <path d={d} fill="var(--ob-text-heading, #14110F)" />
            </g>
          );
        })}
        <g className="atr-onb-brand-diamond-in">
          <path d={MARK_DIAMOND} fill={BRAND_COLORS.orange} className="atr-onb-brand-diamond" />
        </g>
        {variant === 'mark' && stepKey !== undefined && !isReducedMotion && (
          <path
            key={stepKey}
            d={MARK_DIAMOND}
            fill={BRAND_COLORS.orange}
            className="atr-onb-brand-step-glint pointer-events-none"
          />
        )}
      </g>
      {variant === 'horizontal' && (
        <g>
          {WORDMARK_ORDER.map((ch) => (
            <path key={ch} d={WORDMARK_LETTERS[ch]} fill="var(--ob-text-heading, #14110F)" />
          ))}
          <g transform={`translate(${iDotCenter[0]} ${iDotCenter[1]}) scale(${iDotScale})`}>
            <path d={MARK_DIAMOND} fill={BRAND_COLORS.orange} className="atr-onb-brand-diamond" />
          </g>
        </g>
      )}
    </svg>
  );
};

export interface DashboardTransitionHint {
  targetScreen?: string;
  targetCategory?: BusinessCategory;
}

interface PowerOnboardingScreenProps {
  onComplete: () => void;
  onSkipToDashboard: () => void;
  onSwitchAccount?: () => void;
  onSwitchToLogin?: (prefillEmail?: string) => void;
  authLandingMode?: 'onboarding' | 'returning_play';
  onRequestDashboardTransition?: (
    commitEnterDashboard: () => void,
    hint?: DashboardTransitionHint
  ) => void;
  onRequestBackToAuth?: (commitReturnToAuth: () => void) => void;
  initialStep?: number;
}

type ReferralIconComponent = React.ComponentType<{
  size?: number;
  strokeWidth?: number;
  className?: string;
  'aria-hidden'?: React.AriaAttributes['aria-hidden'];
}>;

const TikTokIcon: ReferralIconComponent = ({
  size = 16,
  strokeWidth = 2,
  className,
  'aria-hidden': ariaHidden = true,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden={ariaHidden}
    className={className}
  >
    <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
  </svg>
);

const REFERRAL_SOURCES: Array<{
  id: string;
  icon: ReferralIconComponent;
  labelFr: string;
  labelAr: string;
  labelEn: string;
}> = [
  { id: 'instagram', icon: Instagram, labelFr: 'Instagram', labelAr: 'إنستغرام', labelEn: 'Instagram' },
  { id: 'tiktok', icon: TikTokIcon, labelFr: 'TikTok', labelAr: 'تيك توك', labelEn: 'TikTok' },
  { id: 'linkedin', icon: Linkedin, labelFr: 'LinkedIn', labelAr: 'لينكد إن', labelEn: 'LinkedIn' },
  { id: 'word_of_mouth', icon: MessagesSquare, labelFr: 'Bouche-à-oreille', labelAr: 'توصية زميل / شريك', labelEn: 'Word of mouth' },
  { id: 'google_search', icon: Search, labelFr: 'Recherche Google', labelAr: 'بحث جوجل', labelEn: 'Google search' },
  { id: 'ai_assistant', icon: Bot, labelFr: 'Assistant IA (Claude, GPT)', labelAr: 'مساعد ذكاء اصطناعي', labelEn: 'AI Assistant' },
  { id: 'youtube', icon: Youtube, labelFr: 'YouTube', labelAr: 'يوتيوب', labelEn: 'YouTube' },
  { id: 'facebook', icon: Facebook, labelFr: 'Facebook', labelAr: 'فيسبوك', labelEn: 'Facebook' },
  { id: 'news_press', icon: Newspaper, labelFr: 'Presse & Médias DZ', labelAr: 'الصحافة والإعلام', labelEn: 'Press & Media' },
  { id: 'events', icon: CalendarDays, labelFr: 'Salons & Événements', labelAr: 'معارض وملتقيات', labelEn: 'Events & Expos' },
  { id: 'other', icon: Ellipsis, labelFr: 'Autre source', labelAr: 'مصدر آخر', labelEn: 'Other' },
];

const ALL_BUSINESS_CATEGORIES = Object.keys(CATEGORY_METADATA) as BusinessCategory[];

const CATEGORY_SIMPLE_ICONS: Record<
  BusinessCategory,
  React.ComponentType<{ size?: number; strokeWidth?: number; className?: string; 'aria-hidden'?: boolean }>
> = {
  membership_session: Dumbbell,
  appointment_service: Scissors,
  pos_inventory: Store,
  project_milestone: Briefcase,
  rental_booking: KeyRound,
  education_cohort: GraduationCap,
  freelance_solo: Laptop,
  trading_commercial: Boxes,
  medical_clinic: Stethoscope,
  auto_garage: Wrench,
  real_estate: Building2,
  manufacturing_production: Factory,
  legal_accounting: Scale,
  logistics_delivery: Truck,
  construction_contractor: HardHat,
  agriculture_farming: Sprout,
};

export const PowerOnboardingScreen: React.FC<PowerOnboardingScreenProps> = ({
  onComplete,
  onSkipToDashboard,
  onSwitchAccount,
  onSwitchToLogin,
  authLandingMode = 'onboarding',
  onRequestDashboardTransition,
  onRequestBackToAuth,
  initialStep = 0,
}) => {
  const { completeOnboarding, logout, setLanguage, setThemeMode, setPalette } = useAtriumActions();
  const {
    language,
    isLanguageAuto,
    theme,
    themeMode,
    palette,
    density,
    motionTier,
    isAuthenticated,
    currentUser,
    currentBusinessName,
    currentBusinessCategory,
    currentBranchName,
    currentActiveScreen,
  } = useAtriumSelector(
    (s) => {
      const biz = selectCurrentBusinessFromState(s);
      const br = (s.branches || []).find((b) => b.id === s.currentBranchId);
      return {
        language: s.language,
        isLanguageAuto: s.isLanguageAuto,
        theme: s.theme,
        themeMode: s.themeMode,
        palette: s.palette,
        density: s.density,
        motionTier: s.motionTier,
        isAuthenticated: s.isAuthenticated,
        currentUser: s.currentUser,
        currentBusinessName: biz?.displayName || biz?.name || 'Atrium Workspace',
        currentBusinessCategory: biz?.category || 'membership_session',
        currentBranchName: br?.name || '',
        currentActiveScreen: s.activeScreen || 'home',
      };
    },
    shallowEqualObjects
  );
  const [forceCreateWorkspace, setForceCreateWorkspace] = useState(false);

  // Stage Flow: 0 (account) -> 0 (language sub-step) -> 1..7 Discovery -> 8 Category -> 9 Business Info -> 10 Forfait -> 11 Appearance & Launch
  const [currentStep, setCurrentStep] = useState<number>(initialStep);
  const [showLanguageStep, setShowLanguageStep] = useState<boolean>(false);
  const [showPasswordStep, setShowPasswordStep] = useState<boolean>(false);
  const [showTailorStep, setShowTailorStep] = useState<boolean>(false);
  const [tailorAnswers, setTailorAnswers] = useState<WorkspaceTailoringAnswers | null>(null);
  const pendingTailorAfterCategoryModalRef = useRef<boolean>(false);
  const [oauthNeedsPasswordSetup, setOauthNeedsPasswordSetup] = useState<boolean>(false);
  const [maxDiscoveryStep, setMaxDiscoveryStep] = useState<number>(1);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const [hasFooterScrollEdge, setHasFooterScrollEdge] = useState<boolean>(false);
  const [errorShakeTick, setErrorShakeTick] = useState<number>(0);
  const step6ListRef = useRef<HTMLDivElement | null>(null);
  const stepTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const curtainTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const isContinuePendingRef = useRef(false);
  const isCurtainLockedRef = useRef(false);
  const curtainIdRef = useRef(0);
  const currentStepRef = useRef(currentStep);
  currentStepRef.current = currentStep;

  useEffect(() => {
    if (currentStep >= 1 && currentStep <= DISCOVERY_STEP_COUNT) {
      setMaxDiscoveryStep((prev) => Math.max(prev, currentStep));
    }
    setStep0Error(null);
    setFlowStepError(null);
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [currentStep, showLanguageStep, showPasswordStep, showTailorStep]);

  type CurtainState = {
    id: number;
    direction: 'forward' | 'reverse';
    columnCount: number;
    swapped?: boolean;
  } | null;
  const [curtainState, setCurtainState] = useState<CurtainState>(null);
  const [ballPulseKey, setBallPulseKey] = useState(0);
  const desktopStageControlRef = useRef<OnboardingColumnStageHandle | null>(null);
  const lastHoverCardRef = useRef<Element | null>(null);
  // Visual column index moves strictly +/-1 per transition (even when Skip Discovery jumps to Step 8)
  const [columnStep, setColumnStep] = useState<number>(initialStep);
  const prevLogicalStepRef = useRef<number>(currentStep);
  const [cascadeBaseMs, setCascadeBaseMs] = useState<number>(30);
  const [isLaunchingToDashboard, setIsLaunchingToDashboard] = useState(false);
  const [showLaunchLoader, setShowLaunchLoader] = useState(false);
  const [launchLockupReady, setLaunchLockupReady] = useState(false);
  const launchPersistDeferredRef = useRef(false);
  const launchSessionRef = useRef(0);

  useEffect(() => {
    const prev = prevLogicalStepRef.current;
    if (currentStep === prev) return;
    prevLogicalStepRef.current = currentStep;
    setColumnStep((col) => (currentStep > prev ? col + 1 : Math.max(0, col - 1)));
  }, [currentStep]);

  const clearStepTimers = () => {
    stepTimers.current.forEach(clearTimeout);
    stepTimers.current = [];
    isContinuePendingRef.current = false;
  };

  const clearCurtainTimers = () => {
    curtainTimersRef.current.forEach(clearTimeout);
    curtainTimersRef.current = [];
  };

  const getContinueAnimDelayMs = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tier = document.documentElement.getAttribute('data-atr-motion');
    return reduced || tier === 'off' ? 0 : 110;
  };

  const triggerStageTransition = (targetStep: number) => {
    const fromStep = currentStepRef.current;
    const crossesStageBoundary = shouldTriggerStageCurtain(fromStep, targetStep);

    if (!crossesStageBoundary) {
      setCascadeBaseMs(20);
      setCurrentStep(targetStep);
      return;
    }

    clearStepTimers();
    clearCurtainTimers();
    isCurtainLockedRef.current = false;
    setCurtainState(null);
    setCascadeBaseMs(0);
    setCurrentStep(targetStep);
  };

  const goToStepImmediate = (step: number) => {
    pendingStepAfterCategoryModalRef.current = null;
    clearStepTimers();
    triggerStageTransition(step);
  };

  const scheduleStep = (step: number, delay: number) => {
    clearStepTimers();
    const fromStep = currentStepRef.current;
    if (shouldTriggerStageCurtain(fromStep, step)) {
      triggerStageTransition(step);
      return;
    }
    if (delay <= 0) {
      setCascadeBaseMs(0);
      setCurrentStep(step);
      return;
    }
    const id = setTimeout(() => {
      stepTimers.current = stepTimers.current.filter((t) => t !== id);
      isContinuePendingRef.current = false;
      setCascadeBaseMs(0);
      setCurrentStep(step);
    }, delay);
    stepTimers.current.push(id);
  };

  const scheduleAfterContinueSlingshot = (action: () => void) => {
    if (isContinuePendingRef.current || isCurtainLockedRef.current) return;
    const delay = getContinueAnimDelayMs();
    if (delay <= 0) {
      action();
      return;
    }
    isContinuePendingRef.current = true;
    const id = setTimeout(() => {
      stepTimers.current = stepTimers.current.filter((t) => t !== id);
      isContinuePendingRef.current = false;
      action();
    }, delay);
    stepTimers.current.push(id);
  };

  useEffect(() => {
    return () => {
      clearStepTimers();
      clearCurtainTimers();
      isCurtainLockedRef.current = false;
      setCurtainState(null);
      setIsLaunchingToDashboard(false);
      launchSessionRef.current++;
      if (launchPersistDeferredRef.current) {
        launchPersistDeferredRef.current = false;
        setAtriumPersistDeferred(false);
      }
    };
  }, []);

  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerHeight : 900
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setViewportHeight(window.innerHeight);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const isCompactHeight = viewportHeight < 740;
  const isTightHeight = viewportHeight < 630;

  const prevStepRef = useRef<number>(currentStep);
  const stageDirection = currentStep >= prevStepRef.current ? 1 : -1;
  useEffect(() => {
    prevStepRef.current = currentStep;
  }, [currentStep]);

  const isReducedMotion =
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    ((typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
      document.documentElement.getAttribute('data-atr-motion') === 'off');

  const isAuthStage = currentStep === 0 && !showLanguageStep && !showPasswordStep;
  const isLanguageStage = currentStep === 0 && showLanguageStep && !showPasswordStep;
  const isPasswordStage = currentStep === 0 && showPasswordStep;
  const isTailorStage = currentStep === 8 && showTailorStep;
  const prevAuthStageRef = useRef<boolean>(isAuthStage);
  const justExitedAuth = prevAuthStageRef.current && !isAuthStage;
  useEffect(() => {
    prevAuthStageRef.current = isAuthStage;
  }, [isAuthStage]);
  const [isThermalPaused, setIsThermalPaused] = useState<boolean>(!isAuthStage);
  useEffect(() => {
    if (isAuthStage) {
      setIsThermalPaused(false);
      return;
    }
    if (isReducedMotion) {
      setIsThermalPaused(true);
    }
  }, [isAuthStage, isReducedMotion]);
  const returnToAuthWithColumnTransition = () => {
    if (onRequestBackToAuth) {
      onRequestBackToAuth(() => {
        setShowLanguageStep(false);
      });
      return;
    }
    setShowLanguageStep(false);
  };
  const isReturningPlayStage =
    isAuthStage && authLandingMode === 'returning_play' && isAuthenticated && !forceCreateWorkspace;
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const handleEnterWorkspaceDirectly = () => {
    if (isLaunchingToDashboard || isCurtainLockedRef.current) return;
    const enterAction = () => {
      if (onSkipToDashboard) onSkipToDashboard();
      else onComplete();
    };
    if (onRequestDashboardTransition) {
      setIsLaunchingToDashboard(true);
      void preloadDashboardDestination(currentActiveScreen, currentBusinessCategory);
      onRequestDashboardTransition(enterAction, {
        targetScreen: currentActiveScreen,
        targetCategory: currentBusinessCategory,
      });
      // Safety reset if the transition request was ignored while locked
      const resetId = setTimeout(() => {
        curtainTimersRef.current = curtainTimersRef.current.filter((t) => t !== resetId);
        setIsLaunchingToDashboard(false);
      }, STAIRS_TOTAL_DURATION_MS + 1800);
      curtainTimersRef.current.push(resetId);
    } else {
      enterAction();
    }
  };

  const initialDefaults = useMemo(() => getOnboardingInitialDefaults(), []);

  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (currentStep >= MAX_ONBOARDING_STEP) return;
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null || currentStep >= MAX_ONBOARDING_STEP) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(deltaX) > 50) {
      const movingForward = isAr ? deltaX > 0 : deltaX < 0;
      if (movingForward) {
        if (isLanguageStage) {
          if (oauthNeedsPasswordSetup) {
            setShowPasswordStep(true);
            setTouchStartX(null);
            return;
          }
          triggerStageTransition(1);
          setTouchStartX(null);
          return;
        }
        if (isPasswordStage) {
          setTouchStartX(null);
          return;
        }
        if (currentStep === 9 || currentStep === 10 || !validateStepForward(currentStep)) {
          setTouchStartX(null);
          return;
        }
        if (currentStep === 0) {
          setShowLanguageStep(true);
          setTouchStartX(null);
          return;
        }
        const target = Math.min(9, currentStep + 1);
        if (target !== currentStep) goToStepImmediate(target);
      } else {
        if (isPasswordStage) {
          setShowPasswordStep(false);
          setShowLanguageStep(true);
          setTouchStartX(null);
          return;
        }
        if (isLanguageStage) {
          returnToAuthWithColumnTransition();
          setTouchStartX(null);
          return;
        }
        if (currentStep === 1) {
          setShowLanguageStep(true);
          goToStepImmediate(0);
          setTouchStartX(null);
          return;
        }
        const target = Math.max(0, currentStep - 1);
        if (target !== currentStep) goToStepImmediate(target);
      }
    }
    setTouchStartX(null);
  };

  // Step 0 State: Admin Account & Authentication (demo-gated defaults)
  const [fullName, setFullName] = useState(initialDefaults.fullName);
  const [email, setEmail] = useState(initialDefaults.email);
  const [password, setPassword] = useState(initialDefaults.password);
  const [showStep0Password, setShowStep0Password] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isGoogleConnected, setIsGoogleConnected] = useState(false);
  const googleHandoffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [authInfoNotice, setAuthInfoNotice] = useState<string | null>(null);
  const [step0Error, setStep0Error] = useState<string | null>(null);
  const [step0EmailConflict, setStep0EmailConflict] = useState<'exists' | 'invite_pending' | null>(null);
  const [step0EmailAuthHint, setStep0EmailAuthHint] = useState<'oauth_only' | 'unconfirmed' | null>(null);
  const [isResendingStep0Confirmation, setIsResendingStep0Confirmation] = useState(false);
  const [step0ResendFeedback, setStep0ResendFeedback] = useState<string | null>(null);
  const [isCheckingStep0Email, setIsCheckingStep0Email] = useState(false);
  const [flowStepDuplicateEmail, setFlowStepDuplicateEmail] = useState(false);

  useEffect(() => {
    return () => {
      if (googleHandoffTimerRef.current) {
        clearTimeout(googleHandoffTimerRef.current);
        googleHandoffTimerRef.current = null;
      }
      setOAuthPopupHandoffActive(false);
    };
  }, []);

  // Stage 09 State: Obligatory Business Profile (demo-gated defaults, zero TVA)
  const [workspaceName, setWorkspaceName] = useState(initialDefaults.workspaceName);
  const [phone, setPhone] = useState(initialDefaults.phone);
  const [branchAddress, setBranchAddress] = useState(initialDefaults.branchAddress);
  const [wilayaCode, setWilayaCode] = useState(initialDefaults.wilayaCode);
  const [stage9Error, setStage9Error] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (authLandingMode === 'returning_play' || !isSupabaseConfigured()) return;
    let cameFromOnboardingOAuth = false;
    try {
      cameFromOnboardingOAuth = sessionStorage.getItem('atrium_oauth_origin') === 'onboarding';
    } catch {
      cameFromOnboardingOAuth = false;
    }

    let cancelled = false;
    let applied = false;

    const clearOAuthOrigin = () => {
      try {
        sessionStorage.removeItem('atrium_oauth_origin');
      } catch {
        // ignore storage errors
      }
    };

    const hasPendingOAuthCallback = () => {
      try {
        const sp = new URLSearchParams(window.location.search);
        const hash = window.location.hash || '';
        return (
          sp.has('code') ||
          sp.has('error') ||
          hash.includes('access_token=') ||
          hash.includes('error=')
        );
      } catch {
        return false;
      }
    };

    const applySessionUser = (session: { user?: { email?: string; user_metadata?: Record<string, unknown> } } | null) => {
      if (cancelled || applied) return false;
      const user = session?.user;
      if (!user) return false;
      applied = true;
      let instantLang = false;
      try {
        instantLang = sessionStorage.getItem('atrium_oauth_instant_lang') === '1';
        sessionStorage.removeItem('atrium_oauth_instant_lang');
      } catch {
        instantLang = false;
      }
      clearOAuthOrigin();
      const metaName =
        (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
        (typeof user.user_metadata?.name === 'string' && user.user_metadata.name.trim()) ||
        '';
      const userEmail = (user.email || '').trim();
      void authService.resolveAuthContext(null).then((ctx) => {
        if (cancelled) return;
        if (ctx.state !== 'onboarding_required') {
          if (cameFromOnboardingOAuth) {
            setOAuthPopupHandoffActive(false);
            setIsGoogleConnected(false);
          }
          return;
        }
        if (metaName) setFullName(metaName);
        if (userEmail) setEmail(userEmail);
        setAuthInfoNotice(null);
        setStep0Error(null);
        setStep0EmailConflict(null);
        setIsGoogleConnected(true);
        void authService.getAuthPasswordStatus().then((pwStatus) => {
          if (!cancelled) {
            setOauthNeedsPasswordSetup(!pwStatus.hasPassword);
          }
        });
        if (instantLang || !cameFromOnboardingOAuth) {
          setShowLanguageStep(true);
        } else {
          if (googleHandoffTimerRef.current) {
            clearTimeout(googleHandoffTimerRef.current);
          }
          googleHandoffTimerRef.current = setTimeout(() => {
            googleHandoffTimerRef.current = null;
            if (!cancelled) {
              scheduleAfterContinueSlingshot(() => setShowLanguageStep(true));
            }
          }, 1000);
        }
      });
      return true;
    };

    const unsubscribe = authService.onAuthStateChange((session, event) => {
      if (cancelled || applied) return;
      if (session?.user) {
        // When PowerOnboardingScreen initiated its own Google popup, handleGoogleLogin
        // owns the transition timer so we do not double-advance to the language step.
        if (isOAuthPopupHandoffActive() && !cameFromOnboardingOAuth) return;
        applySessionUser(session);
      } else if (event === 'SIGNED_OUT') {
        clearOAuthOrigin();
      }
    });

    void authService
      .getSession()
      .then((session) => {
        if (cancelled || applied) return;
        const ok = applySessionUser(session);
        // Only clear the flag on a null session when there is no in-flight PKCE/hash callback.
        if (!ok && !hasPendingOAuthCallback()) {
          clearOAuthOrigin();
        }
      })
      .catch(() => {
        if (cancelled || applied) return;
        if (!hasPendingOAuthCallback()) {
          clearOAuthOrigin();
        }
      });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [authLandingMode]);

  const handleGoogleLogin = async () => {
    if (isGoogleLoading || isGoogleConnected) return;
    if (!isSupabaseConfigured()) {
      if (import.meta.env.DEV) {
        if (!fullName.trim()) setFullName('Dev Owner');
        if (!email.trim()) setEmail('dev@atrium.local');
        if (!password.trim()) setPassword('DevPass123!');
        setAuthInfoNotice(null);
        setStep0Error(null);
        setIsGoogleConnected(true);
        if (googleHandoffTimerRef.current) {
          clearTimeout(googleHandoffTimerRef.current);
        }
        googleHandoffTimerRef.current = setTimeout(() => {
          googleHandoffTimerRef.current = null;
          scheduleAfterContinueSlingshot(() => setShowLanguageStep(true));
        }, 320);
        return;
      }
      setAuthInfoNotice(null);
      notifyModalValidationError();
      setStep0Error(
        isAr
          ? 'خدمة المصادقة غير مهيأة حالياً. يرجى ضبط إعدادات Supabase.'
          : isFr
          ? 'Le service d’authentification n’est pas configuré. Veuillez configurer Supabase.'
          : 'Authentication service is not configured. Please configure Supabase.'
      );
      return;
    }
    setIsGoogleLoading(true);
    setAuthInfoNotice(null);
    setStep0Error(null);
    setOAuthPopupHandoffActive(true);
    try {
      const res = await authService.signInWithGoogle();
      if (res?.mode === 'redirect') {
        try {
          sessionStorage.setItem('atrium_oauth_origin', 'onboarding');
        } catch {
          // ignore storage errors
        }
        return;
      }
      if (res?.cancelled) {
        setOAuthPopupHandoffActive(false);
        return;
      }
      if (res?.error) {
        setOAuthPopupHandoffActive(false);
        try {
          sessionStorage.removeItem('atrium_oauth_origin');
        } catch {
          // ignore storage errors
        }
        notifyModalValidationError();
        setStep0Error(
          res.error.message ||
            (isAr
              ? 'تعذر تسجيل الدخول عبر Google. يمكنك الدخول بالبريد الإلكتروني وكلمة المرور.'
              : isFr
              ? 'Connexion Google indisponible. Utilisez votre e-mail et votre mot de passe.'
              : 'Google Sign-In failed. Sign in with your work email and password.')
        );
        return;
      }
      // Popup succeeded: verify auth context first so existing owners/staff/invited users
      // never enter discovery or language steps.
      const user = res.session?.user;
      if (user) {
        const metaName =
          (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
          (typeof user.user_metadata?.name === 'string' && user.user_metadata.name.trim()) ||
          '';
        const userEmail = (user.email || '').trim();
        if (metaName) setFullName(metaName);
        if (userEmail) setEmail(userEmail);
      }
      const ctx = await authService.resolveAuthContext(null);
      if (
        ctx.state === 'owner' ||
        ctx.state === 'staff' ||
        ctx.state === 'invite_pending' ||
        ctx.state === 'disabled'
      ) {
        try {
          sessionStorage.removeItem('atrium_oauth_origin');
          sessionStorage.removeItem('atrium_oauth_instant_lang');
        } catch {
          // ignore storage errors
        }
        setOAuthPopupHandoffActive(false);
        setIsGoogleConnected(false);
        return;
      }
      void authService.getAuthPasswordStatus().then((pwStatus) => {
        setOauthNeedsPasswordSetup(!pwStatus.hasPassword);
      });
      setIsGoogleConnected(true);
      if (googleHandoffTimerRef.current) {
        clearTimeout(googleHandoffTimerRef.current);
      }
      googleHandoffTimerRef.current = setTimeout(() => {
        googleHandoffTimerRef.current = null;
        try {
          sessionStorage.removeItem('atrium_oauth_origin');
        } catch {
          // ignore storage errors
        }
        setOAuthPopupHandoffActive(false);
        scheduleAfterContinueSlingshot(() => setShowLanguageStep(true));
      }, 1000);
    } catch (err: any) {
      setOAuthPopupHandoffActive(false);
      try {
        sessionStorage.removeItem('atrium_oauth_origin');
      } catch {
        // ignore storage errors
      }
      notifyModalValidationError();
      setStep0Error(
        err?.message ||
          (isAr
            ? 'تعذر تسجيل الدخول عبر Google.'
            : isFr
            ? 'Connexion Google indisponible.'
            : 'Google Sign-In encountered an issue.')
      );
    } finally {
      setIsGoogleLoading(false);
    }
  };

  type FrustrationId =
    | 'scheduling'
    | 'inventory'
    | 'billing_creep'
    | 'postal_payments'
    | 'paper_records'
    | 'commercial_invoicing';
  type DailyWorkflowId =
    | 'walkin_pos'
    | 'appointment_schedule'
    | 'membership_turnstile'
    | 'project_deliverables'
    | 'patient_queue'
    | 'wholesale_dispatch';
  type SettlementStyleId = 'pos_cash' | 'b2b_tva' | 'ccp_postal' | 'recurring_retainer';

  // Step 1..7 Discovery State (unselected initially)
  const [primaryFrustration, setPrimaryFrustration] = useState<FrustrationId | null>(null);
  const [selectedGoalId, setSelectedGoalId] = useState<UniversalStrategicGoalId | null>(null);
  const [activeGoalModalId, setActiveGoalModalId] = useState<UniversalStrategicGoalId | null>(null);
  const [dailyWorkflow, setDailyWorkflow] = useState<DailyWorkflowId | null>(null);
  const [teamScale, setTeamScale] = useState<OnboardingTeamScale | null>(null);
  const [settlementStyle, setSettlementStyle] = useState<SettlementStyleId | null>(null);
  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(null);
  const [catalogSearchQuery, setCatalogSearchQuery] = useState('');
  const [selectedCatalogCategoryFilter, setSelectedCatalogCategoryFilter] = useState<string>('all');
  const [referralSource, setReferralSource] = useState<string | null>(null);

  // Stage 08 State: Category Cards & Illustrated Details Modal
  const [manualCategoryOverride, setManualCategoryOverride] = useState<BusinessCategory | null>(null);
  const [activeDetailsCategory, setActiveDetailsCategory] = useState<BusinessCategory | null>(null);
  const pendingStepAfterCategoryModalRef = useRef<number | null>(null);
  const [flowStepError, setFlowStepError] = useState<string | null>(null);

  // Stage 10 & 11 State: Forfait Selection + 14-day Trial Skip + Paywall Parity + Final Launch Payload
  const [selectedPlanTier, setSelectedPlanTier] = useState<PaidTierKey>('growth');
  const [selectedBillingCycle, setSelectedBillingCycle] = useState<BillingCycleKey>('yearly');
  const [showLicenseKeyPanel, setShowLicenseKeyPanel] = useState(false);
  const [licenseKeyInput, setLicenseKeyInput] = useState('');
  const [appliedVoucherCode, setAppliedVoucherCode] = useState<string | undefined>(undefined);
  const [appliedVoucherTier, setAppliedVoucherTier] = useState<PaidTierKey | null>(null);
  const [appliedVoucherCycle, setAppliedVoucherCycle] = useState<BillingCycleKey | null>(null);
  const [licenseKeyError, setLicenseKeyError] = useState<string | null>(null);
  const [askLicenseTier, setAskLicenseTier] = useState<PaidTierKey | null>(null);
  const [copiedOrderTier, setCopiedOrderTier] = useState<PaidTierKey | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>('refund');
  const [selectedPlanLaunch, setSelectedPlanLaunch] = useState<PaywallOnboardingLaunchPayload>({
    planTier: 'growth',
    billingCycle: 'yearly',
    isTrial: true,
  });

  // Track bottom overflow so the dedicated footer shows a 1px hairline only when rows can scroll beneath it
  useEffect(() => {
    const el = mainScrollRef.current;
    if (!el || isAuthStage) {
      setHasFooterScrollEdge(false);
      return;
    }

    const updateEdge = () => {
      const remaining = el.scrollHeight - el.scrollTop - el.clientHeight;
      setHasFooterScrollEdge(remaining > 4);
    };

    updateEdge();
    const rafId = requestAnimationFrame(updateEdge);
    const settleTimer = window.setTimeout(updateEdge, 220);

    el.addEventListener('scroll', updateEdge, { passive: true });
    window.addEventListener('resize', updateEdge);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateEdge);
      observer.observe(el);
      if (el.firstElementChild) {
        observer.observe(el.firstElementChild);
      }
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      el.removeEventListener('scroll', updateEdge);
      window.removeEventListener('resize', updateEdge);
      observer?.disconnect();
    };
  }, [
    currentStep,
    showLanguageStep,
    showPasswordStep,
    isAuthStage,
    openFaqId,
    askLicenseTier,
    showLicenseKeyPanel,
    catalogSearchQuery,
  ]);

  // Restore non-secret onboarding answers preserved across email confirmation
  useEffect(() => {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem('atrium_pending_onboarding_v1');
      if (!raw) return;
      const draft = JSON.parse(raw) as Record<string, any>;
      if (!draft || typeof draft !== 'object') return;
      if (typeof draft.fullName === 'string' && draft.fullName.trim()) setFullName(draft.fullName);
      if (typeof draft.email === 'string' && draft.email.trim()) setEmail(draft.email);
      if (typeof draft.phone === 'string' && draft.phone.trim()) setPhone(draft.phone);
      if (typeof draft.workspaceName === 'string' && draft.workspaceName.trim()) {
        setWorkspaceName(draft.workspaceName);
      }
      if (typeof draft.branchAddress === 'string' && draft.branchAddress.trim()) {
        setBranchAddress(draft.branchAddress);
      }
      if (typeof draft.wilayaCode === 'string' && draft.wilayaCode.trim()) {
        setWilayaCode(draft.wilayaCode);
      }
      if (draft.primaryFrustration) setPrimaryFrustration(draft.primaryFrustration);
      if (draft.selectedGoalId) setSelectedGoalId(draft.selectedGoalId);
      if (draft.dailyWorkflow) setDailyWorkflow(draft.dailyWorkflow);
      if (draft.teamScale) setTeamScale(draft.teamScale);
      if (draft.settlementStyle) setSettlementStyle(draft.settlementStyle);
      if (typeof draft.selectedTradeId === 'string') setSelectedTradeId(draft.selectedTradeId);
      if (typeof draft.catalogSearchQuery === 'string') setCatalogSearchQuery(draft.catalogSearchQuery);
      if (typeof draft.referralSource === 'string') setReferralSource(draft.referralSource);
      if (draft.manualCategoryOverride && CATEGORY_METADATA[draft.manualCategoryOverride as BusinessCategory]) {
        setManualCategoryOverride(draft.manualCategoryOverride as BusinessCategory);
      }
      if (draft.tailorAnswers && typeof draft.tailorAnswers === 'object') {
        setTailorAnswers(draft.tailorAnswers as WorkspaceTailoringAnswers);
      }
      if (draft.planTier && draft.planTier !== 'free') {
        setSelectedPlanTier(draft.planTier as PaidTierKey);
      }
      if (draft.billingCycle) {
        setSelectedBillingCycle(draft.billingCycle as BillingCycleKey);
      }
      setSelectedPlanLaunch({
        planTier: draft.planTier || 'growth',
        billingCycle: draft.billingCycle || 'yearly',
        isTrial: typeof draft.isTrial === 'boolean' ? draft.isTrial : true,
      });
    } catch (err) {
      console.warn('[PowerOnboardingScreen] Failed to restore pending onboarding draft:', err);
    }
  }, []);

  const handleApplyLicenseKey = (): boolean => {
    const trimmed = licenseKeyInput.trim().toUpperCase();
    const res = validateVoucherCode(trimmed);
    if (!res.isValid || !res.tierRank) {
      notifyModalValidationError();
      setAppliedVoucherCode(undefined);
      setAppliedVoucherTier(null);
      setAppliedVoucherCycle(null);
      setLicenseKeyError(
        isAr
          ? 'رمز الترخيص غير صالح. الصيغة المطلوبة: ATR-GROWTH-YR-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX'
          : isFr
          ? 'Clé de licence invalide. Format attendu : ATR-GROWTH-YR-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX'
          : 'Invalid license key. Expected format: ATR-GROWTH-YR-XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX'
      );
      return false;
    }
    const tierKey: PaidTierKey =
      res.tierRank === 1
        ? 'essential'
        : res.tierRank === 2
        ? 'growth'
        : res.tierRank === 3
        ? 'business'
        : 'scale';
    const cycleKey: BillingCycleKey = res.billingCycle ?? 'yearly';
    setLicenseKeyError(null);
    setAppliedVoucherCode(trimmed);
    setAppliedVoucherTier(tierKey);
    setAppliedVoucherCycle(cycleKey);
    setSelectedPlanTier(tierKey);
    if (cycleKey !== 'lifetime' || TIER_CATALOG_SPECS[tierKey].lifetimeDzd !== null) {
      setSelectedBillingCycle(cycleKey);
    }
    return true;
  };

  const validateForfaitLicenseForContinue = (): boolean => {
    if (appliedVoucherCode && appliedVoucherTier && appliedVoucherCycle) {
      return true;
    }
    if (licenseKeyInput.trim()) {
      return handleApplyLicenseKey();
    }
    setShowLicenseKeyPanel(true);
    notifyModalValidationError();
    setLicenseKeyError(
      isAr
        ? 'يلزم إدخال مفتاح ترخيص صالح للمتابعة مع باقة مدفوعة، أو اضغط على زر «بدء تجربة مجانية 14 يوماً».'
        : isFr
        ? 'Une clé de licence valide est requise pour continuer avec un forfait payant. Saisissez votre clé ci-dessus ou cliquez sur « Démarrer l’essai 14 jours ».'
        : 'A valid license key is required to continue with a paid plan. Enter your key above, or click "Start 14-day free trial".'
    );
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    return false;
  };

  const commitForfaitSelectionAndContinue = (forceSkipFreeTrial = false) => {
    if (forceSkipFreeTrial) {
      setLicenseKeyError(null);
      setSelectedPlanLaunch({
        planTier: 'free',
        billingCycle: 'monthly',
        voucherCode: undefined,
        isTrial: true,
      });
      triggerStageTransition(11);
      return;
    }
    if (appliedVoucherCode && appliedVoucherTier && appliedVoucherCycle) {
      setLicenseKeyError(null);
      setSelectedPlanLaunch({
        planTier: appliedVoucherTier,
        billingCycle: appliedVoucherCycle,
        voucherCode: appliedVoucherCode,
        isTrial: false,
      });
      triggerStageTransition(11);
      return;
    }
    const trimmed = licenseKeyInput.trim().toUpperCase();
    if (trimmed) {
      const res = validateVoucherCode(trimmed);
      if (res.isValid && res.tierRank) {
        const tierKey: PaidTierKey =
          res.tierRank === 1
            ? 'essential'
            : res.tierRank === 2
            ? 'growth'
            : res.tierRank === 3
            ? 'business'
            : 'scale';
        const cycleKey: BillingCycleKey = res.billingCycle ?? 'yearly';
        setLicenseKeyError(null);
        setAppliedVoucherCode(trimmed);
        setAppliedVoucherTier(tierKey);
        setAppliedVoucherCycle(cycleKey);
        setSelectedPlanTier(tierKey);
        setSelectedPlanLaunch({
          planTier: tierKey,
          billingCycle: cycleKey,
          voucherCode: trimmed,
          isTrial: false,
        });
        triggerStageTransition(11);
        return;
      }
    }
    validateForfaitLicenseForContinue();
  };

  // Auto-advancement transitions (Higgsfield single-selection UX: select & jump smoothly)
  const handleSelectFrustration = (id: FrustrationId) => {
    setPrimaryFrustration(id);
    setFlowStepError(null);
    scheduleStep(2, 60);
  };

  const handleOpenGoalModal = (goalId: UniversalStrategicGoalId) => {
    setSelectedGoalId(goalId);
    setFlowStepError(null);
    setActiveGoalModalId(goalId);
  };

  const handleConfirmGoalAndContinue = (goalId: UniversalStrategicGoalId) => {
    setSelectedGoalId(goalId);
    setFlowStepError(null);
    setActiveGoalModalId(null);
    scheduleStep(3, 60);
  };

  const handleSelectWorkflow = (id: DailyWorkflowId) => {
    setDailyWorkflow(id);
    setFlowStepError(null);
    scheduleStep(4, 60);
  };

  const [hoveredTeamScale, setHoveredTeamScale] = useState<OnboardingTeamScale | null>(null);

  const handleSelectTeamScale = (id: OnboardingTeamScale) => {
    setTeamScale(id);
    setFlowStepError(null);
    scheduleStep(5, 60);
  };

  const handleSelectSettlement = (id: SettlementStyleId) => {
    setSettlementStyle(id);
    setFlowStepError(null);
    scheduleStep(6, 60);
  };

  const [customTradeObject, setCustomTradeObject] = useState<CatalogBusinessTrade | null>(null);
  const [comingSoonNoticeTradeId, setComingSoonNoticeTradeId] = useState<string | null>(null);

  const handleSelectTrade = (trade: CatalogBusinessTrade) => {
    if (isTradeComingSoon(trade.id)) {
      setComingSoonNoticeTradeId(trade.id);
      return;
    }
    setComingSoonNoticeTradeId(null);
    setFlowStepError(null);
    setSelectedTradeId(trade.id);
    if (trade.id.startsWith('custom_')) {
      setCustomTradeObject(trade);
    }
    scheduleStep(7, 120);
  };

  const handleSelectReferral = (sourceId: string) => {
    setReferralSource(sourceId);
    setFlowStepError(null);
    scheduleStep(8, 60);
  };

  // Dynamic sectors list reflecting exact catalog total
  const catalogSectors = useMemo(
    () => buildCatalogSectors(FULL_16_VERTICAL_CATALOG.length),
    []
  );

  // Sorted 58 Wilaya select options
  const wilayaOptions = useMemo(
    () =>
      [...ALGERIAN_WILAYAS]
        .sort((a, b) => a.code - b.code)
        .map((w) => {
          const padded = String(w.code).padStart(2, '0');
          return {
            value: padded,
            label: `${padded} · ${isAr ? w.nameAr : w.nameFr}`,
          };
        }),
    [isAr]
  );

  // Find currently selected trade in catalog
  const selectedTrade = useMemo(() => {
    if (customTradeObject && selectedTradeId === customTradeObject.id) {
      return customTradeObject;
    }
    return FULL_16_VERTICAL_CATALOG.find((t) => t.id === selectedTradeId) || null;
  }, [selectedTradeId, customTradeObject]);

  // Filter catalog items (exclude unshipped coming_soon presets from active selection)
  const filteredCatalogTrades = useMemo(() => {
    let list = catalogSearchQuery.trim()
      ? searchBusinessCatalog(catalogSearchQuery.trim())
      : FULL_16_VERTICAL_CATALOG;

    list = list.filter((t) => !isTradeComingSoon(t.id));

    if (selectedCatalogCategoryFilter !== 'all') {
      list = list.filter((t) => t.category === selectedCatalogCategoryFilter);
    }
    return list;
  }, [catalogSearchQuery, selectedCatalogCategoryFilter]);

  // Top 1–3 exact or fuzzy-close trade suggestions shown only when the user types a query in Step 6
  const topTradeMatches = useMemo(() => {
    const rawQuery = catalogSearchQuery.trim();
    if (!rawQuery) return [];

    const normalizeText = (s: string) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

    const levenshtein = (a: string, b: string): number => {
      if (a === b) return 0;
      if (Math.abs(a.length - b.length) > 2) return 3;
      const m = a.length;
      const n = b.length;
      let prev = Array.from({ length: n + 1 }, (_, i) => i);
      for (let i = 1; i <= m; i++) {
        const curr = [i];
        let rowMin = i;
        for (let j = 1; j <= n; j++) {
          const cost = a[i - 1] === b[j - 1] ? 0 : 1;
          const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
          curr.push(val);
          if (val < rowMin) rowMin = val;
        }
        if (rowMin > 2) return 3;
        prev = curr;
      }
      return prev[n];
    };

    const q = normalizeText(rawQuery);
    const qTokens = q.split(/[\s,;&/·-]+/).filter((tok) => tok.length >= 2);
    const scored: Array<{ trade: CatalogBusinessTrade; score: number }> = [];

    for (const trade of FULL_16_VERTICAL_CATALOG) {
      if (isTradeComingSoon(trade.id)) continue;
      const nameEn = normalizeText(trade.name.en);
      const nameFr = normalizeText(trade.name.fr);
      const nameAr = trade.name.ar.trim().toLowerCase();
      const badgeEn = normalizeText(trade.badge.en);
      const badgeFr = normalizeText(trade.badge.fr);
      const keywords = trade.keywords.map(normalizeText);
      const allNames = [nameEn, nameFr, nameAr];

      let score = 0;

      if (allNames.some((n) => n === q)) score += 120;
      else if (allNames.some((n) => n.startsWith(q))) score += 90;
      else if (allNames.some((n) => n.includes(q))) score += 70;
      else if (keywords.some((kw) => kw === q)) score += 65;
      else if (keywords.some((kw) => kw.includes(q))) score += 55;
      else if (badgeEn.includes(q) || badgeFr.includes(q)) score += 35;

      const candidateWords = Array.from(
        new Set(
          [nameEn, nameFr, badgeEn, badgeFr, ...keywords]
            .flatMap((s) => s.split(/[\s,;&/·()'-]+/))
            .filter((w) => w.length >= 2)
        )
      );

      for (const tok of qTokens.length > 0 ? qTokens : [q]) {
        if (allNames.some((n) => n.includes(tok))) {
          score += 24;
        } else if (keywords.some((kw) => kw.includes(tok))) {
          score += 18;
        } else {
          let bestWordScore = 0;
          for (const w of candidateWords) {
            if (w === tok) {
              bestWordScore = Math.max(bestWordScore, 22);
            } else if (w.startsWith(tok) || tok.startsWith(w)) {
              bestWordScore = Math.max(bestWordScore, 14);
            } else if (tok.length >= 3 && w.length >= 3) {
              const dist = levenshtein(tok, w);
              const maxAllowed = tok.length >= 6 ? 2 : 1;
              if (dist <= maxAllowed) {
                bestWordScore = Math.max(bestWordScore, dist === 1 ? 11 : 7);
              }
            }
          }
          score += bestWordScore;
        }
      }

      if (score > 0) {
        scored.push({ trade, score });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 3).map((entry) => entry.trade);
  }, [catalogSearchQuery]);

  // Derive recommended vertical across all 16 verticals using full discovery signal matrix
  const verticalInference = useMemo(
    () =>
      scoreOnboardingVerticalRecommendation({
        selectedTradeCategory: selectedTrade?.category ?? null,
        dailyWorkflow,
        primaryFrustration,
        selectedGoalId,
        teamScale,
        settlementStyle,
        catalogSearchQuery,
      }),
    [
      selectedTrade,
      dailyWorkflow,
      primaryFrustration,
      selectedGoalId,
      teamScale,
      settlementStyle,
      catalogSearchQuery,
    ]
  );

  const derivedCategory = verticalInference.recommendedCategory;
  const hasDiscoveryCategorySignal = verticalInference.hasSignal;
  const hasSelectedCategory = Boolean(manualCategoryOverride);
  const activeCategory = manualCategoryOverride || derivedCategory;

  useEffect(() => {
    if (currentStep === 8) {
      preloadAllCategoryShowcasePhotos(derivedCategory);
    }
  }, [currentStep, derivedCategory]);
  const orderedStep8Categories = useMemo(() => {
    // Keep grid order rock-stable when clicking a category (never jump clicked item to slot 0).
    if (hasDiscoveryCategorySignal && derivedCategory) {
      return [derivedCategory, ...ALL_BUSINESS_CATEGORIES.filter((cat) => cat !== derivedCategory)];
    }
    return ALL_BUSINESS_CATEGORIES;
  }, [hasDiscoveryCategorySignal, derivedCategory]);
  const activeCategoryTitle =
    CATEGORY_SECTOR_CONTEXT[activeCategory]?.title[language] ||
    CATEGORY_METADATA[activeCategory].title;
  const recommendedCategoryTitle =
    CATEGORY_SECTOR_CONTEXT[derivedCategory]?.title[language] ||
    CATEGORY_METADATA[derivedCategory].title;

  const effectiveTailorAnswers = useMemo<WorkspaceTailoringAnswers>(
    () =>
      tailorAnswers ||
      buildDefaultTailoringAnswers(activeCategory, {
        selectedTradeId,
        teamScale,
        dailyWorkflow,
        settlementStyle,
        primaryFrustration,
        selectedGoalId,
      }),
    [
      tailorAnswers,
      activeCategory,
      selectedTradeId,
      teamScale,
      dailyWorkflow,
      settlementStyle,
      primaryFrustration,
      selectedGoalId,
    ]
  );

  const tailorPlan = useMemo(
    () =>
      buildOnboardingModulePlan(activeCategory, effectiveTailorAnswers, {
        selectedTradeId,
        teamScale,
        dailyWorkflow,
        settlementStyle,
        primaryFrustration,
        selectedGoalId,
      }),
    [
      activeCategory,
      effectiveTailorAnswers,
      selectedTradeId,
      teamScale,
      dailyWorkflow,
      settlementStyle,
      primaryFrustration,
      selectedGoalId,
    ]
  );

  useEffect(() => {
    if (currentStep >= 8) {
      void preloadDashboardDestination('home', activeCategory);
    }
  }, [currentStep, activeCategory]);

  useEffect(() => {
    if (isAuthenticated && currentUser) {
      void preloadDashboardDestination(currentActiveScreen, currentBusinessCategory);
    }
  }, [isAuthenticated, currentUser, currentActiveScreen, currentBusinessCategory]);

  const validateStep0 = (): boolean => {
    if (!isSupabaseConfigured()) {
      notifyModalValidationError();
      setStep0Error(
        isAr
          ? 'خدمة المصادقة غير مهيأة حالياً. يرجى ضبط إعدادات Supabase.'
          : isFr
          ? 'Le service d’authentification n’est pas configuré. Veuillez configurer Supabase.'
          : 'Authentication service is not configured. Please configure Supabase.'
      );
      return false;
    }
    if (!fullName.trim()) {
      notifyModalValidationError();
      setStep0Error(
        isAr
          ? 'يرجى إدخال الاسم واللقب للمتابعة.'
          : isFr
          ? 'Veuillez saisir votre nom complet pour continuer.'
          : 'Please enter your full name to continue.'
      );
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      notifyModalValidationError();
      setStep0Error(
        isAr
          ? 'يرجى إدخال بريد إلكتروني مهني صحيح للمتابعة.'
          : isFr
          ? 'Veuillez saisir une adresse e-mail professionnelle valide pour continuer.'
          : 'Please enter a valid work email address to continue.'
      );
      return false;
    }
    const pwCheck = validateStaffPassword({
      password,
      required: true,
      email,
      language,
    });
    if (!pwCheck.ok) {
      notifyModalValidationError();
      setStep0Error(
        pwCheck.error ||
          (isAr
            ? 'يرجى إدخال كلمة مرور قوية من 10 أحرف على الأقل تتضمن حروفاً وأرقاماً.'
            : isFr
            ? 'Veuillez saisir un mot de passe robuste (10 caractères min., lettres et chiffres).'
            : 'Please enter a strong password (at least 10 characters with letters and numbers).')
      );
      return false;
    }
    setStep0Error(null);
    return true;
  };

  const validateDiscoveryStep = (step: number): boolean => {
    let missing = false;
    switch (step) {
      case 1:
        missing = !primaryFrustration;
        break;
      case 2:
        missing = !selectedGoalId;
        break;
      case 3:
        missing = !dailyWorkflow;
        break;
      case 4:
        missing = !teamScale;
        break;
      case 5:
        missing = !settlementStyle;
        break;
      case 6:
        missing =
          (!selectedTradeId || isTradeComingSoon(selectedTradeId)) &&
          !catalogSearchQuery.trim();
        break;
      case 7:
        missing = !referralSource;
        break;
      default:
        missing = false;
    }
    if (missing) {
      notifyModalValidationError();
      setFlowStepError(
        isAr
          ? 'يرجى اختيار أحد الخيارات أدناه للمتابعة، أو اضغط «تخطي للاختيار».'
          : isFr
          ? 'Veuillez sélectionner une option ci-dessous pour continuer, ou cliquez sur « Passer cette phase ».'
          : 'Please select an option below to continue, or use Skip Discovery.'
      );
      return false;
    }
    setFlowStepError(null);
    return true;
  };

  const validateStep8 = (): boolean => {
    if (!hasSelectedCategory) {
      notifyModalValidationError();
      setFlowStepError(
        isAr
          ? 'يرجى اختيار قطاع نشاطك من البطاقات أدناه للمتابعة.'
          : isFr
          ? 'Veuillez sélectionner votre secteur d’activité ci-dessous pour continuer.'
          : 'Please select your business vertical below to continue.'
      );
      return false;
    }
    setFlowStepError(null);
    return true;
  };

  const validateStage9 = (): boolean => {
    if (!workspaceName.trim()) {
      notifyModalValidationError();
      setStage9Error(
        isAr
          ? 'يرجى إدخال اسم المؤسسة أو مساحة العمل للمتابعة.'
          : isFr
          ? 'Veuillez saisir le nom de votre entreprise pour continuer.'
          : 'Please enter your business or workspace name to continue.'
      );
      return false;
    }
    if (!phone.trim()) {
      notifyModalValidationError();
      setStage9Error(
        isAr
          ? 'يرجى إدخال رقم هاتف الاتصال للمتابعة.'
          : isFr
          ? 'Veuillez saisir un numéro de téléphone de contact pour continuer.'
          : 'Please enter a contact phone number to continue.'
      );
      return false;
    }
    setStage9Error(null);
    return true;
  };

  const validateStepForward = (step: number): boolean => {
    if (step === 0) return validateStep0();
    if (step >= 1 && step <= DISCOVERY_STEP_COUNT) return validateDiscoveryStep(step);
    if (step === 8) return validateStep8();
    if (step === 9) return validateStage9();
    return true;
  };

  // Final submission handler triggered from Greeting Step 11 CTA with 4-petal loader + non-blocking pre-warming
  const handleLaunchWorkspace = (planParams: PaywallOnboardingLaunchPayload) => {
    if (!validateStage9()) {
      goToStepImmediate(9);
      return;
    }

    if (selectedTradeId && isTradeComingSoon(selectedTradeId)) {
      setComingSoonNoticeTradeId(selectedTradeId);
      goToStepImmediate(6);
      return;
    }

    const cleanName = workspaceName.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = branchAddress.trim() || ALGERIAN_WILAYAS.find((w) => String(w.code).padStart(2, '0') === wilayaCode)?.nameFr || '';
    const finalBranchName = isAr ? 'المقر الرئيسي' : isFr ? 'Siège Principal' : 'Main Headquarters';

    const languageMode: 'auto' | 'manual' = isLanguageAuto ? 'auto' : 'manual';
    const skippedDiscovery =
      !primaryFrustration &&
      !selectedGoalId &&
      !dailyWorkflow &&
      !settlementStyle &&
      !selectedTradeId &&
      !referralSource;

    const params: OnboardingParams = {
      fullName: fullName.trim() || (isAr ? 'المسؤول' : isFr ? 'Administrateur' : 'Owner'),
      email: email.trim(),
      password: password.trim(),
      phone: cleanPhone,
      businessName: cleanName,
      category: activeCategory,
      branchName: finalBranchName,
      branchAddress: cleanAddress,
      wilayaCode,
      voucherCode: planParams.voucherCode,
      planTier: planParams.planTier,
      billingCycle: planParams.isTrial ? undefined : planParams.billingCycle,
      isTrial: planParams.isTrial,
      enabledModules: tailorPlan.enabledModules,
      disabledModules: tailorPlan.disabledModules,
      preferences: {
        language,
        languageMode,
        themeMode,
        palette,
        density,
        motionTier,
      },
      onboardingContext: {
        primaryFrustration: primaryFrustration ?? undefined,
        selectedGoalId: selectedGoalId ?? undefined,
        dailyWorkflow: dailyWorkflow ?? undefined,
        teamScale: (teamScale ?? (activeCategory === 'freelance_solo' ? 'solo' : 'small')) as BusinessSize,
        settlementStyle: settlementStyle ?? undefined,
        selectedTradeId: selectedTradeId ?? undefined,
        catalogSearchQuery: catalogSearchQuery.trim() || undefined,
        recommendedCategory: verticalInference.recommendedCategory,
        recommendationConfidence: verticalInference.confidencePercent,
        skippedDiscovery,
        referralSource: referralSource ?? undefined,
        wilayaCode,
        language,
        languageMode,
        themeMode,
        palette,
        workspaceTailoring: tailorPlan.workspaceTailoring,
      },
    };

    if (isLaunchingToDashboard || isCurtainLockedRef.current) return;

    const releaseLaunchPersistDeferral = () => {
      if (launchPersistDeferredRef.current) {
        launchPersistDeferredRef.current = false;
        setAtriumPersistDeferred(false);
      }
    };

    const commitEnterDashboard = (preProvisionedOnboardRes?: any) => {
      setOAuthPopupHandoffActive(false);
      if (
        tailorPlan.hardwareFlags.hidWedgeEnabled !== undefined ||
        tailorPlan.hardwareFlags.webNfcEnabled !== undefined
      ) {
        saveAutoIdHardwareProfile(tailorPlan.hardwareFlags);
      }
      const result = completeOnboarding(params, preProvisionedOnboardRes);
      releaseLaunchPersistDeferral();
      setShowLaunchLoader(false);
      setLaunchLockupReady(false);
      if (result && 'success' in result && result.success === false) {
        setIsLaunchingToDashboard(false);
        return;
      }
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('atrium_pending_onboarding_v1');
        }
      } catch {
        // ignore storage errors
      }
      onComplete();
    };

    const launchWithTransition = (preProvisionedOnboardRes?: any) => {
      if (!onRequestDashboardTransition) {
        commitEnterDashboard(preProvisionedOnboardRes);
        return;
      }

      const sessionId = ++launchSessionRef.current;
      setLaunchLockupReady(false);
      setIsLaunchingToDashboard(true);
      setShowLaunchLoader(true);

      const waitMs = (ms: number) =>
        new Promise<void>((resolve) => {
          if (ms <= 0 || typeof window === 'undefined') {
            resolve();
            return;
          }
          window.setTimeout(resolve, ms);
        });

      const waitTwoFrames = () =>
        new Promise<void>((resolve) => {
          if (typeof requestAnimationFrame !== 'function') {
            resolve();
            return;
          }
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        });

      void (async () => {
        try {
          // 1. Let the 4-petal light-sweep loader paint two clean compositor frames first
          await waitTwoFrames();
          if (launchSessionRef.current !== sessionId) return;

          // 2. Defer synchronous localStorage persistence spikes during module warming
          if (!launchPersistDeferredRef.current) {
            launchPersistDeferredRef.current = true;
            setAtriumPersistDeferred(true);
          }

          // 3. Locked-camera ball drop + breathing beat (~1.05s) + column wipe (~0.98s) + calm logo loading state (~1.22s)
          const minBeatMs = isReducedMotion ? 160 : 3250;
          const warmPipeline = (async () => {
            if (!isReducedMotion) {
              await waitMs(1950);
              if (launchSessionRef.current !== sessionId) return;
            }
            await Promise.all([
              preloadDashboardDestination('home', activeCategory),
              loadCategoryGuidePack(activeCategory).catch(() => undefined),
              preloadCategoryScreensStaggered(activeCategory, { batchSize: 2, delayMs: 40 }),
            ]);
          })();

          await Promise.all([
            waitMs(minBeatMs),
            Promise.race([warmPipeline, waitMs(8000)]),
          ]);
          if (launchSessionRef.current !== sessionId) return;

          // 4. Hand off directly into the seamless white column curtain transition
          onRequestDashboardTransition(() => commitEnterDashboard(preProvisionedOnboardRes), {
            targetScreen: 'home',
            targetCategory: activeCategory,
          });
        } catch {
          releaseLaunchPersistDeferral();
          setShowLaunchLoader(false);
          setLaunchLockupReady(false);
          if (launchSessionRef.current === sessionId) {
            commitEnterDashboard(preProvisionedOnboardRes);
          }
        }
      })();
    };

    if (isSupabaseConfigured()) {
      setIsLaunchingToDashboard(true);
      setFlowStepError(null);
      setFlowStepDuplicateEmail(false);
      void (async () => {
        try {
          let activeSession = await authService.getSession();
          if (!activeSession?.user) {
            if (!params.email || !params.password) {
              setIsLaunchingToDashboard(false);
              setFlowStepError(
                isAr
                  ? 'يرجى إدخال البريد الإلكتروني وكلمة المرور لإنشاء حسابك.'
                  : isFr
                  ? 'Veuillez saisir votre e-mail et votre mot de passe pour créer votre compte.'
                  : 'Please enter your email and password to create your account.'
              );
              return;
            }
            const signUpRes = await authService.signUp(params.email, params.password, params.fullName, {
              phone_number: cleanPhone || undefined,
              language,
              language_mode: languageMode,
              theme_mode: themeMode,
              palette,
              density,
              motion_tier: motionTier,
              preferences_updated_at: Date.now(),
            });
            if (signUpRes.error) {
              const isExistingEmail = /already registered|already exists|user already/i.test(
                signUpRes.error.message || ''
              );
              setIsLaunchingToDashboard(false);
              setFlowStepDuplicateEmail(isExistingEmail);
              setFlowStepError(
                isExistingEmail
                  ? isAr
                    ? 'هذا البريد الإلكتروني مسجل بالفعل. سجّل الدخول بهذا البريد أو استخدم بريداً آخر.'
                    : isFr
                    ? 'Cet e-mail est déjà enregistré. Connectez-vous avec cet e-mail ou utilisez une autre adresse.'
                    : 'This email is already registered. Sign in with this email or use a different address.'
                  : signUpRes.error.message
              );
              return;
            }
            // Handle Supabase obfuscated duplicate signup (identities: [])
            const identities = (signUpRes.user as { identities?: unknown[] } | null)?.identities;
            if (!signUpRes.session && Array.isArray(identities) && identities.length === 0) {
              setIsLaunchingToDashboard(false);
              setFlowStepDuplicateEmail(true);
              setFlowStepError(
                isAr
                  ? 'هذا البريد الإلكتروني مسجل بالفعل. سجّل الدخول بهذا البريد أو استخدم بريداً آخر.'
                  : isFr
                  ? 'Cet e-mail est déjà enregistré. Connectez-vous avec cet e-mail ou utilisez une autre adresse.'
                  : 'This email is already registered. Sign in with this email or use a different address.'
              );
              return;
            }
            if (!signUpRes.session) {
              // Persist non-secret onboarding answers & preferences so they survive email confirmation
              try {
                if (typeof localStorage !== 'undefined') {
                  localStorage.setItem(
                    'atrium_pending_onboarding_v1',
                    JSON.stringify({
                      fullName: params.fullName,
                      email: params.email,
                      phone: cleanPhone,
                      workspaceName: cleanName,
                      branchAddress: cleanAddress,
                      wilayaCode,
                      primaryFrustration,
                      selectedGoalId,
                      dailyWorkflow,
                      teamScale,
                      settlementStyle,
                      selectedTradeId,
                      catalogSearchQuery: catalogSearchQuery.trim() || '',
                      referralSource,
                      manualCategoryOverride,
                      tailorAnswers: effectiveTailorAnswers,
                      planTier: planParams.planTier,
                      billingCycle: planParams.billingCycle,
                      isTrial: planParams.isTrial,
                      savedAt: new Date().toISOString(),
                    })
                  );
                }
              } catch {
                // ignore storage errors
              }
              setIsLaunchingToDashboard(false);
              setFlowStepError(
                isAr
                  ? 'تم إنشاء حسابك. يرجى تأكيد بريدك الإلكتروني ثم تسجيل الدخول لإكمال الإعداد.'
                  : isFr
                  ? 'Compte créé. Veuillez confirmer votre e-mail puis vous connecter pour finaliser la configuration.'
                  : 'Account created. Please confirm your email address, then sign in to finish setup.'
              );
              return;
            }
            activeSession = signUpRes.session;
          }

          const ownerUuid = activeSession?.user?.id || '';
          const onboardRes = await tenantService.onboardOwnerAccount({
            ownerId: ownerUuid,
            fullName: params.fullName,
            email: params.email,
            phone: params.branchPhone || params.phone,
            businessName: params.businessName,
            branchName: params.branchName,
            address: params.branchAddress,
            wilayaCode,
            category: params.category,
            voucherCode: params.voucherCode,
            planCode:
              params.voucherCode?.trim()
                ? params.planTier === 'free'
                  ? 'free_web'
                  : params.planTier || undefined
                : 'free_web',
            billingCycle:
              params.voucherCode?.trim()
                ? params.billingCycle || (params.isTrial ? 'trial' : undefined)
                : 'trial',
            onboardingContext: (params.onboardingContext || {}) as unknown as Record<string, unknown>,
            preferences: (params.preferences || {}) as unknown as Record<string, unknown>,
          });

          if (!onboardRes || onboardRes.success === false) {
            setIsLaunchingToDashboard(false);
            setFlowStepError(
              onboardRes?.message ||
                onboardRes?.error ||
                (isAr
                  ? 'تعذر إنشاء مساحة العمل على الخادم. يرجى التحقق من البيانات والمحاولة مجدداً.'
                  : isFr
                  ? 'Impossible de provisionner votre espace sur le serveur. Vérifiez vos informations et réessayez.'
                  : 'Could not provision your workspace on the server. Please verify your details and try again.')
            );
            return;
          }

          void referralService.attributePendingReferral(undefined, activeSession?.access_token);
          launchWithTransition(onboardRes);
        } catch (err: any) {
          setIsLaunchingToDashboard(false);
          const msg = err?.message || 'Unable to verify cloud authentication.';
          const isLicenseErr = /LICENSE_KEY_REQUIRED|VOUCHER|LICENSE/i.test(msg);
          setFlowStepError(
            isLicenseErr
              ? isAr
                ? 'مفتاح الترخيص غير صالح أو مطلوب للباقة المختارة. يرجى العودة لاختيار مفتاح صالح أو التجربة المجانية 14 يوماً.'
                : isFr
                ? 'Une clé de licence valide est requise pour ce forfait. Revenez à l’étape précédente pour saisir votre clé ou choisir l’essai 14 jours.'
                : 'A valid license key is required for this plan. Go back to enter a valid key or select the 14-day free trial.'
              : msg
          );
        }
      })();
      return;
    }

    if (import.meta.env.DEV) {
      setFlowStepError(null);
      launchWithTransition();
      return;
    }

    setIsLaunchingToDashboard(false);
    notifyModalValidationError();
    setFlowStepError(
      isAr
        ? 'خدمة المصادقة غير مهيأة حالياً. يرجى ضبط إعدادات Supabase.'
        : isFr
        ? 'Le service d’authentification n’est pas configuré. Veuillez configurer Supabase.'
        : 'Authentication service is not configured. Please configure Supabase.'
    );
  };

  // Interactive Stage 08 / 09 / 10 warm greetings
  const stage08Greeting = useMemo(
    () =>
      getStage08Greeting({
        fullName,
        recommendedCategoryTitle,
        language,
      }),
    [fullName, recommendedCategoryTitle, language]
  );

  const stage09Greeting = useMemo(
    () =>
      getStage09Greeting({
        fullName,
        categoryTitle: activeCategoryTitle,
        language,
      }),
    [fullName, activeCategoryTitle, language]
  );

  const stage10Greeting = useMemo(
    () =>
      getStage10Greeting({
        fullName,
        workspaceName,
        categoryTitle: activeCategoryTitle,
        language,
      }),
    [fullName, workspaceName, activeCategoryTitle, language]
  );

  const stage11Greeting = useMemo(
    () =>
      getStage11Greeting({
        fullName,
        workspaceName,
        categoryTitle: activeCategoryTitle,
        language,
      }),
    [fullName, workspaceName, activeCategoryTitle, language]
  );

  const catalogTotalCount = FULL_16_VERTICAL_CATALOG.length;

  // Question & Stage Metadata (0 = Auth, 1..7 = Skippable Discovery, 8 = Category Cards, 9 = Profile, 10 = Forfait, 11 = Greeting)
  const questionsMeta = [
    {
      eyebrow: '',
      title: isAr
        ? 'أنشئ حساب أتريوم الخاص بك'
        : isFr
        ? 'Créez votre compte Atrium'
        : 'Create your Atrium account',
      subtext: isAr
        ? 'أنشئ حساب المسؤول واضبط مساحة عملك في دقائق.'
        : isFr
        ? 'Configurez votre profil administrateur et votre espace en quelques instants.'
        : 'Set up your administrator profile and workspace in moments.',
    },
    {
      eyebrow: isAr ? 'الاستكشاف 1 من 7' : isFr ? 'Découverte 1 sur 7' : 'Discovery 1 of 7',
      title: isAr
        ? 'ما هو التحدي التشغيلي الأكبر لك؟'
        : isFr
        ? 'Quel défi opérationnel souhaitez-vous résoudre ?'
        : 'Which operational challenge do you want to solve?',
      subtext: isAr
        ? 'سنقوم بتخصيص لوحة القيادة والمؤشرات الحيوية وفقاً لأولوياتك'
        : isFr
        ? 'Nous adapterons les widgets et indicateurs de votre tableau de bord'
        : "We'll tailor your dashboard and reports to your priorities",
    },
    {
      eyebrow: isAr ? 'الاستكشاف 2 من 7' : isFr ? 'Découverte 2 sur 7' : 'Discovery 2 of 7',
      title: isAr
        ? 'ما الذي تريد تحقيقه مع أتريوم؟'
        : isFr
        ? 'Que souhaitez-vous accomplir avec Atrium ?'
        : 'What do you want to achieve with Atrium?',
      subtext: isAr
        ? 'انقر على أي خيار لمعاينة المخطط التشغيلي والآليات الحقيقية المفعّلة'
        : isFr
        ? 'Cliquez pour ouvrir le schéma directeur et voir comment nous le réalisons'
        : 'Click any goal to inspect the concrete feature blueprint and automation engine',
    },
    {
      eyebrow: isAr ? 'الاستكشاف 3 من 7' : isFr ? 'Découverte 3 sur 7' : 'Discovery 3 of 7',
      title: isAr
        ? 'كيف يتعامل عملاؤك معك يومياً؟'
        : isFr
        ? 'Comment vos clients interagissent-ils au quotidien ?'
        : 'How do customers interact with you daily?',
      subtext: isAr
        ? 'يحدد هذا محطات الصندوق السريع، جداول الحجوزات أو بوابات العبور'
        : isFr
        ? 'Cela configure vos écrans de caisse tactile, plannings ou portails de livraison'
        : 'This determines your front-desk terminals, schedule columns, or delivery manifests',
    },
    {
      eyebrow: isAr ? 'الاستكشاف 4 من 7' : isFr ? 'Découverte 4 sur 7' : 'Discovery 4 of 7',
      title: isAr
        ? 'ما هو حجم فريق العمل في مؤسستك؟'
        : isFr
        ? 'Quelle est la taille de votre entreprise ?'
        : 'What is your business size & team scale?',
      subtext: isAr
        ? 'يضبط الأدوار القياسية وقائمة الفريق ومصفوفة الصلاحيات تلقائياً'
        : isFr
        ? 'Configure automatiquement vos rôles disponibles et la matrice RBAC'
        : 'Automatically tailors available roles and RBAC defaults',
    },
    {
      eyebrow: isAr ? 'الاستكشاف 5 من 7' : isFr ? 'Découverte 5 sur 7' : 'Discovery 5 of 7',
      title: isAr
        ? 'كيف يتم تحصيل أموالك وتسوية المعاملات؟'
        : isFr
        ? 'Comment encaissez-vous vos recettes ?'
        : 'How do you collect revenue & settle balances?',
      subtext: isAr
        ? 'ستتوافق دفاتر الحسابات ونماذج الفواتير فوراً مع طريقتك'
        : isFr
        ? 'Vos journaux comptables et modèles de factures se synchroniseront automatiquement'
        : 'Your ledgers, invoice formats, and workflows will align instantly',
    },
    {
      eyebrow: isAr ? 'الاستكشاف 6 من 7' : isFr ? 'Découverte 6 sur 7' : 'Discovery 6 of 7',
      title: isAr
        ? 'ما هو مجال عملك بالتحديد؟'
        : isFr
        ? 'Quelle est votre activité précise ?'
        : 'What is your specific business trade?',
      subtext: isAr
        ? `اختر من دليل المهن الشامل (${catalogTotalCount} نشاط حقيقي) أو ابحث بالاسم`
        : isFr
        ? `Recherchez ou sélectionnez parmi ${catalogTotalCount} métiers et verticaux réels`
        : `Search or select your exact trade from our ${catalogTotalCount}-trade business catalog`,
    },
    {
      eyebrow: isAr ? 'الاستكشاف 7 من 7' : isFr ? 'Découverte 7 sur 7' : 'Discovery 7 of 7',
      title: isAr
        ? 'كيف سمعت عن منصة أتريوم؟'
        : isFr
        ? 'Comment avez-vous entendu parler d’Atrium ?'
        : 'How did you hear about Atrium?',
      subtext: isAr
        ? 'يساعدنا هذا في تخصيص موارد الدعم وشركاء التكوين في ولايتك'
        : isFr
        ? 'Cette information nous aide à orienter nos ateliers et accompagnements locaux'
        : 'This helps us connect you with relevant local ecosystem guides and resources',
    },
    {
      eyebrow: stage08Greeting.eyebrow,
      title: stage08Greeting.title,
      subtext: stage08Greeting.subtext,
    },
    {
      eyebrow: stage09Greeting.eyebrow,
      title: stage09Greeting.title,
      subtext: stage09Greeting.subtext,
    },
    {
      eyebrow: stage10Greeting.eyebrow,
      title: stage10Greeting.title,
      subtext: stage10Greeting.subtext,
    },
    {
      eyebrow: stage11Greeting.eyebrow,
      title: stage11Greeting.title,
      subtext: stage11Greeting.subtext,
    },
  ];

  // Unified concise label for every primary Continue CTA across onboarding
  const primaryContinueLabel = isAr ? 'متابعة' : isFr ? 'Continuer' : 'Continue';

  const getContinueConfig = () => {
    switch (currentStep) {
      case 0:
        return {
          id: isLanguageStage ? 'onb-lang-continue' : 'onb-step-0-continue',
          onClick: () => {
            if (isLanguageStage) {
              scheduleAfterContinueSlingshot(() => {
                if (oauthNeedsPasswordSetup) {
                  setShowPasswordStep(true);
                  return;
                }
                triggerStageTransition(1);
              });
              return;
            }
            if (isPasswordStage) {
              return false;
            }
            if (import.meta.env.DEV && !isSupabaseConfigured()) {
              if (!fullName.trim()) setFullName('Dev Owner');
              if (!email.trim()) setEmail('dev@atrium.local');
              if (!password.trim()) setPassword('DevPass123!');
              setStep0Error(null);
              scheduleAfterContinueSlingshot(() => setShowLanguageStep(true));
              return true;
            }
            if (!validateStep0()) return false;
            if (isCheckingStep0Email) return false;
            const cleanEmail = email.trim();
            setIsCheckingStep0Email(true);
            setStep0EmailConflict(null);
            setStep0EmailAuthHint(null);
            setStep0ResendFeedback(null);
            return authService
              .checkEmailAvailability(cleanEmail)
              .then((res) => {
                if (res.ok && res.exists) {
                  notifyModalValidationError();
                  setStep0EmailConflict(
                    res.status === 'invite_pending' ? 'invite_pending' : 'exists'
                  );
                  setStep0EmailAuthHint(
                    res.authHint === 'oauth_only' || res.authHint === 'unconfirmed'
                      ? res.authHint
                      : null
                  );
                  return false;
                }
                scheduleAfterContinueSlingshot(() => setShowLanguageStep(true));
                return true;
              })
              .catch(() => {
                // If email pre-check is transiently unreachable, allow continuing;
                // Step 11 signUp still verifies duplicates authoritatively.
                scheduleAfterContinueSlingshot(() => setShowLanguageStep(true));
                return true;
              })
              .finally(() => {
                setIsCheckingStep0Email(false);
              });
          },
        };
      case 1:
        return {
          id: 'onb-step-1-continue',
          onClick: () => {
            if (!validateDiscoveryStep(1)) return false;
            scheduleAfterContinueSlingshot(() => setCurrentStep(2));
          },
        };
      case 2:
        return {
          id: 'onb-step-2-continue',
          onClick: () => {
            if (!validateDiscoveryStep(2)) return false;
            scheduleAfterContinueSlingshot(() => setCurrentStep(3));
          },
        };
      case 3:
        return {
          id: 'onb-step-3-continue',
          onClick: () => {
            if (!validateDiscoveryStep(3)) return false;
            scheduleAfterContinueSlingshot(() => setCurrentStep(4));
          },
        };
      case 4:
        return {
          id: 'onb-step-4-continue',
          onClick: () => {
            if (!validateDiscoveryStep(4)) return false;
            scheduleAfterContinueSlingshot(() => setCurrentStep(5));
          },
        };
      case 5:
        return {
          id: 'onb-step-5-continue',
          onClick: () => {
            if (!validateDiscoveryStep(5)) return false;
            scheduleAfterContinueSlingshot(() => setCurrentStep(6));
          },
        };
      case 6:
        return {
          id: 'onb-step-6-continue',
          onClick: () => {
            if (!validateDiscoveryStep(6)) return false;
            const query = catalogSearchQuery.trim();
            if (query && (!selectedTradeId || isTradeComingSoon(selectedTradeId))) {
              const bestMatch = topTradeMatches[0];
              if (bestMatch) {
                setSelectedTradeId(bestMatch.id);
              } else {
                const customTrade: CatalogBusinessTrade = {
                  id: `custom_${Date.now()}`,
                  category: 'project_milestone',
                  name: { fr: query, ar: query, en: query },
                  badge: { fr: 'Sur mesure', ar: 'مخصص', en: 'Custom' },
                  keywords: [query.toLowerCase()],
                };
                setCustomTradeObject(customTrade);
                setSelectedTradeId(customTrade.id);
              }
            }
            scheduleAfterContinueSlingshot(() => setCurrentStep(7));
          },
        };
      case 7:
        return {
          id: 'onb-step-7-continue',
          onClick: () => {
            if (!validateDiscoveryStep(7)) return false;
            scheduleAfterContinueSlingshot(() => triggerStageTransition(8));
          },
        };
      case 8:
        return {
          id: isTailorStage ? 'onb-tailor-continue' : 'onb-step-8-continue',
          onClick: () => {
            if (isTailorStage) {
              scheduleAfterContinueSlingshot(() => triggerStageTransition(9));
              return;
            }
            if (!validateStep8()) return false;
            scheduleAfterContinueSlingshot(() => {
              if (manualCategoryOverride) {
                setActiveDetailsCategory(manualCategoryOverride);
              }
            });
          },
        };
      case 9:
        return {
          id: 'onb-step-9-continue',
          onClick: () => {
            if (!validateStage9()) return false;
            scheduleAfterContinueSlingshot(() => triggerStageTransition(10));
          },
        };
      case 10:
        return {
          id: 'onb-step-10-continue',
          onClick: () => {
            if (!validateForfaitLicenseForContinue()) return false;
            scheduleAfterContinueSlingshot(() => commitForfaitSelectionAndContinue(false));
          },
        };
      default:
        return null;
    }
  };

  // Inline bottom bar used inside Step 0 auth card
  const renderStep0BottomNavigation = () => {
    const continueConfig = getContinueConfig();
    if (!continueConfig) return null;
    return (
      <div
        style={{ '--cascade-idx': 8, '--cascade-step': '24ms' } as React.CSSProperties}
        className="onb-cascade-item pt-4 flex items-center justify-between gap-4 shrink-0 w-full"
      >
        {onSwitchToLogin ? (
          <button
            type="button"
            onClick={() => onSwitchToLogin(email.trim() || undefined)}
            className="text-[14px] leading-[20px] font-medium text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] transition-colors cursor-pointer text-start whitespace-nowrap"
          >
            {isAr
              ? 'لديك حساب بالفعل؟ تسجيل الدخول'
              : isFr
              ? 'Déjà un compte ? Se connecter'
              : 'Already have an account? Sign in'}
          </button>
        ) : (
          <span />
        )}
        <LiquidButton
          key="onb-continue-btn-step0"
          id={continueConfig.id}
          kind="continue"
          tone="ink"
          size={40}
          onPress={() => {
            const res = continueConfig.onClick();
            if (res === false) {
              setErrorShakeTick((t) => t + 1);
              notifyModalValidationError();
              return false;
            }
            return res;
          }}
          labels={{
            idle: primaryContinueLabel,
            busy: primaryContinueLabel,
            done: primaryContinueLabel,
            error: primaryContinueLabel,
          }}
          aria-label={primaryContinueLabel}
          className="shrink-0"
        />
      </div>
    );
  };

  // Floating individual controls for Language step & Steps 1..11 (buttons float alone with zero bar container)
  const renderFloatingBottomNavigation = () => {
    if (isAuthStage) return null;
    const continueConfig = getContinueConfig();
    const isStep8 = currentStep === 8;
    const isStep11 = currentStep === 11;
    const navMaxWidth = isTailorStage
      ? 'max-w-[820px]'
      : isStep8
      ? 'max-w-[760px]'
      : currentStep === 10
      ? 'max-w-[720px]'
      : isStep11 || currentStep === 7
      ? 'max-w-[640px]'
      : currentStep === 2
      ? 'max-w-[540px]'
      : currentStep === 4
      ? 'max-w-[480px]'
      : isPasswordStage || isLanguageStage
      ? 'max-w-[440px]'
      : 'max-w-[520px]';

    const navGroupKey = isPasswordStage
      ? 'nav-password'
      : isLanguageStage
      ? 'nav-lang'
      : currentStep <= DISCOVERY_STEP_COUNT
      ? 'nav-disc'
      : isTailorStage
      ? 'nav-tailor'
      : isStep8
      ? 'nav-s8'
      : currentStep === 10
      ? 'nav-s10'
      : isStep11
      ? 'nav-s11'
      : 'nav-s9';

    return (
      <footer
        data-testid="onb-floating-nav"
        data-scrolled-edge={hasFooterScrollEdge ? 'true' : 'false'}
        style={{ '--cascade-base': `${cascadeBaseMs}ms` } as React.CSSProperties}
        className="onb-footer-band relative z-20 shrink-0 w-full px-[clamp(20px,3.5vw,56px)] py-[clamp(14px,2dvh,20px)] flex justify-center"
      >
        <div
          key={navGroupKey}
          style={{ '--cascade-idx': 6, '--cascade-step': '24ms', '--cascade-y': '10px' } as React.CSSProperties}
          className={`onb-cascade-item w-full ${navMaxWidth} flex items-center justify-between gap-3`}
        >
          <button
            type="button"
            disabled={isStep11 && isLaunchingToDashboard}
            onClick={() => {
              if (isPasswordStage) {
                setShowPasswordStep(false);
                setShowLanguageStep(true);
                return;
              }
              if (isLanguageStage) {
                returnToAuthWithColumnTransition();
                return;
              }
              if (isTailorStage) {
                setShowTailorStep(false);
                return;
              }
              if (currentStep === 9) {
                setShowTailorStep(true);
                goToStepImmediate(8);
                return;
              }
              if (currentStep === 1) {
                setShowLanguageStep(true);
                goToStepImmediate(0);
                return;
              }
              goToStepImmediate(Math.max(0, currentStep - 1));
            }}
            className="pointer-events-auto onb-btn-secondary h-[40px] px-4 shrink-0"
          >
            <ChevronLeft
              size={15}
              strokeWidth={1.8}
              aria-hidden="true"
              className={isAr ? 'rotate-180' : ''}
            />
            <span>{isAr ? 'السابق' : isFr ? 'Précédent' : 'Back'}</span>
          </button>

          <div className="pointer-events-auto flex items-center gap-2 sm:gap-3 ms-auto">
            {currentStep >= 1 && currentStep <= DISCOVERY_STEP_COUNT && (
              <button
                type="button"
                data-testid="onb-skip-discovery"
                onClick={() => {
                  setFlowStepError(null);
                  goToStepImmediate(8);
                }}
                className="onb-btn-ghost h-[40px] px-3 whitespace-nowrap"
              >
                {isAr ? 'تخطي' : isFr ? 'Passer' : 'Skip'}
              </button>
            )}

            {currentStep === 10 && (
              <button
                type="button"
                data-testid="onb-skip-forfait-trial"
                onClick={() => commitForfaitSelectionAndContinue(true)}
                className="onb-btn-ghost h-[40px] px-3 whitespace-nowrap"
              >
                {isAr
                  ? 'تجربة 14 يوماً مجاناً'
                  : isFr
                  ? 'Essai 14 jours'
                  : '14-day free trial'}
              </button>
            )}

            {isStep11 ? (
              <button
                type="button"
                id="onb-step-11-launch"
                data-testid="onb-proceed-to-app"
                disabled={isLaunchingToDashboard}
                onClick={() => handleLaunchWorkspace(selectedPlanLaunch)}
                className="onb-btn-primary h-[40px] px-5 shrink-0"
              >
                <span>
                  {isLaunchingToDashboard
                    ? isAr
                      ? 'جارٍ التحضير...'
                      : isFr
                      ? 'Préparation...'
                      : 'Preparing...'
                    : isAr
                    ? 'دخول التطبيق'
                    : isFr
                    ? 'Accéder à Atrium'
                    : 'Open Atrium'}
                </span>
                <ArrowRight
                  size={15}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className={`shrink-0 ${isAr ? 'rotate-180' : ''}`}
                />
              </button>
            ) : (
              !isPasswordStage &&
              continueConfig && (
                <LiquidButton
                  key={`onb-continue-btn-${isStep8 ? 'lg' : 'std'}`}
                  id={continueConfig.id}
                  kind="continue"
                  tone="ink"
                  size={40}
                  onPress={() => {
                    const res = continueConfig.onClick();
                    if (res === false) {
                      setErrorShakeTick((t) => t + 1);
                      notifyModalValidationError();
                      return false;
                    }
                    return res;
                  }}
                  labels={{
                    idle: primaryContinueLabel,
                    busy: primaryContinueLabel,
                    done: primaryContinueLabel,
                    error: primaryContinueLabel,
                  }}
                  aria-label={primaryContinueLabel}
                  className="shrink-0"
                />
              )
            )}
          </div>
        </div>
      </footer>
    );
  };

  // Shared Renderer: Eyebrow + Headline + Subtext Visual Hierarchy Unit with Cascade Reveal
  const renderQuestionHeader = (
    centered: boolean,
    showStepEyebrow = true,
    showSubtext = true
  ) => {
    const meta = isPasswordStage
      ? {
          eyebrow: isAr ? 'أمان الحساب' : isFr ? 'Sécurité du compte' : 'Account Security',
          title: isAr
            ? 'أنشئ كلمة مرور Atrium'
            : isFr
            ? 'Créez votre mot de passe Atrium'
            : 'Create your Atrium password',
          subtext: isAr
            ? 'تم ربط حساب Google الخاص بك. أنشئ كلمة مرور لتسجيل الدخول لاحقاً واستخدام جميع ميزات الأمان.'
            : isFr
            ? 'Votre compte Google est connecté. Créez un mot de passe pour vous reconnecter et accéder à toutes les fonctions de sécurité.'
            : 'Your Google account is connected. Create a password so you can sign in again and use all security features.',
        }
      : isLanguageStage
      ? {
          eyebrow: isAr ? 'تفضيلات اللغة' : isFr ? 'Préférence linguistique' : 'Language Preference',
          title: isAr
            ? 'اختر لغتك المفضلة'
            : isFr
            ? 'Choisissez votre langue'
            : 'Choose your language',
          subtext: isAr
            ? 'ستتكيف واجهة أتريوم بالكامل مع اللغة والاتجاه المختارين فوراً.'
            : isFr
            ? 'Toute l’interface Atrium s’adapte instantanément à votre langue et sens de lecture.'
            : 'The entire Atrium interface adapts immediately to your language and reading direction.',
        }
      : isTailorStage
      ? {
          eyebrow: isAr ? 'تخصيص مساحة العمل' : isFr ? 'Configuration de l’espace' : 'Workspace Setup',
          title: isAr
            ? `اضبط ${activeCategoryTitle} على طريقتك`
            : isFr
            ? `Adaptez ${activeCategoryTitle} à votre activité`
            : `Shape ${activeCategoryTitle} to how you work`,
          subtext: isAr
            ? 'اختر فقط ما تحتاجه اليوم؛ تبقى بياناتك محفوظة ويمكنك تعديل أي ميزة لاحقاً.'
            : isFr
            ? 'Gardez uniquement ce qui vous sert aujourd’hui. Tout reste modifiable dans Paramètres.'
            : 'Keep only what you need today. Everything stays ready to switch on later.',
        }
      : questionsMeta[currentStep];
    if (!meta) return null;
    return (
      <div
        key={
          isPasswordStage
            ? 'hdr-password'
            : isLanguageStage
            ? 'hdr-lang'
            : isTailorStage
            ? 'hdr-tailor'
            : `hdr-${currentStep}`
        }
        className={`flex flex-col gap-[clamp(8px,1.1dvh,10px)] shrink-0 ${
          centered ? 'items-center text-center mx-auto max-w-[840px]' : 'items-start text-start'
        }`}
      >
        {showStepEyebrow && meta.eyebrow && (
          <span
            style={{ '--cascade-idx': 0, '--cascade-step': '52ms' } as React.CSSProperties}
            className="onb-cascade-item onb-cascade-text t-small font-semibold uppercase tracking-[0.08em] text-[var(--ob-amber,#FF8F63)]"
          >
            {meta.eyebrow}
          </span>
        )}
        <h1
          style={{ '--cascade-idx': 1, '--cascade-step': '52ms' } as React.CSSProperties}
          className={`onb-cascade-item onb-cascade-text text-[var(--ob-text-heading,#FFF5EE)] ${
            currentStep === 0 && !isLanguageStage && !isPasswordStage ? 'onboarding-auth-title' : 'onboarding-title'
          }`}
        >
          {currentStep === 0 && !isLanguageStage && !isPasswordStage ? (
            isAr ? 'أنشئ حساب أتريوم' : isFr ? 'Créez votre compte Atrium' : 'Create your Atrium account'
          ) : (
            meta.title
          )}
        </h1>
        {showSubtext && meta.subtext && (
          <p
            style={{ '--cascade-idx': 2, '--cascade-step': '24ms' } as React.CSSProperties}
            className={`onb-cascade-item onb-cascade-text text-[var(--onb-ink-muted)] ${
              isTightHeight ? 't-small line-clamp-1' : 't-small sm:text-[15px] leading-relaxed'
            } ${centered ? 'max-w-[62ch]' : 'max-w-[52ch]'}`}
          >
            {meta.subtext}
          </p>
        )}
      </div>
    );
  };

  const flowMaxWidthClass = isTailorStage
    ? 'max-w-[820px]'
    : currentStep === 8
    ? 'max-w-[760px]'
      : currentStep === 10
      ? 'max-w-[720px]'
      : currentStep === 11 || currentStep === 7
      ? 'max-w-[640px]'
      : currentStep === 2
      ? 'max-w-[540px]'
      : currentStep === 4
      ? 'max-w-[480px]'
      : isPasswordStage || isLanguageStage
      ? 'max-w-[440px]'
      : 'max-w-[520px]';

  const stageStepLabel = isAuthStage
    ? '01 / 12'
    : isLanguageStage || isPasswordStage
    ? '01 / 12'
    : `${String(Math.min(MAX_ONBOARDING_STEP + 1, currentStep + 1)).padStart(2, '0')} / ${MAX_ONBOARDING_STEP + 1}`;

  useEffect(() => {
    lastHoverCardRef.current = null;
    desktopStageControlRef.current?.setHoverPosition(null);
  }, [currentStep, isAuthStage]);

  const handleRightCanvasPointerOver = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || isAuthStage) return;
    const ctrl = desktopStageControlRef.current;
    if (!ctrl) return;
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('[data-testid="onb-floating-nav"], #onb-step-11-launch')) {
      if (lastHoverCardRef.current !== null) {
        lastHoverCardRef.current = null;
        ctrl.setHoverPosition(null);
      }
      return;
    }
    const card = target.closest(
      'button:not(:disabled), [role="radio"], [role="option"], [role="checkbox"], [data-onb-card]'
    );
    if (!card) {
      if (lastHoverCardRef.current !== null) {
        lastHoverCardRef.current = null;
        ctrl.setHoverPosition(null);
      }
      return;
    }
    if (card === lastHoverCardRef.current) return;
    lastHoverCardRef.current = card;

    // Walk up up to 2 levels to locate the sibling card list (handles cards wrapped in motion/layout divs)
    const CARD_SEL = 'button:not(:disabled), [role="radio"], [role="option"], [role="checkbox"], [data-onb-card]';
    let group: Element | null = card.parentElement;
    let peers: Element[] = [];
    for (let depth = 0; depth < 3 && group && group !== e.currentTarget; depth++) {
      const found = Array.from(group.querySelectorAll(CARD_SEL)).filter(
        (el) => !el.closest('[data-testid="onb-floating-nav"], #onb-step-11-launch')
      );
      if (found.length >= 2 && found.length <= 24) {
        peers = found;
        break;
      }
      group = group.parentElement;
    }

    const idx = peers.indexOf(card);
    if (peers.length < 2 || idx === -1) {
      ctrl.setHoverPosition(null);
      return;
    }
    // Map rank 1..N symmetrically onto [-1, +1] (e.g. for 6 cards: 1->-1, 4->+0.2, 6->+1)
    const normalized = (idx / (peers.length - 1)) * 2 - 1;
    ctrl.setHoverPosition(normalized);
  };

  const handleRightCanvasPointerLeave = () => {
    lastHoverCardRef.current = null;
    desktopStageControlRef.current?.setHoverPosition(null);
  };

  const handleRightCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target || isAuthStage) return;
    if (target.closest('[data-testid="onb-floating-nav"], #onb-step-11-launch, button:disabled')) {
      return;
    }
    if (target.closest('button, [role="radio"], [role="option"], [role="checkbox"], input[type="radio"], input[type="checkbox"]')) {
      setBallPulseKey((k) => k + 1);
    }
  };

  return (
    <div
      data-pal="default"
      data-theme="light"
      data-mode="light"
      data-stage={isAuthStage ? 'auth' : 'flow'}
      data-launching={isLaunchingToDashboard ? 'true' : undefined}
      dir="ltr"
      className="onboarding-backdrop onboarding-backdrop--light onb-pure-white-shell selection:bg-[var(--pri)] selection:text-[var(--on-pri)]"
    >
      {/* Persistent whisper-soft warm ambient edge glow behind Column 0 (zero GPU loop) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 46% 58% at 4% 82%, rgba(244, 81, 30, 0.13) 0%, rgba(255, 160, 118, 0.07) 38%, rgba(250, 249, 247, 0) 76%), radial-gradient(ellipse 34% 38% at 96% 6%, rgba(255, 150, 102, 0.05) 0%, rgba(250, 249, 247, 0) 70%)',
          opacity: isAuthStage || isLaunchingToDashboard ? 0 : 1,
          transition: isReducedMotion || isAuthStage
            ? 'none'
            : isLaunchingToDashboard
            ? 'opacity 720ms cubic-bezier(0.22, 1, 0.36, 1)'
            : 'opacity 1150ms cubic-bezier(0.22, 1, 0.36, 1) 700ms',
        }}
      />

      {/* Shared WebGL Thermal Gradient Backdrop — parts on login exit, returns softly in reverse for the finale */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          opacity: isThermalPaused || isLaunchingToDashboard ? 0 : 1,
          transition: isReducedMotion || isAuthStage
            ? 'none'
            : 'opacity 420ms ease-out',
        }}
      >
        <ThermalGradientCanvas
          stageMode="auth"
          variant="light"
          dir="ltr"
          exiting={!isAuthStage}
          returning={false}
          returnTargetExit={0.0}
          calmChroma={0}
          paused={isThermalPaused || isLaunchingToDashboard}
          onExitComplete={() => {
            if (!isAuthStage) setIsThermalPaused(true);
          }}
        />
      </div>
      <ThermalShapeDevSwitcher
        visible={isAuthStage && !isThermalPaused && !isLaunchingToDashboard}
      />

      {/* Mobile Compact Top Stage (< lg) — collapsed on Auth so Sign-up matches Login vertically, glides open on ball entry */}
      <div
        className={`lg:hidden w-full shrink-0 overflow-hidden ${
          isAuthStage ? 'h-0' : 'h-[184px]'
        } ${
          isReducedMotion
            ? ''
            : 'transition-[height] duration-[640ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
        }`}
      >
        <OnboardingColumnStage
          stepIndex={columnStep}
          maxStep={Math.max(MAX_ONBOARDING_STEP, columnStep + 1)}
          isAuthStage={isAuthStage}
          isFinalStep={currentStep >= MAX_ONBOARDING_STEP}
          pulseKey={ballPulseKey}
          isLaunching={isLaunchingToDashboard}
          onLaunchLockupReady={() => {
            if (typeof window === 'undefined' || window.innerWidth < 1024) {
              setLaunchLockupReady(true);
            }
          }}
          compact
          transparentBackdrop
          className="w-full h-[184px]"
        />
      </div>

      {/* Desktop Full-Viewport Seamless Stage (unclipped, always anchored left even in Arabic RTL) */}
      <OnboardingColumnStage
        stepIndex={columnStep}
        maxStep={Math.max(MAX_ONBOARDING_STEP, columnStep + 1)}
        isAuthStage={isAuthStage}
        isFinalStep={currentStep >= MAX_ONBOARDING_STEP}
        pulseKey={ballPulseKey}
        isLaunching={isLaunchingToDashboard}
        onLaunchLockupReady={() => {
          if (typeof window === 'undefined' || window.innerWidth >= 1024) {
            setLaunchLockupReady(true);
          }
        }}
        controlRef={desktopStageControlRef}
        fullscreen
        transparentBackdrop
        className="hidden lg:block"
      />

      {/* Physical-left spacer: collapsed during Auth so Sign-up sits at exact viewport center matching Login,
          then glides open smoothly in harmony with the ball entering onto Column 0 */}
      <div
        aria-hidden="true"
        className={`hidden lg:block h-full shrink-0 pointer-events-none ${
          isAuthStage ? 'w-0' : 'w-[clamp(340px,36vw,500px)]'
        } ${
          isReducedMotion
            ? ''
            : 'transition-[width] duration-[720ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
        }`}
      />

      {/* True Viewport-Center Atrium Logo shared identically across Sign-Up & Onboarding Steps */}
      <div
        aria-hidden="false"
        className={`pointer-events-none fixed top-[clamp(18px,2.8dvh,30px)] left-1/2 -translate-x-1/2 z-30 hidden lg:flex items-center justify-center ${
          isLaunchingToDashboard ? 'opacity-0' : 'opacity-100'
        } ${
          isReducedMotion
            ? ''
            : 'transition-opacity duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
        }`}
      >
        <OnboardingBrandLockup
          variant="horizontal"
          height={isCompactHeight ? 38 : 46}
          stepKey={isAuthStage ? undefined : currentStep}
          isReducedMotion={isReducedMotion}
        />
      </div>

      {/* Right Onboarding Steps Canvas (fades calmly away on Launch so the real Step 11 ball takes center stage) */}
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        onClick={handleRightCanvasClick}
        onPointerOver={handleRightCanvasPointerOver}
        onPointerLeave={handleRightCanvasPointerLeave}
        className={`relative z-10 flex-1 min-w-0 min-h-0 h-full flex flex-col bg-transparent ${
          isLaunchingToDashboard ? 'opacity-0 pointer-events-none' : 'opacity-100'
        } ${
          isReducedMotion
            ? ''
            : 'transition-opacity duration-[650ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
        }`}
      >
        <div className="relative flex-1 min-h-0 flex flex-col">
        <main
          ref={mainScrollRef}
          data-has-bottom-fade={!isAuthStage && hasFooterScrollEdge ? 'true' : 'false'}
          className={`relative w-full mx-auto ${
            isAuthStage
              ? 'max-w-[1520px] px-[clamp(16px,3vw,44px)] pt-[clamp(16px,2.5dvh,28px)]'
              : 'px-[clamp(20px,3.5vw,56px)] pt-[clamp(16px,2.5dvh,28px)]'
          } ${
            !isAuthStage
              ? 'lg:pt-0 pb-[20px] overflow-y-auto'
              : !isTightHeight
              ? 'lg:pt-[clamp(76px,10dvh,96px)] pb-[clamp(8px,1.5dvh,20px)] overflow-y-auto'
              : 'lg:pt-[clamp(76px,10dvh,96px)] pb-[32px] overflow-y-auto'
          } flex-1 min-h-0 flex flex-col items-center`}
        >
          <div
            className={`relative w-full min-h-0 flex-1 flex flex-col items-center ${
              isAuthStage ? 'max-h-[860px] justify-center my-auto' : ''
            }`}
          >
          {isAuthStage ? (
            /* =============================================================== */
            /* AUTH STAGE: CLEAN PURE-WHITE FORM (LEFT STAGE HOLDS THE COLUMN) */
            /* =============================================================== */
            <motion.div
              key="stage-auth"
              initial={isReducedMotion ? { opacity: 0 } : { opacity: 0.01, y: 12 }}
              animate={
                isLaunchingToDashboard
                  ? isReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0.08, y: -24 }
                  : { opacity: 1, y: 0 }
              }
              transition={
                isReducedMotion
                  ? { duration: 0.12 }
                  : { duration: 0.28, ease: [0.16, 1, 0.3, 1] }
              }
              style={{ '--cascade-base': `${cascadeBaseMs}ms` } as React.CSSProperties}
              className="w-full max-w-[460px] mx-auto flex flex-col justify-center py-4"
            >
              {/* Auth / Returning User Form */}
              <div className="w-full max-w-[460px] mx-auto flex flex-col justify-center gap-[clamp(20px,2.8dvh,28px)] overflow-visible">
              {isReturningPlayStage ? (
                <div className="w-full max-w-[440px] mx-auto flex flex-col justify-center gap-8">
                  <div
                    style={{ '--cascade-idx': 0, '--cascade-step': '24ms' } as React.CSSProperties}
                    className="onb-cascade-item flex lg:hidden items-center justify-center shrink-0"
                  >
                    <OnboardingBrandLockup
                      variant="horizontal"
                      height={isCompactHeight ? 34 : 40}
                      isReducedMotion={isReducedMotion}
                    />
                  </div>

                  <div className="w-full flex flex-col justify-center gap-8 shrink-0">
                    <div className="flex flex-col items-center text-center">
                      <h1
                        style={{ '--cascade-idx': 1, '--cascade-step': '24ms' } as React.CSSProperties}
                        className="onb-cascade-item onb-cascade-text onboarding-auth-title text-[var(--onb-ink)]"
                      >
                        {(() => {
                          const first = (currentUser?.fullName || '').trim().split(/\s+/)[0] || '';
                          if (isAr) return first ? `مرحباً بعودتك يا ${first}` : 'مرحباً بعودتك';
                          if (isFr) return first ? `Bon retour, ${first}` : 'Bon retour sur Atrium';
                          return first ? `Welcome back, ${first}` : 'Welcome back to Atrium';
                        })()}
                      </h1>
                    </div>

                    <div className="w-full flex flex-col gap-6 shrink-0">
                      <OnbRowGroup
                        style={{ '--cascade-idx': 2, '--cascade-step': '24ms' } as React.CSSProperties}
                        className="onb-cascade-item"
                      >
                        <OnbFormRow
                          label={isAr ? 'الاسم' : isFr ? 'Compte' : 'Account'}
                          divider={Boolean(currentUser?.email)}
                        >
                          <span className="text-[16px] leading-[22px] text-[var(--onb-ink)] truncate">
                            {currentUser?.fullName || 'Atrium User'}
                          </span>
                        </OnbFormRow>
                        {currentUser?.email && (
                          <OnbFormRow
                            label={isAr ? 'البريد' : isFr ? 'E-mail' : 'Email'}
                            divider={Boolean(currentBusinessName)}
                          >
                            <span className="text-[15px] leading-[20px] text-[var(--onb-ink-muted)] truncate">
                              {currentUser.email}
                            </span>
                          </OnbFormRow>
                        )}
                        {currentBusinessName && (
                          <OnbFormRow
                            label={isAr ? 'المساحة' : isFr ? 'Espace' : 'Workspace'}
                            divider={false}
                          >
                            <span className="text-[15px] leading-[20px] text-[var(--onb-ink)] truncate">
                              {currentBusinessName}
                              {currentBranchName ? ` · ${currentBranchName}` : ''}
                            </span>
                          </OnbFormRow>
                        )}
                      </OnbRowGroup>

                      <button
                        type="button"
                        data-testid="onb-returning-play-enter"
                        disabled={isLaunchingToDashboard}
                        onClick={handleEnterWorkspaceDirectly}
                        style={{ '--cascade-idx': 3, '--cascade-step': '24ms' } as React.CSSProperties}
                        className="onb-cascade-item onb-btn-primary w-full h-[44px]"
                      >
                        <span>
                          {isLaunchingToDashboard
                            ? isAr
                              ? 'جارٍ الدخول...'
                              : isFr
                              ? 'Ouverture...'
                              : 'Opening...'
                            : isAr
                            ? 'دخول مساحة العمل'
                            : isFr
                            ? 'Ouvrir votre espace'
                            : 'Open workspace'}
                        </span>
                        <ArrowRight
                          size={15}
                          strokeWidth={1.8}
                          aria-hidden="true"
                          className={isAr ? 'rotate-180' : ''}
                        />
                      </button>
                    </div>
                  </div>

                  <div
                    style={{ '--cascade-idx': 4, '--cascade-step': '24ms' } as React.CSSProperties}
                    className="onb-cascade-item flex flex-wrap items-center justify-between gap-3 shrink-0 w-full"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (onSwitchAccount) onSwitchAccount();
                        else logout();
                      }}
                      className="text-[14px] leading-[20px] font-medium text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] transition-colors cursor-pointer"
                    >
                      {isAr
                        ? 'حساب آخر'
                        : isFr
                        ? 'Autre compte'
                        : 'Switch account'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setForceCreateWorkspace(true)}
                      className="text-[14px] leading-[20px] font-medium text-[var(--onb-ink)] hover:underline transition-colors cursor-pointer"
                    >
                      {isAr ? 'مساحة جديدة' : isFr ? 'Nouvel espace' : 'New workspace'}
                    </button>
                  </div>
                </div>
              ) : (
              <div
                className="w-full max-w-[440px] mx-auto flex flex-col justify-center gap-8"
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
              >
                {/* Mobile Brand Anchor (Desktop logo is fixed viewport top-center) */}
                <div
                  style={{ '--cascade-idx': 0, '--cascade-step': '24ms' } as React.CSSProperties}
                  className="onb-cascade-item flex lg:hidden items-center justify-center shrink-0"
                >
                  <OnboardingBrandLockup
                    variant="horizontal"
                    height={isCompactHeight ? 34 : 40}
                    isReducedMotion={isReducedMotion}
                  />
                </div>

                <div className="w-full flex flex-col justify-center gap-8 shrink-0">
                  {renderQuestionHeader(true, false, false)}

                  <div className="flex flex-col gap-6 w-full">
                    {/* Single 52px monochrome Google SSO button */}
                    <button
                      type="button"
                      data-ob-btn="google"
                      onClick={handleGoogleLogin}
                      disabled={isGoogleLoading || isGoogleConnected}
                      style={{ '--cascade-idx': 2, '--cascade-step': '24ms' } as React.CSSProperties}
                      className="onb-cascade-item w-full h-[52px] px-5 rounded-[16px] text-[16px] leading-[22px] tracking-[-0.01em] font-medium text-[var(--onb-ink)] flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-45"
                    >
                      {isGoogleConnected ? (
                        <Check size={16} strokeWidth={2.1} className="shrink-0" aria-hidden="true" />
                      ) : isGoogleLoading ? (
                        <div className="w-4 h-4 border-[1.5px] border-[var(--onb-ink)] border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <svg className="w-4 h-4 shrink-0 text-[var(--onb-ink)]" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="currentColor"
                            d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                          />
                        </svg>
                      )}
                      <span>
                        {isGoogleConnected
                          ? isAr
                            ? 'تم الاتصال'
                            : isFr
                            ? 'Connecté'
                            : 'Connected'
                          : isGoogleLoading
                          ? isAr
                            ? 'جارِ التحقق...'
                            : isFr
                            ? 'Connexion...'
                            : 'Connecting...'
                          : isAr
                          ? 'المتابعة باستخدام Google'
                          : isFr
                          ? 'Continuer avec Google'
                          : 'Continue with Google'}
                      </span>
                    </button>

                    {authInfoNotice && (
                      <OnbNoticeRow role="status">
                        {authInfoNotice}
                      </OnbNoticeRow>
                    )}

                    {/* Inline conflict or validation notices */}
                    <div className="flex flex-col gap-3">
                      {step0EmailConflict && (
                        <OnbNoticeRow testId="onb-step-0-email-conflict" role="alert">
                          <div className="flex flex-col gap-3">
                            <span>
                              {step0EmailConflict === 'invite_pending'
                                ? isAr
                                  ? `البريد ${email.trim()} لديه دعوة معلّقة بالفعل.`
                                  : isFr
                                  ? `${email.trim()} a déjà une invitation en attente.`
                                  : `${email.trim()} already has a pending invitation.`
                                : step0EmailAuthHint === 'oauth_only'
                                ? isAr
                                  ? `البريد ${email.trim()} مرتبط بحساب Google دون كلمة مرور.`
                                  : isFr
                                  ? `${email.trim()} est lié à Google sans mot de passe Atrium.`
                                  : `${email.trim()} is linked with Google and has no Atrium password yet.`
                                : step0EmailAuthHint === 'unconfirmed'
                                ? isAr
                                  ? `البريد ${email.trim()} ينتظر التأكيد.`
                                  : isFr
                                  ? `${email.trim()} attend confirmation.`
                                  : `${email.trim()} is awaiting email confirmation.`
                                : isAr
                                ? `البريد ${email.trim()} مسجل بالفعل.`
                                : isFr
                                ? `${email.trim()} est déjà utilisé sur Atrium.`
                                : `${email.trim()} is already registered on Atrium.`}
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              {step0EmailAuthHint === 'unconfirmed' && (
                                <button
                                  type="button"
                                  className="onb-btn-primary h-[34px] px-3.5 text-[13px]"
                                  disabled={isResendingStep0Confirmation}
                                  onClick={async () => {
                                    const targetEmail = email.trim();
                                    if (!targetEmail || isResendingStep0Confirmation) return;
                                    setIsResendingStep0Confirmation(true);
                                    setStep0ResendFeedback(null);
                                    try {
                                      const resendRes = await authService.resendVerificationEmail(targetEmail);
                                      setStep0ResendFeedback(
                                        resendRes.error
                                          ? isAr
                                            ? 'تعذر إعادة الإرسال حالياً.'
                                            : isFr
                                            ? 'Impossible de renvoyer le lien.'
                                            : 'Unable to resend right now.'
                                          : isAr
                                          ? `تم إرسال رابط التأكيد إلى ${targetEmail}.`
                                          : isFr
                                          ? `Lien envoyé à ${targetEmail}.`
                                          : `Confirmation sent to ${targetEmail}.`
                                      );
                                    } finally {
                                      setIsResendingStep0Confirmation(false);
                                    }
                                  }}
                                >
                                  {isResendingStep0Confirmation
                                    ? isAr ? 'جارٍ الإرسال…' : isFr ? 'Envoi…' : 'Sending…'
                                    : isAr ? 'إعادة الإرسال' : isFr ? 'Renvoyer' : 'Resend'}
                                </button>
                              )}
                              {onSwitchToLogin && (
                                <button
                                  type="button"
                                  className={step0EmailAuthHint === 'unconfirmed' ? 'onb-btn-secondary h-[34px] px-3.5 text-[13px]' : 'onb-btn-primary h-[34px] px-3.5 text-[13px]'}
                                  onClick={() => onSwitchToLogin(email.trim())}
                                >
                                  {isAr
                                    ? 'تسجيل الدخول'
                                    : isFr
                                    ? 'Se connecter'
                                    : 'Sign in'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setStep0EmailConflict(null);
                                  setStep0EmailAuthHint(null);
                                  setStep0ResendFeedback(null);
                                  setStep0Error(null);
                                  setEmail('');
                                }}
                                className="onb-btn-ghost h-[34px] px-3 text-[13px]"
                              >
                                {isAr
                                  ? 'بريد آخر'
                                  : isFr
                                  ? 'Autre e-mail'
                                  : 'Different email'}
                              </button>
                            </div>
                            {step0ResendFeedback && (
                              <p className="text-[13px] text-[var(--onb-ink-muted)]">{step0ResendFeedback}</p>
                            )}
                          </div>
                        </OnbNoticeRow>
                      )}

                      {step0Error && !step0EmailConflict && (
                        <OnbNoticeRow
                          testId="onb-step-0-error"
                          role="alert"
                          shakeKey={`${errorShakeTick}:${step0Error}`}
                        >
                          {step0Error}
                        </OnbNoticeRow>
                      )}

                      {/* Single 3-row monochrome Inset Grouped Form (fixed 156px label column, zero leading icons) */}
                      <OnbRowGroup
                        style={{ '--cascade-idx': 3, '--cascade-step': '24ms' } as React.CSSProperties}
                        className="onb-cascade-item"
                      >
                        <OnbFormRow
                          htmlFor="onb-full-name"
                          label={isAr ? 'الاسم واللقب' : isFr ? 'Nom complet' : 'Full Name'}
                        >
                          <input
                            id="onb-full-name"
                            type="text"
                            autoComplete="name"
                            value={fullName}
                            onChange={(e) => {
                              setFullName(e.target.value);
                              if (step0Error) setStep0Error(null);
                            }}
                            placeholder={isAr ? 'الاسم الكامل' : isFr ? 'Votre nom' : 'Your name'}
                            className="onb-form-input"
                          />
                        </OnbFormRow>

                        <OnbFormRow
                          htmlFor="onb-work-email"
                          label={isAr ? 'البريد الإلكتروني' : isFr ? 'E-mail' : 'Work Email'}
                          invalid={Boolean(step0EmailConflict)}
                        >
                          <input
                            id="onb-work-email"
                            type="email"
                            autoComplete="email"
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              if (step0Error) setStep0Error(null);
                              if (step0EmailConflict) setStep0EmailConflict(null);
                              if (step0EmailAuthHint) setStep0EmailAuthHint(null);
                              if (step0ResendFeedback) setStep0ResendFeedback(null);
                            }}
                            placeholder={isAr ? 'name@company.com' : 'name@company.com'}
                            className="onb-form-input"
                          />
                        </OnbFormRow>

                        <OnbFormRow
                          htmlFor="onb-signup-password"
                          label={isAr ? 'كلمة المرور' : isFr ? 'Mot de passe' : 'Password'}
                          divider={false}
                        >
                          <input
                            id="onb-signup-password"
                            type={showStep0Password ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={password}
                            onChange={(e) => {
                              setPassword(e.target.value);
                              if (step0Error) setStep0Error(null);
                            }}
                            placeholder={isAr ? '••••••••' : '••••••••'}
                            className="onb-form-input"
                          />
                          <button
                            type="button"
                            onClick={() => setShowStep0Password((v) => !v)}
                            aria-label={
                              showStep0Password
                                ? isAr ? 'إخفاء' : isFr ? 'Masquer' : 'Hide password'
                                : isAr ? 'إظهار' : isFr ? 'Afficher' : 'Show password'
                            }
                            className="shrink-0 ms-2 p-1.5 text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] transition-colors cursor-pointer"
                          >
                            {showStep0Password ? (
                              <EyeOff size={16} strokeWidth={1.6} aria-hidden="true" />
                            ) : (
                              <Eye size={16} strokeWidth={1.6} aria-hidden="true" />
                            )}
                          </button>
                        </OnbFormRow>
                      </OnbRowGroup>
                    </div>
                  </div>
                </div>

                {/* Inline Auth CTA */}
                {renderStep0BottomNavigation()}
              </div>
              )}
              </div>
            </motion.div>
          ) : (
            /* =============================================================== */
            /* STAGE 1..11: CLEAN RIGHT-SIDE CANVAS                            */
            /* =============================================================== */
            <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`stage-flow-${isPasswordStage ? 'pw' : isLanguageStage ? 'lang' : currentStep}`}
              initial={
                isReducedMotion
                  ? { opacity: 0 }
                  : {
                      opacity: 0,
                      y: stageDirection >= 0 ? 18 : -16,
                      x: stageDirection >= 0 ? (isAr ? -8 : 8) : isAr ? 6 : -6,
                    }
              }
              animate={
                isLaunchingToDashboard
                  ? isReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: -20, x: 0 }
                  : { opacity: 1, y: 0, x: 0 }
              }
              exit={
                isReducedMotion
                  ? { opacity: 0, transition: { duration: 0.08 } }
                  : {
                      opacity: 0,
                      y: stageDirection >= 0 ? -10 : 10,
                      x: stageDirection >= 0 ? (isAr ? 4 : -4) : 0,
                      transition: { duration: 0.14, ease: [0.4, 0, 1, 1] },
                    }
              }
              transition={
                isReducedMotion
                  ? { duration: 0.1 }
                  : {
                      duration: 0.36,
                      delay: justExitedAuth ? 0.18 : 0,
                      ease: [0.22, 1, 0.36, 1],
                    }
              }
              style={
                {
                  '--cascade-base': `${cascadeBaseMs}ms`,
                  '--cascade-x': stageDirection >= 0 ? (isAr ? '-6px' : '6px') : isAr ? '4px' : '-4px',
                  '--cascade-y': stageDirection >= 0 ? '18px' : '-14px',
                  '--cascade-text-y': stageDirection >= 0 ? '10px' : '-8px',
                } as React.CSSProperties
              }
              className={`mx-auto w-full ${flowMaxWidthClass} ${
                currentStep === 6 ? 'h-full min-h-0' : 'min-h-full'
              } flex-1 flex flex-col justify-start py-[clamp(4px,1.2dvh,12px)] lg:pt-[max(68px,calc(var(--onb-ball-top-y,33dvh)-var(--ob-title-cap-offset,24px)))]`}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              {/* Zone 1 + Zone 2: Mobile Brand Mark & Question Header (Desktop logo is fixed true-center of viewport) */}
              <div className="flex flex-col items-center gap-[clamp(10px,1.7dvh,18px)] shrink-0 w-full">
                <div className="flex lg:hidden flex-col items-center gap-[var(--s2,8px)] w-full max-w-[780px]">
                  <div className="flex items-center justify-center">
                    <OnboardingBrandLockup
                      variant="horizontal"
                      height={isCompactHeight ? 34 : 40}
                      stepKey={currentStep}
                      isReducedMotion={isReducedMotion}
                    />
                  </div>
                </div>
                {renderQuestionHeader(true, false, false)}
              </div>

              {/* Zone 3: Active Step Body with calm Apple spacing beneath the header */}
              <div className="w-full flex-1 min-h-0 flex flex-col justify-start mt-[clamp(24px,3.2dvh,36px)] pb-[12px]">
                <div
                  key={
                    isPasswordStage
                      ? 'step-password'
                      : isLanguageStage
                      ? 'step-language'
                      : isTailorStage
                      ? 'step-tailor'
                      : currentStep
                  }
                  className={`w-full ${currentStep === 6 ? 'h-full flex-1 min-h-0 flex flex-col' : ''}`}
                >

                  {isLanguageStage && (
                    <OnboardingLanguageStep
                      language={language}
                      onSelectLanguage={(lang) => setLanguage(lang, false)}
                    />
                  )}

                  {isPasswordStage && (
                    <div className="w-full max-w-[440px] mx-auto">
                      <OnboardingPasswordStep
                        language={language}
                        email={email}
                        showSecurityHint={false}
                        onSuccess={() => {
                          setOauthNeedsPasswordSetup(false);
                          setShowPasswordStep(false);
                          setShowLanguageStep(false);
                          triggerStageTransition(1);
                        }}
                      />
                    </div>
                  )}

                  {currentStep >= 1 && flowStepError && (
                    <div className="mb-4">
                      <OnbNoticeRow
                        testId="onb-flow-error"
                        role="alert"
                        shakeKey={`${errorShakeTick}:${flowStepError}`}
                        action={
                          flowStepDuplicateEmail && onSwitchToLogin ? (
                            <button
                              type="button"
                              onClick={() => onSwitchToLogin(email.trim() || undefined)}
                              className="onb-btn-primary h-[32px] px-3 text-[13px]"
                            >
                              {isAr
                                ? 'تسجيل الدخول'
                                : isFr
                                ? 'Se connecter'
                                : 'Sign in'}
                            </button>
                          ) : undefined
                        }
                      >
                        {flowStepError}
                      </OnbNoticeRow>
                    </div>
                  )}

              {/* ------------------------------------------------------------- */}
              {/* STEP 1: OPERATIONAL FRUSTRATION / CHALLENGE (Pure Text Rows)  */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 1 && (
                <OnbRowGroup
                  role="group"
                  style={{ '--cascade-idx': 2, '--cascade-step': '24ms' } as React.CSSProperties}
                  className="onb-cascade-item"
                >
                  {[
                    {
                      id: 'scheduling' as const,
                      title: isAr ? 'فوضى المواعيد وغياب الزبائن' : isFr ? 'Rendez-vous manqués & Agendas' : 'Chaotic Scheduling & No-Shows',
                    },
                    {
                      id: 'inventory' as const,
                      title: isAr ? 'ضياع المخزون وصعوبة الجرد' : isFr ? 'Pertes de stock & Multi-dépôts' : 'Inventory Leaks & Stockout',
                    },
                    {
                      id: 'billing_creep' as const,
                      title: isAr ? 'ساعات غير مفوترة وضياع المشاريع' : isFr ? 'Heures non facturées & Dérive' : 'Unbilled Hours & Scope Creep',
                    },
                    {
                      id: 'postal_payments' as const,
                      title: isAr ? 'تأخر التحصيل وحوالات CCP' : isFr ? 'Retards & Chèques CCP SFP 01' : 'Payment Delays & Postal CCP',
                    },
                    {
                      id: 'paper_records' as const,
                      title: isAr ? 'الملفات الورقية وقاعات الانتظار' : isFr ? "Dossiers papier & Salle d'attente" : 'Paper Files & Patient Queue',
                    },
                    {
                      id: 'commercial_invoicing' as const,
                      title: isAr ? 'الفواتير المعقدة ونزاعات الضريبة' : isFr ? 'Devis, BL & Litiges Fiscaux' : 'Complex B2B Quotes & BL',
                    },
                  ].map((item, idx, arr) => (
                    <OnbChoiceRow
                      key={item.id}
                      selected={primaryFrustration === item.id}
                      height={52}
                      divider={idx < arr.length - 1}
                      onClick={() => handleSelectFrustration(item.id)}
                    >
                      <span className="block truncate">{item.title}</span>
                    </OnbChoiceRow>
                  ))}
                </OnbRowGroup>
              )}

              {/* ------------------------------------------------------------- */}
              {/* STEP 2: STRATEGIC GOAL (Pure Text + Quiet Preview Action)     */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 2 && (
                <OnbRowGroup
                  role="group"
                  style={{ '--cascade-idx': 2, '--cascade-step': '24ms' } as React.CSSProperties}
                  className="onb-cascade-item"
                >
                  {[
                    {
                      id: 'goal_structure_processes' as const,
                      title: isAr ? 'هيكلة النشاط والعمليات اليومية' : isFr ? 'Structurer mon activité & mes flux' : 'Structuring Your Business & Workflows',
                    },
                    {
                      id: 'goal_connect_team' as const,
                      title: isAr ? 'ربط وتنسيق فريق العمل' : isFr ? 'Connecter & coordonner mon équipe' : 'Connecting & Coordinating My Team',
                    },
                    {
                      id: 'goal_secure_cashflow' as const,
                      title: isAr ? 'تأمين المقابيض والسيولة المالية' : isFr ? 'Sécuriser mes encaissements & trésorerie' : 'Securing Cashflow & Daily Revenue',
                    },
                    {
                      id: 'goal_client_retention' as const,
                      title: isAr ? 'تعزيز ولاء الزبائن والنمو' : isFr ? 'Fidéliser mes clients & croissance' : 'Customer Retention & Growth',
                    },
                  ].map((goal, idx, arr) => {
                    const isSelected = selectedGoalId === goal.id;
                    return (
                      <div
                        key={goal.id}
                        className={`relative flex items-center min-h-[56px] w-full transition-colors ${
                          isSelected ? 'bg-[var(--onb-selected)]' : 'hover:bg-[var(--onb-hover)]'
                        } ${
                          idx < arr.length - 1
                            ? 'after:content-[""] after:absolute after:inset-inline-start-[20px] after:inset-inline-end-0 after:bottom-0 after:h-px after:bg-[var(--onb-hairline)] after:pointer-events-none'
                            : ''
                        }`}
                      >
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => handleConfirmGoalAndContinue(goal.id)}
                          className="flex-1 min-w-0 min-h-[56px] ps-5 pe-3 text-start flex items-center bg-transparent border-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--onb-ink)] focus-visible:outline-offset-[-2px]"
                        >
                          <span
                            className={`text-[16px] leading-[22px] tracking-[-0.01em] text-[var(--onb-ink)] truncate ${
                              isSelected ? 'font-medium' : 'font-normal'
                            }`}
                          >
                            {goal.title}
                          </span>
                        </button>
                        <div className="flex items-center gap-3 pe-5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenGoalModal(goal.id);
                            }}
                            className="inline-flex items-center gap-0.5 text-[14px] leading-[20px] font-medium text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <span>{isAr ? 'معاينة' : isFr ? 'Aperçu' : 'Preview'}</span>
                            <ChevronRight
                              size={15}
                              strokeWidth={1.6}
                              aria-hidden="true"
                              className={isAr ? 'rotate-180' : ''}
                            />
                          </button>
                          <OnbTrailingCheck selected={isSelected} />
                        </div>
                      </div>
                    );
                  })}
                </OnbRowGroup>
              )}

              {/* ------------------------------------------------------------- */}
              {/* STEP 3: DAILY CUSTOMER & OPERATIONAL INTERACTION (Pure Rows)  */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 3 && (
                <OnbRowGroup
                  role="group"
                  style={{ '--cascade-idx': 2, '--cascade-step': '24ms' } as React.CSSProperties}
                  className="onb-cascade-item"
                >
                  {[
                    {
                      id: 'walkin_pos' as const,
                      title: isAr ? 'صندوق سريع عند المنضدة' : isFr ? 'Caisse comptoir & Scan code' : 'Walk-in Counter & Fast POS',
                    },
                    {
                      id: 'appointment_schedule' as const,
                      title: isAr ? 'حجز مسبق وتوزيع كراسي' : isFr ? 'Rendez-vous & Fauteuils' : 'Reserved Appointments',
                    },
                    {
                      id: 'membership_turnstile' as const,
                      title: isAr ? 'اشتراكات دورية وبوابات NFC' : isFr ? 'Abonnements & Accès NFC' : 'Memberships & Turnstiles',
                    },
                    {
                      id: 'project_deliverables' as const,
                      title: isAr ? 'عقود خدمات ومراحل عمل BAT' : isFr ? 'Projets, BAT & Livrables' : 'Retainers & Deliverables',
                    },
                    {
                      id: 'patient_queue' as const,
                      title: isAr ? 'استشارات طبية وفرز المرضى' : isFr ? 'Consultations & Triage' : 'Medical Queue & Patients',
                    },
                    {
                      id: 'wholesale_dispatch' as const,
                      title: isAr ? 'طلبيات جملة وشاحنات نقل' : isFr ? 'Commerce de gros & Livraisons' : 'Wholesale Orders & COD',
                    },
                  ].map((item, idx, arr) => (
                    <OnbChoiceRow
                      key={item.id}
                      selected={dailyWorkflow === item.id}
                      height={52}
                      divider={idx < arr.length - 1}
                      onClick={() => handleSelectWorkflow(item.id)}
                    >
                      <span className="block truncate">{item.title}</span>
                    </OnbChoiceRow>
                  ))}
                </OnbRowGroup>
              )}

              {/* ------------------------------------------------------------- */}
              {/* STEP 4: BUSINESS SIZE & HEADCOUNT (Pure Text + Tabular Range) */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 4 && (() => {
                const langKey = (isAr ? 'ar' : isFr ? 'fr' : 'en') as 'en' | 'fr' | 'ar';
                const tiers = [
                  { id: 'solo' as const, tier: BUSINESS_SIZE_TIERS[0] },
                  { id: 'small' as const, tier: BUSINESS_SIZE_TIERS[1] },
                  { id: 'mid' as const, tier: BUSINESS_SIZE_TIERS[2] },
                  { id: 'large' as const, tier: BUSINESS_SIZE_TIERS[3] },
                ];
                return (
                  <OnbRowGroup
                    role="group"
                    style={{ '--cascade-idx': 2, '--cascade-step': '24ms' } as React.CSSProperties}
                    className="onb-cascade-item"
                  >
                    {tiers.map(({ id, tier }, idx) => (
                      <OnbChoiceRow
                        key={id}
                        data-testid={`onb-size-${id}`}
                        selected={teamScale === id}
                        height={56}
                        divider={idx < tiers.length - 1}
                        onMouseEnter={() => setHoveredTeamScale(id)}
                        onFocus={() => setHoveredTeamScale(id)}
                        onMouseLeave={() => setHoveredTeamScale(null)}
                        onClick={() => handleSelectTeamScale(id)}
                        trailing={
                          <span className="tabular-nums text-[15px] text-[var(--onb-ink-muted)]">
                            {tier.headcountRange[langKey]}
                          </span>
                        }
                      >
                        <span className="block truncate">{tier.label[langKey]}</span>
                      </OnbChoiceRow>
                    ))}
                  </OnbRowGroup>
                );
              })()}

              {/* ------------------------------------------------------------- */}
              {/* STEP 5: PRIMARY PAYMENT & SETTLEMENT FLOW (Pure Text Rows)    */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 5 && (
                <OnbRowGroup
                  role="group"
                  style={{ '--cascade-idx': 2, '--cascade-step': '24ms' } as React.CSSProperties}
                  className="onb-cascade-item"
                >
                  {[
                    {
                      id: 'pos_cash' as const,
                      title: isAr ? 'نقداً وبريدي موب بالصندوق' : isFr ? 'Espèces & BaridiMob au comptoir' : 'Instant Cash & BaridiMob',
                    },
                    {
                      id: 'b2b_tva' as const,
                      title: isAr ? 'فواتير رسمية B2B مع الضريبة' : isFr ? 'Factures B2B (TVA & Timbre)' : 'Official B2B Invoices & TVA',
                    },
                    {
                      id: 'ccp_postal' as const,
                      title: isAr ? 'حوالات بريدية CCP وصكوك SFP 01' : isFr ? 'Virements CCP & Mandats SFP 01' : 'Postal CCP & SFP 01 Slips',
                    },
                    {
                      id: 'recurring_retainer' as const,
                      title: isAr ? 'أقساط، ودائع ضمان واشتراكات' : isFr ? 'Acomptes, Cautions & Forfaits' : 'Installments & Escrows',
                    },
                  ].map((item, idx, arr) => (
                    <OnbChoiceRow
                      key={item.id}
                      selected={settlementStyle === item.id}
                      height={56}
                      divider={idx < arr.length - 1}
                      onClick={() => handleSelectSettlement(item.id)}
                    >
                      <span className="block truncate">{item.title}</span>
                    </OnbChoiceRow>
                  ))}
                </OnbRowGroup>
              )}

              {/* ------------------------------------------------------------- */}
              {/* STEP 6: TRADE SEARCH (Single Container + Unfolding Match Rows)*/}
              {/* ------------------------------------------------------------- */}
              {currentStep === 6 && (
                <OnbRowGroup
                  style={{ '--cascade-idx': 2, '--cascade-step': '24ms' } as React.CSSProperties}
                  className="onb-cascade-item"
                >
                  <div
                    className={`relative flex items-center gap-3 min-h-[56px] px-5 ${
                      catalogSearchQuery.trim().length > 0
                        ? 'after:content-[""] after:absolute after:inset-inline-start-[20px] after:inset-inline-end-0 after:bottom-0 after:h-px after:bg-[var(--onb-hairline)] after:pointer-events-none'
                        : ''
                    }`}
                  >
                    <Search
                      size={16}
                      strokeWidth={1.6}
                      aria-hidden="true"
                      className="text-[var(--onb-ink-muted)] shrink-0"
                    />
                    <input
                      type="text"
                      value={catalogSearchQuery}
                      onChange={(e) => {
                        setCatalogSearchQuery(e.target.value);
                        if (flowStepError) setFlowStepError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && catalogSearchQuery.trim()) {
                          e.preventDefault();
                          const query = catalogSearchQuery.trim();
                          const bestMatch = topTradeMatches[0];
                          if (bestMatch) {
                            handleSelectTrade(bestMatch);
                          } else {
                            handleSelectTrade({
                              id: `custom_${Date.now()}`,
                              category: 'project_milestone',
                              name: { fr: query, ar: query, en: query },
                              badge: { fr: 'Sur mesure', ar: 'مخصص', en: 'Custom' },
                              keywords: [query.toLowerCase()],
                            });
                          }
                        }
                      }}
                      placeholder={
                        isAr
                          ? 'ابحث عن نشاطك...'
                          : isFr
                          ? 'Rechercher votre métier…'
                          : 'Search your trade…'
                      }
                      className="onb-form-input"
                    />
                    {catalogSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setCatalogSearchQuery('')}
                        aria-label={isAr ? 'مسح' : isFr ? 'Effacer' : 'Clear'}
                        className="p-1 text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] transition-colors cursor-pointer shrink-0"
                      >
                        <X size={14} strokeWidth={1.8} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {catalogSearchQuery.trim().length > 0 && (
                    topTradeMatches.length > 0 ? (
                      topTradeMatches.map((trade, idx, arr) => {
                        const isSelected = selectedTradeId === trade.id;
                        const title = isAr ? trade.name.ar : isFr ? trade.name.fr : trade.name.en;
                        return (
                          <OnbChoiceRow
                            key={trade.id}
                            data-trade-id={trade.id}
                            selected={isSelected}
                            height={52}
                            divider={idx < arr.length - 1}
                            onClick={() => handleSelectTrade(trade)}
                          >
                            <span className="block truncate">{title}</span>
                          </OnbChoiceRow>
                        );
                      })
                    ) : (
                      <OnbChoiceRow
                        selected={false}
                        height={52}
                        divider={false}
                        onClick={() => {
                          const query = catalogSearchQuery.trim();
                          handleSelectTrade({
                            id: `custom_${Date.now()}`,
                            category: 'project_milestone',
                            name: { fr: query, ar: query, en: query },
                            badge: { fr: 'Sur mesure', ar: 'مخصص', en: 'Custom' },
                            keywords: [query.toLowerCase()],
                          });
                        }}
                      >
                        <span className="block truncate">{catalogSearchQuery.trim()}</span>
                      </OnbChoiceRow>
                    )
                  )}
                </OnbRowGroup>
              )}

              {/* ------------------------------------------------------------- */}
              {/* STEP 7: REFERRAL SOURCE (Unified 2-Col Pure Text Hairlines)   */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 7 && (
                <OnbRowGroup
                  twoColumn
                  role="group"
                  style={{ '--cascade-idx': 2, '--cascade-step': '24ms' } as React.CSSProperties}
                  className="onb-cascade-item"
                >
                  {REFERRAL_SOURCES.map((src) => {
                    const isSelected = referralSource === src.id;
                    const label = isAr ? src.labelAr : isFr ? src.labelFr : src.labelEn;
                    const SrcIcon = src.icon;
                    return (
                      <OnbChoiceRow
                        key={src.id}
                        data-referral-id={src.id}
                        selected={isSelected}
                        height={52}
                        divider
                        leadingIcon={<SrcIcon size={17} strokeWidth={1.6} aria-hidden={true} />}
                        onClick={() => handleSelectReferral(src.id)}
                      >
                        <span className="block truncate text-[15px]">{label}</span>
                      </OnbChoiceRow>
                    );
                  })}
                </OnbRowGroup>
              )}

              {/* ------------------------------------------------------------- */}
              {/* STAGE 08: OBLIGATORY — 16 CATEGORY CARDS + ILLUSTRATED MODAL  */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 8 && !isTailorStage && (
                <OnbRowGroup
                  twoColumn
                  testId="onb-categories-group"
                  style={{ '--cascade-idx': 3, '--cascade-step': '24ms' } as React.CSSProperties}
                  className="onb-cascade-item"
                >
                  {orderedStep8Categories.map((cat) => {
                    const isSelected = manualCategoryOverride === cat;
                    const isRecommended = hasDiscoveryCategorySignal && derivedCategory === cat;
                    const sector = CATEGORY_SECTOR_CONTEXT[cat];
                    const SimpleIcon = CATEGORY_SIMPLE_ICONS[cat] || Briefcase;

                    const handleOpenCategory = () => {
                      setManualCategoryOverride(cat);
                      setFlowStepError(null);
                      setActiveDetailsCategory(cat);
                    };

                    return (
                      <OnbChoiceRow
                        key={cat}
                        height={56}
                        selected={isSelected}
                        hideCheckSlot
                        data-testid={`onb-cat-card-${cat}`}
                        onPointerEnter={() => preloadCategoryShowcasePhoto(cat)}
                        onFocus={() => preloadCategoryShowcasePhoto(cat)}
                        onClick={handleOpenCategory}
                        leadingIcon={<SimpleIcon size={17} strokeWidth={1.5} aria-hidden={true} />}
                        trailing={
                          <span className="inline-flex items-center gap-2 shrink-0">
                            {!isSelected && isRecommended && (
                              <span
                                data-testid={`cat-suggested-${cat}`}
                                className="text-[13px] leading-[18px] font-normal text-[var(--onb-ink-muted)]"
                              >
                                {isAr ? 'مقترح' : isFr ? 'Suggéré' : 'Suggested'}
                              </span>
                            )}
                            {isSelected ? (
                              <OnbTrailingCheck selected={true} />
                            ) : (
                              <span
                                aria-hidden="true"
                                className="inline-flex items-center justify-center w-[18px] h-[18px] shrink-0 text-[var(--onb-ink-muted)]"
                              >
                                <ChevronRight size={15} strokeWidth={1.6} className="rtl:rotate-180" />
                              </span>
                            )}
                          </span>
                        }
                      >
                        <span className="block truncate">
                          {sector.title[language] || sector.title.en}
                        </span>
                      </OnbChoiceRow>
                    );
                  })}
                </OnbRowGroup>
              )}

              {isTailorStage && (
                <OnboardingTailorStep
                  category={activeCategory}
                  answers={effectiveTailorAnswers}
                  plan={tailorPlan}
                  language={language}
                  onChangeAnswers={setTailorAnswers}
                  onResetRecommended={() =>
                    setTailorAnswers(
                      buildDefaultTailoringAnswers(activeCategory, {
                        selectedTradeId,
                        teamScale,
                        dailyWorkflow,
                        settlementStyle,
                        primaryFrustration,
                        selectedGoalId,
                      })
                    )
                  }
                />
              )}

              {/* ------------------------------------------------------------- */}
              {/* STAGE 09: OBLIGATORY — BUSINESS INFO FORM (ZERO TVA)          */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 9 && (
                <div className="flex flex-col gap-3 w-full max-w-[520px] mx-auto">
                  {stage9Error && (
                    <OnbNoticeRow
                      testId="onb-step-9-error"
                      shakeKey={`${errorShakeTick}:${stage9Error}`}
                    >
                      {stage9Error}
                    </OnbNoticeRow>
                  )}

                  <OnbRowGroup
                    testId="onb-business-form"
                    shakeKey={stage9Error ? `${errorShakeTick}:${stage9Error}` : undefined}
                    style={{ '--cascade-idx': 3, '--cascade-step': '32ms' } as React.CSSProperties}
                    className="onb-cascade-item"
                  >
                    <OnbFormRow
                      htmlFor="onb-business-name"
                      label={isAr ? 'اسم المؤسسة' : isFr ? "Nom de l'entreprise" : 'Business name'}
                      invalid={Boolean(stage9Error && !workspaceName.trim())}
                    >
                      <input
                        id="onb-business-name"
                        name="workspaceName"
                        type="text"
                        autoComplete="organization"
                        value={workspaceName}
                        onChange={(e) => {
                          setWorkspaceName(e.target.value);
                          if (stage9Error) setStage9Error(null);
                        }}
                        placeholder={isAr ? 'مثال: دار الأطلس' : isFr ? 'Ex. Atelier Atlas' : 'e.g. Atlas Studio'}
                        className="onb-form-input"
                      />
                    </OnbFormRow>

                    <OnbFormRow
                      htmlFor="onb-business-phone"
                      label={isAr ? 'رقم الهاتف' : isFr ? 'Téléphone' : 'Phone'}
                      invalid={Boolean(stage9Error && !phone.trim())}
                    >
                      <input
                        id="onb-business-phone"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        dir="ltr"
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          if (stage9Error) setStage9Error(null);
                        }}
                        placeholder="+213 550 00 00 00"
                        className="onb-form-input tabular-nums"
                      />
                    </OnbFormRow>

                    <OnbFormRow
                      htmlFor="onb-business-address"
                      label={isAr ? 'العنوان' : isFr ? 'Adresse' : 'Address'}
                    >
                      <input
                        id="onb-business-address"
                        name="branchAddress"
                        type="text"
                        autoComplete="street-address"
                        value={branchAddress}
                        onChange={(e) => setBranchAddress(e.target.value)}
                        placeholder={isAr ? 'الشارع، الحي، المدينة' : isFr ? 'Rue, quartier, ville' : 'Street, district, city'}
                        className="onb-form-input"
                      />
                    </OnbFormRow>

                    <OnbFormRow
                      htmlFor="onb-business-wilaya"
                      label={isAr ? 'الولاية' : 'Wilaya'}
                      divider={false}
                    >
                      <OnbSelect
                        id="onb-business-wilaya"
                        name="wilayaCode"
                        value={wilayaCode}
                        options={wilayaOptions.map((opt) => ({
                          value: String(opt.value),
                          label: opt.label,
                        }))}
                        onChange={setWilayaCode}
                        placeholder={isAr ? 'اختر الولاية' : isFr ? 'Choisir une wilaya' : 'Select wilaya'}
                        searchPlaceholder={isAr ? 'ابحث عن ولاية…' : isFr ? 'Rechercher une wilaya…' : 'Search wilaya…'}
                        emptyText={isAr ? 'لا توجد نتائج' : isFr ? 'Aucun résultat' : 'No matches'}
                        dir={isAr ? 'rtl' : 'ltr'}
                        searchable
                      />
                    </OnbFormRow>
                  </OnbRowGroup>
                </div>
              )}

              {/* ------------------------------------------------------------- */}
              {/* STAGE 10: OBLIGATORY — FORFAIT PARITY + 14D TRIAL + FREE WEB   */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 10 && (() => {
                const activeCurrency = LICENSING_CONFIG.defaultCurrency;
                const supportContact = getLicensingSupportContact();
                const matrixRows = buildPaywallComparisonMatrix(language, activeCurrency);
                const faqItems = buildPaywallFaqs(activeCurrency);
                const activeSampleKey = getCycleSampleVoucherCode(selectedPlanTier, selectedBillingCycle);

                const buildOrderSummary = (tierKey: PaidTierKey, cycle: BillingCycleKey) => {
                  const spec = TIER_CATALOG_SPECS[tierKey];
                  const tierSavings = getTierCycleSavings(tierKey);
                  const effectiveCycle: BillingCycleKey =
                    spec.lifetimeDzd === null && cycle === 'lifetime' ? 'yearly' : cycle;
                  const price =
                    effectiveCycle === 'monthly'
                      ? spec.monthlyDzd
                      : effectiveCycle === 'yearly'
                      ? spec.yearlyDzd
                      : spec.lifetimeDzd ?? spec.yearlyDzd;
                  const cycleLabel =
                    effectiveCycle === 'monthly'
                      ? isAr ? 'شهري' : isFr ? 'Mensuel' : 'Monthly'
                      : effectiveCycle === 'yearly'
                      ? isAr
                        ? `سنوي (${tierSavings.annualFreeMonths} أشهر مجاناً)`
                        : isFr
                        ? `Annuel (${tierSavings.annualFreeMonths} mois offerts)`
                        : `Annual (${tierSavings.annualFreeMonths} months free)`
                      : isAr
                      ? 'مدى الحياة (محدود السقف)'
                      : isFr
                      ? 'Perpétuel (plafonné)'
                      : 'Lifetime (Capped)';
                  const businessLabel = workspaceName.trim() || 'Workspace';
                  const accountLabel = email.trim() || 'Owner';
                  return `Atrium OS License Request | Plan: ${spec.name} | Cycle: ${cycleLabel} | Price: ${formatLicensingAmount(
                    price,
                    'en',
                    activeCurrency
                  )} | Business: ${businessLabel} | Account: ${accountLabel}`;
                };

                const handleCopyOrderSummary = (tierKey: PaidTierKey, cycle: BillingCycleKey) => {
                  const text = buildOrderSummary(tierKey, cycle);
                  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                    void navigator.clipboard.writeText(text);
                  }
                  setCopiedOrderTier(tierKey);
                  window.setTimeout(() => {
                    setCopiedOrderTier((prev) => (prev === tierKey ? null : prev));
                  }, 2500);
                };

                const cycleOptions: Array<{ id: BillingCycleKey; label: string }> = [
                  { id: 'monthly', label: isAr ? 'شهري' : isFr ? 'Mensuel' : 'Monthly' },
                  { id: 'yearly', label: isAr ? 'سنوي' : isFr ? 'Annuel' : 'Annual' },
                  { id: 'lifetime', label: isAr ? 'مدى الحياة' : isFr ? 'Perpétuel' : 'Lifetime' },
                ];

                return (
                  <div
                    data-testid="onb-forfait-step"
                    className="flex flex-col gap-5 w-full max-w-[720px] mx-auto pb-2"
                  >
                    {/* Top Row: Monochrome Segmented Cycle Control & License Key Ghost Toggle */}
                    <div
                      style={{ '--cascade-idx': 3, '--cascade-step': '28ms' } as React.CSSProperties}
                      className="onb-cascade-item flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="onb-seg" role="group" aria-label={isAr ? 'دورة الفوترة' : isFr ? 'Facturation' : 'Billing cycle'}>
                        {cycleOptions.map((c) => {
                          const active = selectedBillingCycle === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              data-testid={`onb-cycle-${c.id}`}
                              aria-pressed={active}
                              onClick={() => setSelectedBillingCycle(c.id)}
                              className={`onb-seg-btn ${active ? 'is-active' : ''}`}
                            >
                              {c.label}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        data-testid="onb-toggle-license-key"
                        aria-expanded={showLicenseKeyPanel}
                        onClick={() => setShowLicenseKeyPanel((v) => !v)}
                        className="onb-btn-ghost"
                      >
                        {isAr ? 'مفتاح ترخيص' : isFr ? 'Clé de licence' : 'License key'}
                      </button>
                    </div>

                    {/* Optional Inline License Key Group */}
                    {showLicenseKeyPanel && (
                      <OnbRowGroup testId="onb-license-key-group">
                        <OnbFormRow
                          htmlFor="onb-license-key-input"
                          label={isAr ? 'مفتاح الترخيص' : isFr ? 'Clé de licence' : 'License key'}
                          divider={false}
                        >
                          <div className="flex items-center gap-2 w-full">
                            <input
                              id="onb-license-key-input"
                              type="text"
                              dir="ltr"
                              value={licenseKeyInput}
                              onChange={(e) => {
                                setLicenseKeyInput(e.target.value);
                                if (licenseKeyError) setLicenseKeyError(null);
                              }}
                              placeholder={activeSampleKey}
                              className="onb-form-input font-mono text-[14px]"
                            />
                            <button
                              type="button"
                              onClick={handleApplyLicenseKey}
                              className="onb-btn-primary !h-[34px] !px-4 !text-[14px] shrink-0"
                            >
                              {isAr ? 'تفعيل' : isFr ? 'Valider' : 'Verify'}
                            </button>
                          </div>
                        </OnbFormRow>
                      </OnbRowGroup>
                    )}

                    {licenseKeyError && (
                      <OnbNoticeRow>{licenseKeyError}</OnbNoticeRow>
                    )}

                    {appliedVoucherCode && appliedVoucherTier && (
                      <OnbNoticeRow
                        role="status"
                        action={
                          <button
                            type="button"
                            onClick={() => {
                              setAppliedVoucherCode(undefined);
                              setAppliedVoucherTier(null);
                              setAppliedVoucherCycle(null);
                            }}
                            className="text-[13px] font-medium text-[var(--onb-ink)] underline underline-offset-2 cursor-pointer"
                          >
                            {isAr ? 'إلغاء' : isFr ? 'Retirer' : 'Remove'}
                          </button>
                        }
                      >
                        {isAr
                          ? `مفتاح ${TIER_CATALOG_SPECS[appliedVoucherTier].name} جاهز للتفعيل`
                          : isFr
                          ? `Licence ${TIER_CATALOG_SPECS[appliedVoucherTier].name} prête`
                          : `${TIER_CATALOG_SPECS[appliedVoucherTier].name} license ready`}
                      </OnbNoticeRow>
                    )}

                    {/* 4-Row Unified 68px Plan Group */}
                    <OnbRowGroup
                      testId="onb-forfait-group"
                      style={{ '--cascade-idx': 4, '--cascade-step': '28ms' } as React.CSSProperties}
                      className="onb-cascade-item"
                    >
                      {PAID_TIER_ORDER.map((tierKey) => {
                        const spec = TIER_CATALOG_SPECS[tierKey];
                        const isSelected = selectedPlanTier === tierKey;
                        const isScaleOnLifetime = tierKey === 'scale' && selectedBillingCycle === 'lifetime';
                        const effectiveCycleForCard: BillingCycleKey = isScaleOnLifetime
                          ? 'yearly'
                          : selectedBillingCycle;
                        const activeAmount =
                          selectedBillingCycle === 'monthly'
                            ? spec.monthlyDzd
                            : selectedBillingCycle === 'yearly'
                            ? spec.yearlyDzd
                            : spec.lifetimeDzd;
                        const isAskOpen = askLicenseTier === tierKey;
                        const isCopied = copiedOrderTier === tierKey;
                        const tierSampleKey = getCycleSampleVoucherCode(tierKey, effectiveCycleForCard);

                        const quotaText = isAr
                          ? `${spec.maxBusinesses} منشآت · ${spec.maxBranches} فروع · ${spec.maxUsers} مستخدم`
                          : isFr
                          ? `${spec.maxBusinesses} org · ${spec.maxBranches} succ. · ${spec.maxUsers} util.`
                          : `${spec.maxBusinesses} org · ${spec.maxBranches} branch · ${spec.maxUsers} users`;

                        const cycleUnit =
                          selectedBillingCycle === 'monthly'
                            ? isAr ? '/ شهر' : isFr ? '/ mois' : '/ mo'
                            : selectedBillingCycle === 'yearly'
                            ? isAr ? '/ سنة' : isFr ? '/ an' : '/ yr'
                            : isAr ? 'دفعة واحدة' : isFr ? 'unique' : 'one-time';

                        return (
                          <div
                            key={tierKey}
                            className="border-b border-[var(--onb-hairline)] last:border-b-0"
                          >
                            <OnbChoiceRow
                              height={68}
                              divider={false}
                              selected={isSelected}
                              data-testid={`onb-forfait-card-${tierKey}`}
                              onClick={() => {
                                setSelectedPlanTier(tierKey);
                                if (appliedVoucherTier && appliedVoucherTier !== tierKey) {
                                  setAppliedVoucherCode(undefined);
                                  setAppliedVoucherTier(null);
                                  setAppliedVoucherCycle(null);
                                }
                              }}
                              trailing={
                                <span className="flex flex-col items-end tabular-nums leading-tight">
                                  {activeAmount !== null ? (
                                    <>
                                      <span className="text-[16px] font-medium text-[var(--onb-ink)] whitespace-nowrap">
                                        <RollingDigits value={formatLicensingAmount(activeAmount, language, activeCurrency)} />
                                      </span>
                                      <span className="text-[13px] font-normal text-[var(--onb-ink-muted)] whitespace-nowrap">
                                        {cycleUnit}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <span className="text-[15px] font-medium text-[var(--onb-ink)] whitespace-nowrap">
                                        <RollingDigits value={formatLicensingAmount(spec.yearlyDzd, language, activeCurrency)} />
                                      </span>
                                      <span className="text-[13px] font-normal text-[var(--onb-ink-muted)] whitespace-nowrap">
                                        {isAr ? 'سنوي فقط' : isFr ? 'Annuel seul.' : 'Annual only'}
                                      </span>
                                    </>
                                  )}
                                </span>
                              }
                            >
                              <span className="flex flex-col gap-0.5 min-w-0">
                                <span className="text-[16px] leading-[22px] text-[var(--onb-ink)] truncate">
                                  {spec.name}
                                </span>
                                <span
                                  data-testid={`onb-forfait-quotas-${tierKey}`}
                                  className="text-[13px] leading-[18px] font-normal text-[var(--onb-ink-muted)] tabular-nums truncate"
                                >
                                  {quotaText}
                                </span>
                              </span>
                            </OnbChoiceRow>

                            {(isSelected || isAskOpen) && (
                              <div className="px-[20px] pb-3 -mt-1 flex flex-col gap-2.5">
                                <button
                                  type="button"
                                  data-testid={`onb-ask-key-${tierKey}`}
                                  aria-expanded={isAskOpen}
                                  onClick={() => setAskLicenseTier((prev) => (prev === tierKey ? null : tierKey))}
                                  className="inline-flex items-center gap-1.5 w-fit text-[13px] leading-[18px] font-medium text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] transition-colors cursor-pointer"
                                >
                                  <span>
                                    {isAr ? 'طلب مفتاح ترخيص' : isFr ? 'Demander une clé de licence' : 'Request a license key'}
                                  </span>
                                  <ChevronDown
                                    size={13}
                                    strokeWidth={1.6}
                                    aria-hidden="true"
                                    className={`transition-transform duration-150 ${isAskOpen ? 'rotate-180' : 'rotate-0'}`}
                                  />
                                </button>

                                {isAskOpen && (
                                  <div
                                    data-testid={`onb-ask-key-panel-${tierKey}`}
                                    className="pt-2.5 border-t border-[var(--onb-hairline)] flex flex-col gap-2.5"
                                  >
                                    <div className="flex flex-col gap-1">
                                      <span dir="ltr" className="font-mono text-[12px] text-[var(--onb-ink-muted)] tabular-nums truncate">
                                        {tierSampleKey}
                                      </span>
                                      <span className="text-[13px] leading-[18px] text-[var(--onb-ink-muted)]">
                                        {LICENSING_CONFIG.acceptedRailsDetails[language]}
                                      </span>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                      {supportContact.whatsappDigits && (
                                        <a
                                          href={`https://wa.me/${supportContact.whatsappDigits}?text=${encodeURIComponent(
                                            buildOrderSummary(tierKey, effectiveCycleForCard)
                                          )}`}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="onb-btn-primary !h-[34px] !px-3.5 !text-[13px]"
                                        >
                                          <MessageCircle size={14} strokeWidth={1.6} aria-hidden="true" />
                                          <span>WhatsApp</span>
                                        </a>
                                      )}

                                      {supportContact.phoneHref ? (
                                        <a
                                          href={supportContact.phoneHref}
                                          className="onb-btn-secondary !h-[34px] !px-3.5 !text-[13px]"
                                        >
                                          <Phone size={13} strokeWidth={1.6} aria-hidden="true" />
                                          <span>{isAr ? 'اتصال' : isFr ? 'Appeler' : 'Call'}</span>
                                        </a>
                                      ) : supportContact.email ? (
                                        <a
                                          href={`mailto:${supportContact.email}?subject=${encodeURIComponent(
                                            `Atrium ${spec.name} License`
                                          )}&body=${encodeURIComponent(
                                            buildOrderSummary(tierKey, effectiveCycleForCard)
                                          )}`}
                                          className="onb-btn-secondary !h-[34px] !px-3.5 !text-[13px]"
                                        >
                                          <Mail size={13} strokeWidth={1.6} aria-hidden="true" />
                                          <span>{isAr ? 'بريد' : isFr ? 'E-mail' : 'Email'}</span>
                                        </a>
                                      ) : null}

                                      <button
                                        type="button"
                                        onClick={() => handleCopyOrderSummary(tierKey, effectiveCycleForCard)}
                                        className="onb-btn-secondary !h-[34px] !px-3.5 !text-[13px]"
                                      >
                                        {isCopied ? (
                                          <Check size={13} strokeWidth={1.8} aria-hidden="true" />
                                        ) : (
                                          <Copy size={13} strokeWidth={1.6} aria-hidden="true" />
                                        )}
                                        <span>
                                          {isCopied
                                            ? isAr ? 'تم النسخ' : isFr ? 'Copié' : 'Copied'
                                            : isAr ? 'نسخ' : isFr ? 'Copier' : 'Copy'}
                                        </span>
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </OnbRowGroup>

                    {/* Single 52px Free Trial Row */}
                    <OnbRowGroup
                      testId="onb-free-trial-bar"
                      style={{ '--cascade-idx': 5, '--cascade-step': '28ms' } as React.CSSProperties}
                      className="onb-cascade-item"
                    >
                      <div className="min-h-[52px] px-[20px] py-2.5 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-[15px] leading-[21px] font-medium text-[var(--onb-ink)]">
                          {isAr
                            ? 'تجربة مجانية 14 يوماً بدون بطاقة'
                            : isFr
                            ? 'Essai gratuit 14 jours sans carte'
                            : '14-day free trial, no card required'}
                        </span>
                        <button
                          type="button"
                          data-testid="onb-free-trial-cta"
                          onClick={() => commitForfaitSelectionAndContinue(true)}
                          className="onb-btn-primary !h-[34px] !px-4 !text-[14px] shrink-0"
                        >
                          {isAr
                            ? 'ابدأ التجربة'
                            : isFr
                            ? 'Commencer'
                            : 'Start trial'}
                        </button>
                      </div>
                    </OnbRowGroup>

                    {/* Monochrome Comparison Matrix */}
                    <section
                      aria-labelledby="onb-forfait-matrix-heading"
                      data-testid="onb-forfait-matrix"
                      style={{ '--cascade-idx': 6, '--cascade-step': '28ms' } as React.CSSProperties}
                      className="onb-cascade-item flex flex-col gap-2"
                    >
                      <h3
                        id="onb-forfait-matrix-heading"
                        className="px-1 text-[14px] leading-[20px] font-medium text-[var(--onb-ink-muted)]"
                      >
                        {isAr ? 'مقارنة الباقات' : isFr ? 'Comparatif' : 'Compare plans'}
                      </h3>
                      <OnbRowGroup>
                        <div className="overflow-x-auto">
                          <table className="w-full text-start border-collapse text-[14px] leading-[20px] tabular-nums">
                            <thead>
                              <tr className="border-b border-[var(--onb-hairline)] bg-[rgba(20,17,15,0.025)]">
                                <th className="py-2.5 px-[20px] text-start font-medium text-[var(--onb-ink-muted)] min-w-[170px]">
                                  {isAr ? 'الميزة' : isFr ? 'Fonctionnalité' : 'Feature'}
                                </th>
                                {PAID_TIER_ORDER.map((tierKey) => {
                                  const spec = TIER_CATALOG_SPECS[tierKey];
                                  const isActiveCol = selectedPlanTier === tierKey;
                                  return (
                                    <th
                                      key={tierKey}
                                      className={`py-2.5 px-3 text-start whitespace-nowrap min-w-[104px] ${
                                        isActiveCol
                                          ? 'font-semibold text-[var(--onb-ink)]'
                                          : 'font-medium text-[var(--onb-ink-muted)]'
                                      }`}
                                    >
                                      {spec.name}
                                    </th>
                                  );
                                })}
                              </tr>
                            </thead>
                            <tbody>
                              {matrixRows.map((row) => (
                                <tr
                                  key={row.key}
                                  className="border-b last:border-b-0 border-[var(--onb-hairline)]"
                                >
                                  <td className="py-2.5 px-[20px] font-normal text-[var(--onb-ink)]">
                                    {row.label[language] || row.label.en}
                                  </td>
                                  {PAID_TIER_ORDER.map((tierKey) => {
                                    const val = row.values[tierKey];
                                    const isDash = val === '—';
                                    const isActiveCol = selectedPlanTier === tierKey;
                                    return (
                                      <td
                                        key={tierKey}
                                        className={`py-2.5 px-3 ${
                                          isDash
                                            ? 'text-[var(--onb-ink-subtle)]'
                                            : isActiveCol
                                            ? 'font-medium text-[var(--onb-ink)]'
                                            : 'font-normal text-[var(--onb-ink-muted)]'
                                        }`}
                                      >
                                        {isDash ? (
                                          <Minus size={14} strokeWidth={1.6} aria-hidden="true" />
                                        ) : (
                                          val
                                        )}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </OnbRowGroup>
                    </section>

                    {/* Monochrome Grouped FAQ Accordion */}
                    <section
                      aria-labelledby="onb-forfait-faq-heading"
                      data-testid="onb-forfait-faq"
                      style={{ '--cascade-idx': 7, '--cascade-step': '28ms' } as React.CSSProperties}
                      className="onb-cascade-item flex flex-col gap-2 w-full"
                    >
                      <h3
                        id="onb-forfait-faq-heading"
                        className="px-1 text-[14px] leading-[20px] font-medium text-[var(--onb-ink-muted)]"
                      >
                        {isAr ? 'الأسئلة الشائعة' : isFr ? 'Questions fréquentes' : 'FAQ'}
                      </h3>
                      <OnbRowGroup>
                        {faqItems.map((faq) => {
                          const isOpen = openFaqId === faq.id;
                          return (
                            <div
                              key={faq.id}
                              className="border-b border-[var(--onb-hairline)] last:border-b-0"
                            >
                              <button
                                type="button"
                                data-testid={`onb-faq-item-${faq.id}`}
                                aria-expanded={isOpen}
                                onClick={() => setOpenFaqId((prev) => (prev === faq.id ? null : faq.id))}
                                className="w-full min-h-[52px] px-[20px] py-3 text-start flex items-center justify-between gap-3 cursor-pointer hover:bg-[var(--onb-hover)] transition-colors"
                              >
                                <span className="text-[15px] leading-[21px] font-medium text-[var(--onb-ink)]">
                                  {faq.question[language] || faq.question.en}
                                </span>
                                <ChevronDown
                                  size={15}
                                  strokeWidth={1.6}
                                  aria-hidden="true"
                                  className={`shrink-0 text-[var(--onb-ink-muted)] transition-transform duration-150 ${
                                    isOpen ? 'rotate-180' : 'rotate-0'
                                  }`}
                                />
                              </button>
                              <div
                                className={`grid transition-[grid-template-rows,opacity] duration-150 ease-out ${
                                  isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                                }`}
                              >
                                <div className="overflow-hidden">
                                  <p className="px-[20px] pb-3.5 text-[14px] leading-[21px] text-[var(--onb-ink-muted)]">
                                    {faq.answer[language] || faq.answer.en}
                                  </p>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </OnbRowGroup>
                    </section>
                  </div>
                );
              })()}

              {/* ------------------------------------------------------------- */}
              {/* STAGE 11: OBLIGATORY — CELEBRATORY GREETING & LAUNCH CTA      */}
              {/* ------------------------------------------------------------- */}
              {currentStep === 11 && (() => {
                const selectedWilayaLabel =
                  wilayaOptions.find((w) => w.value === wilayaCode)?.label || wilayaCode;
                const selectedTierSpec =
                  TIER_CATALOG_SPECS[
                    selectedPlanLaunch.planTier === 'free' ? 'essential' : selectedPlanLaunch.planTier
                  ];
                const launchPlanSummary = selectedPlanLaunch.voucherCode
                  ? isAr
                    ? `ترخيص ${selectedTierSpec.name} مفعل`
                    : isFr
                    ? `Licence ${selectedTierSpec.name} prête`
                    : `${selectedTierSpec.name} License Ready`
                  : isAr
                  ? 'تجربة مجانية 14 يوماً'
                  : isFr
                  ? 'Essai gratuit 14 jours'
                  : '14-day Free Trial';

                const coreModulesCount = (CORE_MODULE_DEFS_BY_CATEGORY[activeCategory] || []).length;
                const configurableModules = getConfigurableModulesForCategory(activeCategory);
                const unlockedModulesCount =
                  coreModulesCount +
                  configurableModules.verticalPacks.length +
                  configurableModules.crossApp.length +
                  configurableModules.channels.length;
                const effectiveTeamSize: BusinessSize =
                  (teamScale as BusinessSize | null) ||
                  (activeCategory === 'freelance_solo' ? 'solo' : 'small');
                const unlockedRolesCount = getStandardRolesForCategorySize(
                  activeCategory,
                  effectiveTeamSize
                ).length;

                return (
                  <div
                    data-testid="onb-greeting-step"
                    className="w-full max-w-[640px] mx-auto flex flex-col items-center gap-[clamp(12px,1.8dvh,20px)] py-1"
                  >
                    <div
                      style={{ '--cascade-idx': 3, '--cascade-step': '44ms' } as React.CSSProperties}
                      className="onb-cascade-item w-full"
                    >
                      {/* Live Theme Mode (Dark / Light / Auto) & 12-Palette Selector */}
                      <OnboardingAppearanceStep
                        language={language}
                        theme={theme}
                        themeMode={themeMode}
                        palette={palette}
                        onSelectThemeMode={(mode, event) =>
                          setThemeMode(mode, {
                            origin: resolveTransitionOrigin(event),
                            sourceElement: event.currentTarget,
                          })
                        }
                        onSelectPalette={(pal, event) =>
                          setPalette(pal, {
                            origin: resolveTransitionOrigin(event),
                            sourceElement: event.currentTarget,
                          })
                        }
                      />
                    </div>
                  </div>
                );
              })()}
                </div>
              </div>
            </motion.div>
            </AnimatePresence>
          )}
          </div>
        </main>

        {/* Universal Branded Scroll Jump Pill — only on long scrollable onboarding steps (Step 8 categories, Step 10 plans) */}
        {!isAuthStage &&
          !isLanguageStage &&
          !isPasswordStage &&
          (currentStep === 8 || currentStep === 10) && (
            <ScrollJumpPill
              key={`onb-jump-step-${currentStep}`}
              containerRef={mainScrollRef}
              overflowThreshold={120}
              bottomThreshold={140}
              className="!bottom-3 z-30"
            />
          )}
        </div>

        {/* Dedicated scroll-aware footer band (Language & Steps 1..11) */}
        {renderFloatingBottomNavigation()}
      </div>

      {/* Feature Blueprint Modal (Step 2) */}
      <FeatureBlueprintModal
        isOpen={Boolean(activeGoalModalId)}
        onClose={() => setActiveGoalModalId(null)}
        goalId={activeGoalModalId}
        onApplyAndContinue={() => {
          if (activeGoalModalId) {
            handleConfirmGoalAndContinue(activeGoalModalId);
          }
        }}
        language={language}
      />

      {/* Full-Screen Editorial Category Showcase (Stage 08) */}
      <CategoryShowcaseScreen
        isOpen={Boolean(activeDetailsCategory)}
        onClose={() => {
          pendingStepAfterCategoryModalRef.current = null;
          pendingTailorAfterCategoryModalRef.current = false;
          setActiveDetailsCategory(null);
        }}
        onExited={() => {
          if (pendingTailorAfterCategoryModalRef.current) {
            pendingTailorAfterCategoryModalRef.current = false;
            setShowTailorStep(true);
            return;
          }
          const pendingStep = pendingStepAfterCategoryModalRef.current;
          pendingStepAfterCategoryModalRef.current = null;
          if (pendingStep !== null) {
            goToStepImmediate(pendingStep);
          }
        }}
        category={activeDetailsCategory}
        categoriesOrder={orderedStep8Categories}
        onChangeCategory={(nextCat) => setActiveDetailsCategory(nextCat)}
        isSelectedCategory={Boolean(manualCategoryOverride && activeDetailsCategory === manualCategoryOverride)}
        isRecommendedCategory={Boolean(hasDiscoveryCategorySignal && activeDetailsCategory === derivedCategory)}
        onSelectAndContinue={(cat) => {
          setManualCategoryOverride(cat);
          setTailorAnswers((prev) =>
            mergeTailoringForCategorySwitch(prev, cat, {
              selectedTradeId,
              teamScale,
              dailyWorkflow,
              settlementStyle,
              primaryFrustration,
              selectedGoalId,
            })
          );
          pendingStepAfterCategoryModalRef.current = null;
          pendingTailorAfterCategoryModalRef.current = true;
          setActiveDetailsCategory(null);
        }}
        language={language}
      />

      {/* Clean Restraint Atrium Lockup revealed gently after the ball exits */}
      <AtriumLaunchLoader
        isOpen={showLaunchLoader}
        revealed={launchLockupReady}
        variant="light"
        language={language}
        workspaceName={workspaceName.trim()}
        categoryTitle={activeCategoryTitle}
      />
    </div>
  );
};
