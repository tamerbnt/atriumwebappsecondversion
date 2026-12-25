import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  X,
} from 'lucide-react';
import {
  cancelPendingLoginSpaceSelectionAction,
  clearAuthTransitionErrorAction,
  completeCloudSpaceLoginAction,
  consumePendingLoginEmailAction,
  shallowEqualObjects,
  useAtriumActions,
  useAtriumSelector,
} from '../../services/store';
import {
  authService,
  consumeOAuthPopupNeedsOnboarding,
  setOAuthPopupHandoffActive,
  type LoginSpaceOption,
} from '../../lib/supabase/services/authService';
import { securityService } from '../../lib/supabase/services/securityService';
import {
  readPendingReferralCode,
  referralService,
  savePendingReferralCode,
} from '../../lib/supabase/services/referralService';
import { isSupabaseConfigured } from '../../lib/supabase/client';
import { t } from '../../utils/i18n';

import { AtriumLogo } from '@/atrium/core';
import { KineticModalShell } from '../ui/kinetic/KineticModalShell';
import { OnboardingBackdrop } from './OnboardingBackdrop';
import { LoginSpaceSelectorModal } from './LoginSpaceSelectorModal';
import { OnbFormRow, OnbNoticeRow, OnbRowGroup } from './OnboardingRowSystem';

interface LoginScreenProps {
  onStartOnboarding: () => void;
  onSignedInDirectly?: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onStartOnboarding,
  onSignedInDirectly,
}) => {
  const { login } = useAtriumActions();
  const {
    language,
    pendingLoginSpaceSelection,
    authTransitionError,
    pendingLoginEmail,
  } = useAtriumSelector(
    (s) => ({
      language: s.language,
      pendingLoginSpaceSelection: s.pendingLoginSpaceSelection,
      authTransitionError: s.authTransitionError,
      pendingLoginEmail: s.pendingLoginEmail,
    }),
    shallowEqualObjects
  );
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setRawError] = useState<string | null>(null);
  const [errorShakeKey, setErrorShakeKey] = useState(0);
  const [errorField, setErrorField] = useState<'email' | 'password' | 'both' | '2fa'>('both');
  const [showResendConfirmation, setShowResendConfirmation] = useState(false);
  const [isResendingConfirmation, setIsResendingConfirmation] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<{ type: 'ok' | 'err'; message: string } | null>(null);
  const setError = (msg: string | null, targetField: 'email' | 'password' | 'both' | '2fa' = 'both') => {
    setRawError(msg);
    if (msg) {
      setErrorField(targetField);
      setErrorShakeKey((k) => k + 1);
    } else {
      setShowResendConfirmation(false);
      setResendFeedback(null);
    }
  };
  const [rememberDevice, setRememberDevice] = useState(true);
  const [validReferralCode, setValidReferralCode] = useState<string | null>(null);
  const [showReferralInput, setShowReferralInput] = useState(false);
  const [manualReferralInput, setManualReferralInput] = useState('');
  const [manualReferralFeedback, setManualReferralFeedback] = useState<'ok' | 'invalid' | null>(null);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isGoogleConnected, setIsGoogleConnected] = useState(false);

  useEffect(() => {
    let active = true;
    const pending = readPendingReferralCode();
    if (!pending) return;
    void referralService.validateCode(pending.code).then((res) => {
      if (active && res.programEnabled && res.valid) {
        setValidReferralCode(pending.code);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleApplyManualReferral = async () => {
    const trimmed = manualReferralInput.trim();
    if (!trimmed) return;
    const check = await referralService.validateCode(trimmed);
    if (check.programEnabled && check.valid) {
      const saved = savePendingReferralCode(trimmed, 'manual');
      if (saved) {
        setValidReferralCode(saved.code);
        setManualReferralFeedback('ok');
        setShowReferralInput(false);
        return;
      }
    }
    setManualReferralFeedback('invalid');
  };
  const googleHandoffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const googleStuckWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pending2fa, setPending2fa] = useState<{
    mode?: 'cloud' | 'local';
    purpose?: 'login' | 'oauth';
    challengeToken?: string;
    mfaRecoveryRequired?: boolean;
    identifier: string;
    password: string;
    matchedUserName?: string;
    targetSpace?: {
      businessId: string;
      branchId: string;
      staffId?: string | null;
      role?: string | null;
    };
    spaceOption?: LoginSpaceOption;
  } | null>(null);
  const [twoFaCode, setTwoFaCode] = useState('');
  const [isVerifying2fa, setIsVerifying2fa] = useState(false);

  // Multi-branch space selector state (cloud tokens stay strictly in ref memory only)
  const pendingCloudTokensRef = useRef<{ accessToken: string; refreshToken: string } | null>(null);
  const [pendingSpacePick, setPendingSpacePick] = useState<{
    email: string;
    password: string;
    spaces: LoginSpaceOption[];
    mode: 'cloud' | 'local';
    fullName?: string;
    accountId?: string | null;
  } | null>(null);
  const [isEnteringSpace, setIsEnteringSpace] = useState(false);
  const [spacePickError, setSpacePickError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      pendingCloudTokensRef.current = null;
      if (googleHandoffTimerRef.current) {
        clearTimeout(googleHandoffTimerRef.current);
        googleHandoffTimerRef.current = null;
      }
      if (googleStuckWatchdogRef.current) {
        clearTimeout(googleStuckWatchdogRef.current);
        googleStuckWatchdogRef.current = null;
      }
      setOAuthPopupHandoffActive(false);
    };
  }, []);

  // Prefill email when redirected from onboarding duplicate-email notice
  useEffect(() => {
    if (!pendingLoginEmail) return;
    setEmail(pendingLoginEmail);
    setPassword('');
    setRawError(null);
    setShowResendConfirmation(false);
    setResendFeedback(null);
    consumePendingLoginEmailAction();
  }, [pendingLoginEmail]);

  // Surface store-level auth transition errors (e.g. PGRST002 / 503 / timeout from resolve_auth_context)
  // and immediately unlock the Google "Connected" button so the user is never stuck.
  useEffect(() => {
    if (!authTransitionError) return;
    if (googleHandoffTimerRef.current) {
      clearTimeout(googleHandoffTimerRef.current);
      googleHandoffTimerRef.current = null;
    }
    if (googleStuckWatchdogRef.current) {
      clearTimeout(googleStuckWatchdogRef.current);
      googleStuckWatchdogRef.current = null;
    }
    setOAuthPopupHandoffActive(false);
    setIsGoogleConnected(false);
    setIsGoogleLoading(false);
    setError(authTransitionError);
  }, [authTransitionError]);

  // Forgot Password state (real Supabase reset flow + explicit non-cloud fallback notice)
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [resetError, setRawResetError] = useState<string | null>(null);
  const [resetErrorShakeKey, setResetErrorShakeKey] = useState(0);
  const setResetError = (msg: string | null) => {
    setRawResetError(msg);
    if (msg) setResetErrorShakeKey((k) => k + 1);
  };
  const [resetSuccess, setResetSuccess] = useState(false);

  const cloudAuthConfigured = isSupabaseConfigured();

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

  const markOnboardedSession = () => {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem('atrium_oauth_origin');
        sessionStorage.removeItem('atrium_oauth_instant_lang');
      }
    } catch {
      // Ignore storage write errors
    }
  };

  const handleGoogleLogin = async () => {
    if (isGoogleLoading || isGoogleConnected) return;
    if (import.meta.env.DEV && !cloudAuthConfigured) {
      setError(null);
      clearAuthTransitionErrorAction();
      onStartOnboarding();
      return;
    }
    setIsGoogleLoading(true);
    setError(null);
    clearAuthTransitionErrorAction();
    setOAuthPopupHandoffActive(true);
    try {
      const res = await authService.signInWithGoogle();
      if (res?.mode === 'redirect') {
        // Browser is navigating away for the redirect fallback
        return;
      }
      if (res?.cancelled) {
        setOAuthPopupHandoffActive(false);
        return;
      }
      if (res?.error) {
        setOAuthPopupHandoffActive(false);
        setError(
          res.error.message ||
            (isAr
              ? 'تعذر تسجيل الدخول عبر Google. يمكنك الدخول بالبريد الإلكتروني وكلمة المرور.'
              : isFr
              ? 'Connexion Google indisponible. Utilisez votre e-mail et votre mot de passe.'
              : 'Google Sign-In failed. Sign in with your work email and password.')
        );
        return;
      }
      // Popup succeeded: consume any deferred onboarding flag BEFORE clearing
      // oauthPopupHandoffActive (clearing resets oauthPopupNeedsOnboarding to false).
      const needsOnboarding = consumeOAuthPopupNeedsOnboarding();
      setIsGoogleConnected(true);
      setOAuthPopupHandoffActive(false);
      if (googleHandoffTimerRef.current) {
        clearTimeout(googleHandoffTimerRef.current);
        googleHandoffTimerRef.current = null;
      }
      if (googleStuckWatchdogRef.current) {
        clearTimeout(googleStuckWatchdogRef.current);
        googleStuckWatchdogRef.current = null;
      }
      if (needsOnboarding) {
        googleHandoffTimerRef.current = setTimeout(() => {
          googleHandoffTimerRef.current = null;
          onStartOnboarding();
        }, 250);
        return;
      }
      // Safety net: never leave the Google button permanently disabled on "Connected"
      // if workspace verification stalls or does not transition away from LoginScreen.
      googleStuckWatchdogRef.current = setTimeout(() => {
        googleStuckWatchdogRef.current = null;
        setOAuthPopupHandoffActive(false);
        setIsGoogleConnected(false);
        setError(
          isAr
            ? 'نجح تسجيل الدخول عبر Google، لكن تعذر تحميل مساحة عملك. يرجى المحاولة مجددًا.'
            : isFr
            ? 'La connexion Google a réussi, mais votre espace n’a pas pu être chargé. Veuillez réessayer.'
            : 'Google Sign-In succeeded, but we could not finish loading your workspace. Please try again.'
        );
      }, 15000);
    } catch (err: any) {
      setOAuthPopupHandoffActive(false);
      setError(err?.message || 'Google Sign-in encountered an issue.');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearAuthTransitionErrorAction();
    if (import.meta.env.DEV && !cloudAuthConfigured) {
      onStartOnboarding();
      return;
    }
    if (!email.trim()) {
      setError(
        isAr
          ? 'يرجى إدخال البريد الإلكتروني المهني'
          : isFr
          ? 'Veuillez saisir votre adresse e-mail professionnelle'
          : 'Please enter your work email',
        'email'
      );
      return;
    }
    if (!password.trim()) {
      setError(
        isAr
          ? 'يرجى إدخال كلمة المرور'
          : isFr
          ? 'Veuillez saisir votre mot de passe'
          : 'Please enter your password',
        'password'
      );
      return;
    }

    if (cloudAuthConfigured) {
      const cleanEmail = email.trim();
      const cleanPassword = password.trim();
      setIsGoogleLoading(true);
      setSpacePickError(null);
      setShowResendConfirmation(false);
      setResendFeedback(null);
      try {
        const resolveRes = await authService.resolveLoginWithPassword({
          email: cleanEmail,
          password: cleanPassword,
        });

        if (resolveRes.unreachable) {
          // Static-host fallback: sign in directly and let store onAuthStateChange
          // open the space selector modal when multiple branches are available.
          const cloudRes = await authService.signIn(cleanEmail, cleanPassword);
          if (cloudRes.error || !cloudRes.user) {
            const rawMsg = cloudRes.error?.message || '';
            const isUnconfirmed = /email\s+not\s+confirmed|confirm\s+your\s+email/i.test(rawMsg);
            const isInvalidCreds = /invalid login credentials|invalid email or password/i.test(rawMsg);
            if (isUnconfirmed) {
              setShowResendConfirmation(true);
              setError(
                isAr
                  ? 'لم يتم تأكيد بريدك الإلكتروني بعد. يرجى تأكيده أو إعادة إرسال رابط التأكيد.'
                  : isFr
                  ? 'Votre adresse e-mail n’est pas encore confirmée. Vérifiez votre boîte mail ou renvoyez le lien de confirmation.'
                  : 'Your email address is not confirmed yet. Check your inbox or resend the confirmation email.',
                'email'
              );
              return;
            }
            setError(
              isInvalidCreds
                ? isAr
                  ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة. إذا سجّلت عبر Google، اضغط «المتابعة باستخدام Google».'
                  : isFr
                  ? 'E-mail ou mot de passe incorrect. Si vous vous êtes inscrit avec Google, cliquez sur « Continuer avec Google ».'
                  : 'Invalid email or password. If you signed up with Google, click "Continue with Google".'
                : rawMsg ||
                  (isAr
                    ? 'تعذر تسجيل الدخول. يرجى التحقق من البريد الإلكتروني وكلمة المرور.'
                    : isFr
                    ? 'Connexion impossible. Vérifiez votre e-mail et votre mot de passe.'
                    : 'Sign-in failed. Please check your email and password.')
            );
            return;
          }
          markOnboardedSession();
          return;
        }

        if (!resolveRes.ok || !resolveRes.context || !resolveRes.sessionTokens) {
          if (resolveRes.errorCode === 'mfa_decryption_failed') {
            setPending2fa({
              mode: 'cloud',
              purpose: 'login',
              mfaRecoveryRequired: true,
              identifier: cleanEmail,
              password: '',
              matchedUserName: resolveRes.matchedUserName,
            });
            setTwoFaCode('');
            setError(
              isAr
                ? 'تعذر فك تشفير سر التحقق بخطوتين بسبب تغيّر مفتاح التشفير على الخادم. أعد ضبط MFA_SECRET_ENCRYPTION_KEY أو اطلب إعادة تعيين إدارية.'
                : isFr
                ? 'Impossible de déchiffrer le secret 2FA (clé serveur modifiée ou manquante). Restaurez MFA_SECRET_ENCRYPTION_KEY ou contactez le support administrateur.'
                : 'The stored 2FA secret cannot be decrypted due to a server encryption key mismatch. Restore MFA_SECRET_ENCRYPTION_KEY or contact support.',
              '2fa'
            );
            return;
          }
          if (resolveRes.requires2fa && resolveRes.challengeToken) {
            setPending2fa({
              mode: 'cloud',
              purpose: 'login',
              challengeToken: resolveRes.challengeToken,
              mfaRecoveryRequired: false,
              identifier: cleanEmail,
              password: '',
              matchedUserName: resolveRes.matchedUserName,
            });
            setTwoFaCode('');
            setError(null);
            return;
          }
          if (resolveRes.errorCode === 'EMAIL_NOT_CONFIRMED') {
            setShowResendConfirmation(true);
            setError(
              isAr
                ? 'لم يتم تأكيد بريدك الإلكتروني بعد. يرجى تأكيده أو إعادة إرسال رابط التأكيد أدناه.'
                : isFr
                ? 'Votre adresse e-mail n’est pas encore confirmée. Vérifiez votre boîte mail ou renvoyez le lien de confirmation ci-dessous.'
                : 'Your email address is not confirmed yet. Check your inbox or resend the confirmation email below.',
              'email'
            );
          } else if (resolveRes.errorCode === 'OAUTH_NO_PASSWORD') {
            setError(
              isAr
                ? 'تم إنشاء هذا الحساب باستخدام Google ولا يمتلك كلمة مرور Atrium بعد. اضغط «المتابعة باستخدام Google» أو استخدم «نسيت كلمة المرور؟» لإنشاء كلمة مرور.'
                : isFr
                ? 'Ce compte a été créé avec Google et ne possède pas encore de mot de passe Atrium. Cliquez sur « Continuer avec Google » ou utilisez « Mot de passe oublié ? » pour en créer un.'
                : 'This account uses Google Sign-In and does not have an Atrium password yet. Click "Continue with Google" or use "Forgot password?" to create one.',
              'password'
            );
          } else if (resolveRes.errorCode === 'EMAIL_LOGIN_DISABLED') {
            setError(
              isAr
                ? 'تم تعطيل الدخول بالبريد الإلكتروني لهذا الحساب.'
                : isFr
                ? 'La connexion par e-mail est désactivée pour ce compte.'
                : 'Email sign-in is disabled for this account.'
            );
          } else if (resolveRes.errorCode === 'ACCOUNT_DISABLED') {
            setError(
              isAr
                ? 'هذا الحساب معلق أو منتهي الخدمة حالياً.'
                : isFr
                ? 'Ce compte est actuellement suspendu ou désactivé.'
                : 'This account is currently suspended or disabled.'
            );
          } else if (
            resolveRes.locked ||
            resolveRes.errorCode === 'LOCKED_OUT' ||
            resolveRes.errorCode === 'RATE_LIMITED'
          ) {
            const waitSec =
              typeof resolveRes.retryAfterSeconds === 'number' && resolveRes.retryAfterSeconds > 0
                ? Math.ceil(resolveRes.retryAfterSeconds)
                : 0;
            const waitMin = waitSec >= 60 ? Math.ceil(waitSec / 60) : 0;
            setError(
              waitMin > 0
                ? isAr
                  ? `عدد كبير من المحاولات الفاشلة. يرجى الانتظار حوالي ${waitMin} دقيقة قبل المحاولة مجدداً.`
                  : isFr
                  ? `Trop de tentatives échouées. Veuillez patienter environ ${waitMin} minute(s) avant de réessayer.`
                  : `Too many failed attempts. Please wait about ${waitMin} minute(s) before trying again.`
                : waitSec > 0
                ? isAr
                  ? `عدد كبير من المحاولات الفاشلة. يرجى الانتظار ${waitSec} ثانية قبل المحاولة مجدداً.`
                  : isFr
                  ? `Trop de tentatives échouées. Veuillez patienter ${waitSec} seconde(s) avant de réessayer.`
                  : `Too many failed attempts. Please wait ${waitSec} second(s) before trying again.`
                : isAr
                ? 'تم قفل المحاولات مؤقتاً. يرجى المحاولة لاحقاً.'
                : isFr
                ? 'Trop de tentatives. Veuillez réessayer plus tard.'
                : 'Too many attempts. Please try again later.'
            );
          } else if (resolveRes.errorCode === 'INVALID_CREDENTIALS') {
            setError(
              isAr
                ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة. يرجى التحقق والمحاولة مجدداً.'
                : isFr
                ? 'E-mail ou mot de passe incorrect. Veuillez vérifier vos identifiants et réessayer.'
                : 'Invalid email or password. Please double-check your credentials and try again.'
            );
          } else {
            setError(
              isAr
                ? 'تعذر تسجيل الدخول. يرجى التحقق من البريد الإلكتروني وكلمة المرور.'
                : isFr
                ? 'Connexion impossible. Vérifiez votre e-mail et votre mot de passe.'
                : 'Sign-in failed. Please check your email and password.'
            );
          }
          return;
        }

        const ctx = resolveRes.context;
        const tokens = resolveRes.sessionTokens;

        if (ctx.state === 'onboarding_required' || ctx.state === 'invite_pending') {
          pendingCloudTokensRef.current = null;
          const applyRes = await authService.applyVerifiedSession(
            tokens.accessToken,
            tokens.refreshToken
          );
          if (applyRes.error) {
            setError(applyRes.error.message);
            return;
          }
          markOnboardedSession();
          return;
        }

        if (ctx.availableSpaces.length > 1) {
          pendingCloudTokensRef.current = {
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
          };
          setPendingSpacePick({
            email: ctx.email || cleanEmail,
            password: '',
            spaces: ctx.availableSpaces,
            mode: 'cloud',
            fullName: ctx.fullName,
            accountId: ctx.accountId,
          });
          return;
        }

        if (ctx.availableSpaces.length === 1) {
          const onlySpace = ctx.availableSpaces[0];
          const finishRes = await completeCloudSpaceLoginAction({
            businessId: onlySpace.businessId,
            branchId: onlySpace.branchId,
            staffId: onlySpace.staffId || ctx.staffId,
            role: onlySpace.role || ctx.role,
            roleKey: onlySpace.roleKey || ctx.roleKey,
            customJobTitle: onlySpace.customJobTitle || ctx.customJobTitle,
            accountId: onlySpace.accountId || ctx.accountId,
            fullName: ctx.fullName,
            email: ctx.email || cleanEmail,
            businessCategory: onlySpace.businessCategory,
            businessName: onlySpace.businessName,
            branchName: onlySpace.branchName,
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
          });
          if (!finishRes.success) {
            setError(finishRes.error || 'Unable to complete sign-in.');
            return;
          }
          markOnboardedSession();
          if (ctx.hasPassword !== false && !ctx.mustChangePassword) {
            onSignedInDirectly?.();
          }
          return;
        }

        const fallbackSession = await authService.applyVerifiedSession(
          tokens.accessToken,
          tokens.refreshToken
        );
        if (fallbackSession.error) {
          setError(fallbackSession.error.message);
          return;
        }
        markOnboardedSession();
      } catch (err: any) {
        pendingCloudTokensRef.current = null;
        setError(err?.message || 'Unable to reach authentication service.');
      } finally {
        setIsGoogleLoading(false);
      }
      return;
    }

    setError(
      isAr
        ? 'خدمة المصادقة غير مهيأة حالياً. يرجى ضبط إعدادات Supabase.'
        : isFr
        ? 'Le service d’authentification n’est pas configuré. Veuillez configurer Supabase.'
        : 'Authentication service is not configured. Please configure Supabase.'
    );
  };

  const handleSpaceSelect = async (space: LoginSpaceOption) => {
    setSpacePickError(null);
    setIsEnteringSpace(true);
    try {
      // Cloud email/password flow (tokens held in ref only)
      if (pendingSpacePick?.mode === 'cloud') {
        const tokens = pendingCloudTokensRef.current;
        if (!tokens) {
          setSpacePickError(
            isAr
              ? 'انتهت صلاحية الجلسة المؤقتة. يرجى تسجيل الدخول مجدداً.'
              : isFr
              ? 'Session temporaire expirée. Veuillez vous reconnecter.'
              : 'Temporary session expired. Please sign in again.'
          );
          return;
        }
        const selectRes = await authService.selectLoginSpace({
          accessToken: tokens.accessToken,
          businessId: space.businessId,
          branchId: space.branchId,
        });
        if (!selectRes.ok || !selectRes.context) {
          if (selectRes.errorCode === 'mfa_decryption_failed') {
            setPendingSpacePick(null);
            setPending2fa({
              mode: 'cloud',
              purpose: 'oauth',
              mfaRecoveryRequired: true,
              identifier: pendingSpacePick.email,
              password: '',
              matchedUserName: selectRes.matchedUserName || pendingSpacePick.fullName,
              spaceOption: space,
            });
            setTwoFaCode('');
            setError(
              isAr
                ? 'تعذر فك تشفير سر التحقق بخطوتين بسبب تغيّر مفتاح التشفير على الخادم. أعد ضبط MFA_SECRET_ENCRYPTION_KEY أو اطلب إعادة تعيين إدارية.'
                : isFr
                ? 'Impossible de déchiffrer le secret 2FA (clé serveur modifiée ou manquante). Restaurez MFA_SECRET_ENCRYPTION_KEY ou contactez le support administrateur.'
                : 'The stored 2FA secret cannot be decrypted due to a server encryption key mismatch. Restore MFA_SECRET_ENCRYPTION_KEY or contact support.',
              '2fa'
            );
            return;
          }
          if (selectRes.requires2fa && selectRes.challengeToken) {
            const heldEmail = pendingSpacePick.email;
            setPendingSpacePick(null);
            setPending2fa({
              mode: 'cloud',
              purpose: 'oauth',
              challengeToken: selectRes.challengeToken,
              mfaRecoveryRequired: false,
              identifier: heldEmail,
              password: '',
              matchedUserName: selectRes.matchedUserName || pendingSpacePick.fullName,
              spaceOption: space,
            });
            setTwoFaCode('');
            setError(null);
            return;
          }
          setSpacePickError(
            selectRes.error ||
              (isAr
                ? 'تعذر الدخول إلى المساحة المحددة.'
                : isFr
                ? 'Impossible d’ouvrir l’espace sélectionné.'
                : 'Unable to enter the selected space.')
          );
          return;
        }
        const verifiedCtx = selectRes.context;
        const finishRes = await completeCloudSpaceLoginAction({
          businessId: verifiedCtx.businessId,
          branchId: verifiedCtx.branchId,
          staffId: verifiedCtx.staffId,
          role: verifiedCtx.role,
          roleKey: verifiedCtx.roleKey,
          customJobTitle: verifiedCtx.customJobTitle,
          accountId: verifiedCtx.accountId || space.accountId || pendingSpacePick.accountId,
          fullName: verifiedCtx.fullName || pendingSpacePick.fullName,
          email: verifiedCtx.email || pendingSpacePick.email,
          businessCategory: space.businessCategory,
          businessName: space.businessName,
          branchName: space.branchName,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
        });
        if (!finishRes.success) {
          setSpacePickError(
            finishRes.error ||
              (isAr
                ? 'تعذر الدخول إلى المساحة المحددة.'
                : isFr
                ? 'Impossible d’ouvrir l’espace sélectionné.'
                : 'Unable to enter the selected space.')
          );
          return;
        }
        pendingCloudTokensRef.current = null;
        setPendingSpacePick(null);
        markOnboardedSession();
        if (verifiedCtx.hasPassword !== false && !verifiedCtx.mustChangePassword) {
          onSignedInDirectly?.();
        }
        return;
      }

      // Local / demo multi-branch flow
      if (pendingSpacePick?.mode === 'local') {
        const targetSpaceArg = {
          businessId: space.businessId,
          branchId: space.branchId,
          staffId: space.staffId,
          role: space.role,
        };
        const res = login(
          pendingSpacePick.email,
          pendingSpacePick.password,
          undefined,
          targetSpaceArg
        );
        if (res.success) {
          setPendingSpacePick(null);
          markOnboardedSession();
          onSignedInDirectly?.();
          return;
        }
        if (res.requires2fa) {
          const id = pendingSpacePick.email;
          const pw = pendingSpacePick.password;
          setPendingSpacePick(null);
          setPending2fa({
            identifier: id,
            password: pw,
            matchedUserName: res.matchedUserName,
            targetSpace: targetSpaceArg,
          });
          setTwoFaCode('');
          return;
        }
        setSpacePickError(
          res.message ||
            (isAr
              ? 'تعذر الدخول إلى المساحة المحددة.'
              : isFr
              ? 'Impossible d’ouvrir l’espace sélectionné.'
              : 'Unable to enter the selected space.')
        );
        return;
      }

      // Google OAuth / fallback signIn multi-branch flow
      if (pendingLoginSpaceSelection) {
        const finishRes = await completeCloudSpaceLoginAction({
          businessId: space.businessId,
          branchId: space.branchId,
          staffId: space.staffId,
          role: space.role,
          roleKey: space.roleKey,
          customJobTitle: space.customJobTitle,
          accountId: space.accountId,
          businessCategory: space.businessCategory,
          businessName: space.businessName,
          branchName: space.branchName,
          email: pendingLoginSpaceSelection.email,
        });
        if (!finishRes.success) {
          setSpacePickError(
            finishRes.error ||
              (isAr
                ? 'تعذر الدخول إلى المساحة المحددة.'
                : isFr
                ? 'Impossible d’ouvrir l’espace sélectionné.'
                : 'Unable to enter the selected space.')
          );
          return;
        }
        markOnboardedSession();
        onSignedInDirectly?.();
      }
    } finally {
      setIsEnteringSpace(false);
    }
  };

  const handleSpaceCancel = async () => {
    pendingCloudTokensRef.current = null;
    setSpacePickError(null);
    const hadOauthPrompt = !pendingSpacePick && Boolean(pendingLoginSpaceSelection);
    setPendingSpacePick(null);
    if (hadOauthPrompt) {
      await cancelPendingLoginSpaceSelectionAction();
    }
  };

  const handle2faSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending2fa || pending2fa.mfaRecoveryRequired || isVerifying2fa) return;
    const cleanCode = twoFaCode.trim();
    if (!cleanCode) {
      setError(t('phase2_sec_2fa_enter_code', language), '2fa');
      return;
    }

    if (pending2fa.mode === 'cloud' && pending2fa.challengeToken) {
      setIsVerifying2fa(true);
      setError(null);
      try {
        const verifyRes = await securityService.verifyMfaChallenge({
          challengeToken: pending2fa.challengeToken,
          code: cleanCode,
        });
        if (!verifyRes.ok) {
          if (verifyRes.errorCode === 'mfa_decryption_failed') {
            setPending2fa((prev) => (prev ? { ...prev, mfaRecoveryRequired: true, challengeToken: undefined } : null));
            setError(
              isAr
                ? 'تعذر فك تشفير سر التحقق بخطوتين بسبب تغيّر مفتاح التشفير على الخادم. أعد ضبط MFA_SECRET_ENCRYPTION_KEY أو اطلب إعادة تعيين إدارية.'
                : isFr
                ? 'Impossible de déchiffrer le secret 2FA (clé serveur modifiée ou manquante). Restaurez MFA_SECRET_ENCRYPTION_KEY ou contactez le support administrateur.'
                : 'The stored 2FA secret cannot be decrypted due to a server encryption key mismatch. Restore MFA_SECRET_ENCRYPTION_KEY or contact support.',
              '2fa'
            );
            return;
          }
          if (verifyRes.errorCode === 'mfa_challenge_expired') {
            setPending2fa(null);
            setTwoFaCode('');
            pendingCloudTokensRef.current = null;
            setError(
              isAr
                ? 'انتهت صلاحية جلسة التحقق. يرجى تسجيل الدخول مرة أخرى.'
                : isFr
                ? 'Session de vérification expirée. Veuillez vous reconnecter.'
                : 'Verification session expired. Please sign in again.'
            );
            return;
          }
          if (verifyRes.locked) {
            setPending2fa(null);
            setTwoFaCode('');
            pendingCloudTokensRef.current = null;
            setError(verifyRes.error || t('phase2_sec_2fa_invalid_code', language));
            return;
          }
          if (verifyRes.errorCode === 'mfa_code_replayed') {
            setError(
              isAr
                ? 'تم استخدام هذا الرمز بالفعل. انتظر الرمز التالي المكوّن من 6 أرقام.'
                : isFr
                ? 'Ce code a déjà été utilisé. Attendez le prochain code à 6 chiffres.'
                : 'This 6-digit code was already used. Wait for the next code.',
              '2fa'
            );
            return;
          }
          setError(verifyRes.error || t('phase2_sec_2fa_invalid_code', language), '2fa');
          return;
        }

        const ctx = verifyRes.context || {};
        const space = pending2fa.spaceOption || (Array.isArray(ctx.availableSpaces) ? ctx.availableSpaces[0] : null);
        const accessToken =
          verifyRes.sessionTokens?.accessToken || pendingCloudTokensRef.current?.accessToken || '';
        const refreshToken =
          verifyRes.sessionTokens?.refreshToken || pendingCloudTokensRef.current?.refreshToken || '';

        if (!accessToken || !ctx.businessId || !ctx.branchId) {
          setError(
            isAr
              ? 'تعذر إكمال تسجيل الدخول. يرجى المحاولة مرة أخرى.'
              : isFr
              ? 'Impossible de finaliser la connexion. Veuillez réessayer.'
              : 'Could not finalize sign-in. Please try again.'
          );
          return;
        }

        const finishRes = await completeCloudSpaceLoginAction({
          businessId: String(ctx.businessId),
          branchId: String(ctx.branchId),
          staffId: ctx.staffId ? String(ctx.staffId) : null,
          role: String(ctx.role || space?.role || 'Owner'),
          roleKey: ctx.roleKey ? String(ctx.roleKey) : space?.roleKey,
          customJobTitle: ctx.customJobTitle ? String(ctx.customJobTitle) : space?.customJobTitle,
          accountId: ctx.accountId ? String(ctx.accountId) : space?.accountId,
          fullName: typeof ctx.fullName === 'string' ? ctx.fullName : pending2fa.matchedUserName,
          email: typeof ctx.email === 'string' ? ctx.email : pending2fa.identifier,
          businessCategory: space?.businessCategory,
          businessName: space?.businessName,
          branchName: space?.branchName,
          accessToken,
          refreshToken,
        });
        if (!finishRes.success) {
          setError(finishRes.error || 'Unable to complete sign-in.');
          return;
        }
        pendingCloudTokensRef.current = null;
        setPending2fa(null);
        setTwoFaCode('');
        setError(null);
        markOnboardedSession();
        if (ctx.hasPassword !== false && !ctx.mustChangePassword) {
          onSignedInDirectly?.();
        }
      } finally {
        setIsVerifying2fa(false);
      }
      return;
    }

    const res = login(
      pending2fa.identifier || email,
      pending2fa.password || password,
      cleanCode,
      pending2fa.targetSpace
    );
    if (res.success) {
      markOnboardedSession();
      setPending2fa(null);
      setTwoFaCode('');
      setError(null);
      onSignedInDirectly?.();
    } else {
      setError(res.message || t('phase2_sec_2fa_invalid_code', language), '2fa');
      if ('locked' in res && res.locked) {
        setPending2fa(null);
        setTwoFaCode('');
      }
    }
  };

  const handleOpenForgotPassword = () => {
    setResetEmail(email.trim());
    setResetError(null);
    setResetSuccess(false);
    setForgotPasswordOpen(true);
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSendingReset) return;
    const cleanEmail = resetEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setResetError(
        isAr
          ? 'يرجى إدخال عنوان بريد إلكتروني صحيح.'
          : isFr
          ? 'Veuillez saisir une adresse e-mail valide.'
          : 'Please enter a valid email address.'
      );
      return;
    }
    if (!cloudAuthConfigured) {
      setResetError(
        isAr
          ? 'هذا المحطة تعمل حالياً في الوضع المحلي (بدون خادم Supabase سحابي). تواصل مع مالك المؤسسة لإعادة تعيين بيانات الدخول.'
          : isFr
          ? 'Ce poste fonctionne en mode local hors-ligne (authentification cloud non configurée). Demandez au propriétaire de réinitialiser votre accès.'
          : 'This terminal is running in local mode (cloud email recovery is not configured). Ask your workspace owner to reset your credentials.'
      );
      return;
    }
    setIsSendingReset(true);
    setResetError(null);
    try {
      const { error: resetErr } = await authService.resetPasswordForEmail(cleanEmail);
      if (resetErr) {
        setResetError(resetErr.message);
      } else {
        setResetSuccess(true);
      }
    } finally {
      setIsSendingReset(false);
    }
  };

  return (
    <OnboardingBackdrop
      variant="light"
      stageMode="auth"
      ribPitch={14}
      blur={3}
      dir={isAr ? 'rtl' : 'ltr'}
      className="onb-pure-white-shell selection:bg-[var(--pri)] selection:text-[var(--on-pri)]"
    >
      {/* True Viewport-Center Atrium Logo matching Onboarding */}
      <div
        aria-hidden="false"
        className="pointer-events-none fixed top-[clamp(18px,2.8dvh,30px)] left-1/2 -translate-x-1/2 z-30 hidden lg:flex items-center justify-center"
      >
        <AtriumLogo variant="horizontal" tone="on-white" height={isCompactHeight ? 38 : 46} />
      </div>

      <div className="relative z-10 flex-1 min-h-0 w-full flex flex-col">
        <main
          className={`relative w-full max-w-[1520px] mx-auto px-[clamp(16px,3vw,44px)] pt-[clamp(16px,2.5dvh,28px)] lg:pt-[clamp(76px,10dvh,96px)] ${
            !isTightHeight ? 'pb-[clamp(8px,1.5dvh,20px)] overflow-y-auto' : 'pb-[32px] overflow-y-auto'
          } flex-1 min-h-0 flex flex-col items-center`}
        >
          <div className="relative w-full min-h-0 flex-1 flex flex-col max-h-[860px] my-auto">
            <div
              style={{ '--cascade-base': '20ms' } as React.CSSProperties}
              className="w-full min-h-full flex-1 flex flex-col justify-center items-center"
            >
              {/* Centered Monochrome Login Form (pixel-matched to Step 0 Sign-Up) */}
              <div className="w-full max-w-[440px] mx-auto min-h-0 flex flex-col justify-center gap-8 py-4 overflow-visible">
                {/* Mobile Brand Anchor (Desktop logo is fixed viewport top-center) */}
                <div
                  style={{ '--cascade-idx': 0, '--cascade-step': '24ms' } as React.CSSProperties}
                  className="onb-cascade-item flex lg:hidden items-center justify-center shrink-0"
                >
                  <AtriumLogo variant="horizontal" tone="on-white" height={isCompactHeight ? 34 : 40} />
                </div>

                <div className="w-full flex flex-col justify-center gap-8 shrink-0">
                  <div className="flex flex-col items-center text-center">
                    <h1
                      style={{ '--cascade-idx': 1, '--cascade-step': '24ms' } as React.CSSProperties}
                      className="onb-cascade-item onb-cascade-text onboarding-auth-title text-[var(--onb-ink)]"
                    >
                      {isAr
                        ? 'تسجيل الدخول إلى أتريوم'
                        : isFr
                        ? 'Connexion à Atrium'
                        : 'Sign in to Atrium'}
                    </h1>
                  </div>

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
                          : t('login_with_google', language)}
                      </span>
                    </button>

                    {validReferralCode && (
                      <OnbNoticeRow role="status" testId="login-referral-banner">
                        {isAr
                          ? 'تمت دعوتك عبر شريك Atrium — أكمل إنشاء عملك الجديد.'
                          : isFr
                          ? 'Invité par un partenaire Atrium — créez votre nouvelle entreprise.'
                          : 'Invited by an Atrium partner — complete setup for your new business.'}
                      </OnbNoticeRow>
                    )}

                    {/* Error Notice */}
                    {error && (
                      <OnbNoticeRow role="alert" shakeKey={errorShakeKey}>
                        <div className="flex flex-col gap-3">
                          <span>{error}</span>
                          {showResendConfirmation && email.trim() && (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={isResendingConfirmation}
                                onClick={async () => {
                                  const targetEmail = email.trim();
                                  if (!targetEmail || isResendingConfirmation) return;
                                  setIsResendingConfirmation(true);
                                  setResendFeedback(null);
                                  try {
                                    const resendRes = await authService.resendVerificationEmail(targetEmail);
                                    if (resendRes.error) {
                                      setResendFeedback({
                                        type: 'err',
                                        message: isAr
                                          ? 'تعذر إعادة إرسال رابط التأكيد حالياً.'
                                          : isFr
                                          ? 'Impossible de renvoyer le lien pour le moment.'
                                          : 'Unable to resend confirmation email right now.',
                                      });
                                    } else {
                                      setResendFeedback({
                                        type: 'ok',
                                        message: isAr
                                          ? `تم إرسال رابط التأكيد إلى ${targetEmail}.`
                                          : isFr
                                          ? `Lien envoyé à ${targetEmail}.`
                                          : `Confirmation link sent to ${targetEmail}.`,
                                      });
                                    }
                                  } finally {
                                    setIsResendingConfirmation(false);
                                  }
                                }}
                                className="onb-btn-primary !h-[34px] !px-3.5 !text-[13px]"
                              >
                                {isResendingConfirmation
                                  ? isAr
                                    ? 'جارٍ الإرسال…'
                                    : isFr
                                    ? 'Envoi…'
                                    : 'Sending…'
                                  : isAr
                                  ? 'إعادة الإرسال'
                                  : isFr
                                  ? 'Renvoyer le lien'
                                  : 'Resend link'}
                              </button>
                              {resendFeedback && (
                                <span className="text-[13px] text-[var(--onb-ink-muted)]">
                                  {resendFeedback.message}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </OnbNoticeRow>
                    )}

                    {/* 2FA Verification Challenge */}
                    {pending2fa ? (
                      <form onSubmit={handle2faSubmit} className="flex flex-col gap-5">
                        <OnbNoticeRow role="status">
                          <div className="flex flex-col gap-0.5">
                            <span className="font-medium text-[var(--onb-ink)]">
                              {pending2fa.matchedUserName || (isAr ? 'المالك' : isFr ? 'Propriétaire' : 'Owner')}
                            </span>
                            <span className="text-[13px] leading-[18px] text-[var(--onb-ink-muted)]">
                              {pending2fa.mfaRecoveryRequired
                                ? isAr
                                  ? 'يلزم استعادة مفتاح التشفير أو إعادة تعيين التحقق الثنائي إدارياً.'
                                  : isFr
                                  ? 'Restauration de la clé de chiffrement ou réinitialisation administrateur requise.'
                                  : 'Server encryption key restoration or admin 2FA reset is required.'
                                : isAr
                                ? 'أدخل رمز المصادقة الثنائي (6 أرقام) أو رمز الاسترداد.'
                                : isFr
                                ? 'Entrez le code d’authentification à 6 chiffres ou un code de secours.'
                                : 'Enter your 6-digit authenticator code or recovery code.'}
                            </span>
                          </div>
                        </OnbNoticeRow>

                        {!pending2fa.mfaRecoveryRequired && (
                          <OnbRowGroup shakeKey={error ? errorShakeKey : undefined}>
                            <OnbFormRow
                              htmlFor="login-2fa-code"
                              label={isAr ? 'رمز التحقق' : isFr ? 'Code 2FA' : '2FA Code'}
                              divider={false}
                              invalid={Boolean(error)}
                            >
                              <input
                                id="login-2fa-code"
                                type="text"
                                autoComplete="one-time-code"
                                dir="ltr"
                                value={twoFaCode}
                                onChange={(e) => {
                                  setTwoFaCode(e.target.value);
                                  if (error) setError(null);
                                }}
                                disabled={isVerifying2fa}
                                placeholder="000 000"
                                className="onb-form-input font-mono tabular-nums"
                              />
                            </OnbFormRow>
                          </OnbRowGroup>
                        )}

                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            disabled={isVerifying2fa}
                            onClick={() => {
                              pendingCloudTokensRef.current = null;
                              setPending2fa(null);
                              setTwoFaCode('');
                              setError(null);
                            }}
                            className="onb-btn-secondary h-[44px] px-4 shrink-0"
                          >
                            {isAr ? 'رجوع' : isFr ? 'Retour' : 'Back'}
                          </button>
                          {!pending2fa.mfaRecoveryRequired && (
                            <button
                              type="submit"
                              disabled={isVerifying2fa}
                              className="onb-btn-primary flex-1 h-[44px]"
                            >
                              <span>
                                {isVerifying2fa
                                  ? isAr
                                    ? 'جارٍ التحقق...'
                                    : isFr
                                    ? 'Vérification...'
                                    : 'Verifying...'
                                  : isAr
                                  ? 'تحقق وسجّل الدخول'
                                  : isFr
                                  ? 'Vérifier et entrer'
                                  : 'Verify & Sign In'}
                              </span>
                              <ArrowRight
                                size={15}
                                strokeWidth={1.8}
                                aria-hidden="true"
                                className={isAr ? 'rotate-180' : ''}
                              />
                            </button>
                          )}
                        </div>
                      </form>
                    ) : (
                      <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-5">
                        {/* Single 2-row monochrome Inset Grouped Form (fixed 156px label column, zero leading icons) */}
                        <OnbRowGroup
                          shakeKey={error && (errorField === 'email' || errorField === 'password' || errorField === 'both') ? errorShakeKey : undefined}
                          style={{ '--cascade-idx': 3, '--cascade-step': '24ms' } as React.CSSProperties}
                          className="onb-cascade-item"
                        >
                          <OnbFormRow
                            htmlFor="login-work-email"
                            label={isAr ? 'البريد الإلكتروني' : isFr ? 'E-mail' : 'Work Email'}
                            invalid={Boolean(error) && (errorField === 'email' || errorField === 'both')}
                          >
                            <input
                              id="login-work-email"
                              name="email"
                              type="email"
                              autoComplete="email"
                              value={email}
                              onChange={(e) => {
                                setEmail(e.target.value);
                                if (error) setError(null);
                              }}
                              placeholder="name@company.com"
                              className="onb-form-input"
                            />
                          </OnbFormRow>

                          <OnbFormRow
                            htmlFor="login-password"
                            label={isAr ? 'كلمة المرور' : isFr ? 'Mot de passe' : 'Password'}
                            divider={false}
                            invalid={Boolean(error) && (errorField === 'password' || errorField === 'both')}
                          >
                            <input
                              id="login-password"
                              name="password"
                              type={showPassword ? 'text' : 'password'}
                              autoComplete="current-password"
                              value={password}
                              onChange={(e) => {
                                setPassword(e.target.value);
                                if (error) setError(null);
                              }}
                              placeholder="••••••••"
                              className="onb-form-input"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((v) => !v)}
                              aria-label={
                                showPassword
                                  ? isAr
                                    ? 'إخفاء كلمة المرور'
                                    : isFr
                                    ? 'Masquer le mot de passe'
                                    : 'Hide password'
                                  : isAr
                                  ? 'إظهار كلمة المرور'
                                  : isFr
                                  ? 'Afficher le mot de passe'
                                  : 'Show password'
                              }
                              className="shrink-0 ms-2 w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] transition-colors cursor-pointer"
                            >
                              {showPassword ? (
                                <EyeOff size={16} strokeWidth={1.6} aria-hidden="true" />
                              ) : (
                                <Eye size={16} strokeWidth={1.6} aria-hidden="true" />
                              )}
                            </button>
                          </OnbFormRow>
                        </OnbRowGroup>

                        <div
                          style={{ '--cascade-idx': 4, '--cascade-step': '24ms' } as React.CSSProperties}
                          className="onb-cascade-item flex flex-wrap items-center justify-between gap-3 px-0.5"
                        >
                          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none text-[14px] leading-[20px] font-normal text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] transition-colors">
                            <input
                              type="checkbox"
                              checked={rememberDevice}
                              onChange={(e) => setRememberDevice(e.target.checked)}
                              className="sr-only"
                            />
                            <span
                              aria-hidden="true"
                              className={`w-[16px] h-[16px] rounded-[4px] border flex items-center justify-center transition-colors shrink-0 ${
                                rememberDevice
                                  ? 'bg-[var(--onb-ink)] border-[var(--onb-ink)] text-white'
                                  : 'bg-white border-[rgba(20,17,15,0.28)]'
                              }`}
                            >
                              {rememberDevice && <Check size={11} strokeWidth={2.6} />}
                            </span>
                            <span>
                              {isAr
                                ? 'تذكر هذا الجهاز'
                                : isFr
                                ? 'Mémoriser ce terminal'
                                : 'Remember this terminal'}
                            </span>
                          </label>

                          <button
                            type="button"
                            onClick={handleOpenForgotPassword}
                            className="text-[14px] leading-[20px] font-medium text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] transition-colors cursor-pointer"
                          >
                            {isAr ? 'نسيت كلمة المرور؟' : isFr ? 'Mot de passe oublié ?' : 'Forgot password?'}
                          </button>
                        </div>

                        <button
                          type="submit"
                          disabled={isGoogleLoading}
                          style={{ '--cascade-idx': 5, '--cascade-step': '24ms' } as React.CSSProperties}
                          className="onb-cascade-item onb-btn-primary w-full h-[44px]"
                        >
                          <span>
                            {isAr ? 'دخول إلى مساحة العمل' : isFr ? 'Se connecter' : 'Sign In'}
                          </span>
                          <ArrowRight
                            size={15}
                            strokeWidth={1.8}
                            aria-hidden="true"
                            className={isAr ? 'rotate-180' : ''}
                          />
                        </button>
                      </form>
                    )}
                  </div>
                </div>

                {/* Bottom Links matching Step 0 quiet monochrome footer */}
                <div
                  style={{ '--cascade-idx': 6, '--cascade-step': '24ms' } as React.CSSProperties}
                  className="onb-cascade-item pt-5 border-t border-[var(--onb-hairline)] flex flex-col gap-3 shrink-0 w-full"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                    <button
                      type="button"
                      onClick={onStartOnboarding}
                      className="text-[14px] leading-[20px] font-medium text-[var(--onb-ink)] hover:underline transition-colors cursor-pointer shrink-0"
                    >
                      {isAr ? 'إنشاء مساحة عمل' : isFr ? 'Créer un espace' : 'Create a workspace'}
                    </button>

                    {!validReferralCode && !showReferralInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowReferralInput(true);
                          setManualReferralFeedback(null);
                        }}
                        className="text-[14px] leading-[20px] font-medium text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] transition-colors cursor-pointer shrink-0"
                      >
                        {isAr
                          ? 'هل لديك رمز دعوة؟'
                          : isFr
                          ? 'Code de parrainage ?'
                          : 'Have a referral code?'}
                      </button>
                    )}
                  </div>

                  {!validReferralCode && showReferralInput && (
                    <div className="flex flex-col gap-2">
                      <OnbRowGroup>
                        <OnbFormRow
                          htmlFor="login-referral-code"
                          label={isAr ? 'رمز الدعوة' : isFr ? 'Code' : 'Referral code'}
                          divider={false}
                        >
                          <div className="flex items-center gap-2 w-full">
                            <input
                              id="login-referral-code"
                              type="text"
                              dir="ltr"
                              value={manualReferralInput}
                              onChange={(e) => {
                                setManualReferralInput(e.target.value.toUpperCase());
                                setManualReferralFeedback(null);
                              }}
                              placeholder="ATR8K9M2"
                              maxLength={16}
                              className="onb-form-input font-mono text-[14px]"
                            />
                            <button
                              type="button"
                              onClick={() => void handleApplyManualReferral()}
                              className="onb-btn-primary !h-[32px] !px-3.5 !text-[13px] shrink-0"
                            >
                              {isAr ? 'تطبيق' : isFr ? 'Appliquer' : 'Apply'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowReferralInput(false);
                                setManualReferralFeedback(null);
                              }}
                              className="w-7 h-7 rounded-[6px] inline-flex items-center justify-center text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] cursor-pointer shrink-0"
                              aria-label="Close"
                            >
                              <X size={14} strokeWidth={1.8} />
                            </button>
                          </div>
                        </OnbFormRow>
                      </OnbRowGroup>
                      {manualReferralFeedback === 'invalid' && (
                        <OnbNoticeRow role="alert">
                          {isAr
                            ? 'رمز الدعوة غير صالح أو البرنامج متوقف حالياً.'
                            : isFr
                            ? 'Code de parrainage invalide ou programme inactif.'
                            : 'Invalid referral code or program is not active.'}
                        </OnbNoticeRow>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Real Password Recovery Modal (matching monochrome onboarding design) */}
      <KineticModalShell
        isOpen={forgotPasswordOpen}
        onClose={() => {
          if (!isSendingReset) setForgotPasswordOpen(false);
        }}
        maxWidthClass="max-w-md"
        zIndexClass="z-[9992]"
        scrimClassName="bg-black/35 backdrop-blur-[2px]"
      >
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="onb-pure-white-shell w-full rounded-[20px] !bg-[#FAF9F7] border border-[rgba(20,17,15,0.10)] p-6 text-[#14110F] flex flex-col gap-5"
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[18px] leading-[24px] font-semibold tracking-[-0.015em] text-[#14110F]">
              {isAr ? 'إعادة تعيين كلمة المرور' : isFr ? 'Réinitialiser le mot de passe' : 'Reset your password'}
            </h3>
            <button
              type="button"
              onClick={() => setForgotPasswordOpen(false)}
              className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6E6A65] hover:text-[#14110F] hover:bg-[rgba(20,17,15,0.05)] cursor-pointer transition-colors"
              aria-label="Close"
            >
              <X size={16} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>

          {resetSuccess ? (
            <div className="flex flex-col gap-4">
              <OnbNoticeRow role="status">
                {isAr
                  ? `تم إرسال رابط استرجاع كلمة المرور إلى ${resetEmail}.`
                  : isFr
                  ? `Un lien de réinitialisation a été envoyé à ${resetEmail}.`
                  : `A password reset link has been sent to ${resetEmail}.`}
              </OnbNoticeRow>
              <button
                type="button"
                className="onb-btn-primary w-full h-[42px]"
                onClick={() => setForgotPasswordOpen(false)}
              >
                {isAr ? 'العودة لتسجيل الدخول' : isFr ? 'Retour à la connexion' : 'Back to Sign In'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleForgotPasswordSubmit} className="flex flex-col gap-4">
              {resetError && (
                <OnbNoticeRow role="alert" shakeKey={resetErrorShakeKey}>
                  {resetError}
                </OnbNoticeRow>
              )}

              <OnbRowGroup shakeKey={resetError ? resetErrorShakeKey : undefined}>
                <OnbFormRow
                  htmlFor="login-reset-email"
                  label={isAr ? 'البريد' : isFr ? 'E-mail' : 'Email'}
                  divider={false}
                  invalid={Boolean(resetError)}
                >
                  <input
                    id="login-reset-email"
                    type="email"
                    autoFocus
                    value={resetEmail}
                    onChange={(e) => {
                      setResetEmail(e.target.value);
                      if (resetError) setResetError(null);
                    }}
                    placeholder="name@company.com"
                    className="onb-form-input"
                  />
                </OnbFormRow>
              </OnbRowGroup>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  className="onb-btn-secondary flex-1 h-[42px]"
                  disabled={isSendingReset}
                  onClick={() => setForgotPasswordOpen(false)}
                >
                  {isAr ? 'إلغاء' : isFr ? 'Annuler' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="onb-btn-primary flex-1 h-[42px]"
                  disabled={isSendingReset}
                >
                  {isSendingReset
                    ? isAr
                      ? 'جارٍ الإرسال...'
                      : isFr
                      ? 'Envoi...'
                      : 'Sending...'
                    : isAr
                    ? 'إرسال الرابط'
                    : isFr
                    ? 'Envoyer le lien'
                    : 'Send link'}
                </button>
              </div>
            </form>
          )}
        </div>
      </KineticModalShell>

      {/* Multi-Branch Space Selector Modal */}
      <LoginSpaceSelectorModal
        isOpen={Boolean(
          (pendingSpacePick && pendingSpacePick.spaces.length > 1) ||
            (pendingLoginSpaceSelection && pendingLoginSpaceSelection.spaces.length > 1)
        )}
        email={pendingSpacePick?.email || pendingLoginSpaceSelection?.email || email.trim()}
        spaces={pendingSpacePick?.spaces || pendingLoginSpaceSelection?.spaces || []}
        language={language}
        isSubmitting={isEnteringSpace}
        error={spacePickError}
        onSelect={handleSpaceSelect}
        onCancel={handleSpaceCancel}
      />
    </OnboardingBackdrop>
  );
};
