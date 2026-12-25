import React, { useMemo, useState } from 'react';
import { ArrowRight, Eye, EyeOff, LogOut } from 'lucide-react';
import type { SupportedLanguage } from '../../types/index';
import { authService } from '../../lib/supabase/services/authService';
import {
  evaluatePasswordStrength,
  validateStaffPassword,
} from '../../utils/passwordSecurity';
import { OnbFormRow, OnbNoticeRow, OnbRowGroup } from './OnboardingRowSystem';

export interface OnboardingPasswordStepProps {
  language: SupportedLanguage;
  email?: string;
  onSuccess: () => void | Promise<void>;
  onSignOut?: () => void | Promise<void>;
  submitLabel?: string;
  showSecurityHint?: boolean;
  compact?: boolean;
}

export const OnboardingPasswordStep: React.FC<OnboardingPasswordStepProps> = ({
  language,
  email,
  onSuccess,
  onSignOut,
  submitLabel,
  compact = false,
}) => {
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorShakeKey, setErrorShakeKey] = useState(0);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const strengthLabel = useMemo(() => {
    switch (strength.key) {
      case 'weak':
        return isAr ? 'ضعيفة' : isFr ? 'Faible' : 'Weak';
      case 'fair':
        return isAr ? 'متوسطة' : isFr ? 'Correct' : 'Fair';
      case 'strong':
        return isAr ? 'قوية' : isFr ? 'Fort' : 'Strong';
      case 'excellent':
        return isAr ? 'ممتازة' : isFr ? 'Excellent' : 'Excellent';
      default:
        return '';
    }
  }, [strength.key, isAr, isFr]);

  const triggerError = (msg: string) => {
    setError(msg);
    setErrorShakeKey((k) => k + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);

    const check = validateStaffPassword({
      password,
      confirmPassword,
      required: true,
      email,
      language,
    });
    if (!check.ok) {
      triggerError(
        check.error ||
          check.confirmError ||
          (isAr
            ? 'كلمة المرور غير صالحة.'
            : isFr
            ? 'Mot de passe invalide.'
            : 'Invalid password.')
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authService.setInitialPassword({
        password,
        confirmPassword,
        email,
        language,
      });
      if (!res.ok) {
        if (res.alreadySet) {
          await onSuccess();
          return;
        }
        triggerError(
          res.error ||
            (isAr
              ? 'تعذر حفظ كلمة المرور. يرجى المحاولة مجدداً.'
              : isFr
              ? 'Impossible d’enregistrer le mot de passe. Veuillez réessayer.'
              : 'Unable to save your password. Please try again.')
        );
        return;
      }
      await onSuccess();
    } catch (err: any) {
      triggerError(
        err?.message ||
          (isAr
            ? 'حدث خطأ غير متوقع.'
            : isFr
            ? 'Une erreur inattendue est survenue.'
            : 'An unexpected error occurred.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      data-testid="onb-password-step"
      className={`flex flex-col w-full max-w-[440px] mx-auto ${compact ? 'gap-4' : 'gap-6'}`}
    >
      {error && (
        <OnbNoticeRow key={errorShakeKey} role="alert">
          {error}
        </OnbNoticeRow>
      )}

      <div
        style={{ '--cascade-idx': 2, '--cascade-step': '24ms' } as React.CSSProperties}
        className="onb-cascade-item flex flex-col gap-3"
      >
        <OnbRowGroup>
          <OnbFormRow
            htmlFor="onb-new-password"
            label={isAr ? 'كلمة المرور الجديدة' : isFr ? 'Mot de passe' : 'New Password'}
          >
            <input
              id="onb-new-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder={
                isAr ? '10 أحرف على الأقل' : isFr ? '10 caractères min.' : 'Min. 10 characters'
              }
              required
              className="onb-form-input"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={
                showPassword
                  ? isAr ? 'إخفاء كلمة المرور' : isFr ? 'Masquer' : 'Hide password'
                  : isAr ? 'إظهار كلمة المرور' : isFr ? 'Afficher' : 'Show password'
              }
              className="shrink-0 ms-2 p-1.5 text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] transition-colors cursor-pointer"
            >
              {showPassword ? (
                <EyeOff size={16} strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <Eye size={16} strokeWidth={1.6} aria-hidden="true" />
              )}
            </button>
          </OnbFormRow>

          <OnbFormRow
            htmlFor="onb-confirm-password"
            label={isAr ? 'تأكيد كلمة المرور' : isFr ? 'Confirmation' : 'Confirm'}
            divider={false}
          >
            <input
              id="onb-confirm-password"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder={
                isAr ? 'أعد الإدخال' : isFr ? 'Répétez le mot de passe' : 'Re-enter password'
              }
              required
              className="onb-form-input"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={
                showConfirm
                  ? isAr ? 'إخفاء كلمة المرور' : isFr ? 'Masquer' : 'Hide password'
                  : isAr ? 'إظهار كلمة المرور' : isFr ? 'Afficher' : 'Show password'
              }
              className="shrink-0 ms-2 p-1.5 text-[var(--onb-ink-muted)] hover:text-[var(--onb-ink)] transition-colors cursor-pointer"
            >
              {showConfirm ? (
                <EyeOff size={16} strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <Eye size={16} strokeWidth={1.6} aria-hidden="true" />
              )}
            </button>
          </OnbFormRow>
        </OnbRowGroup>

        {/* Monochrome hairline 4-segment strength rule */}
        {password.length > 0 && (
          <div className="flex items-center gap-3 px-1">
            <div className="flex items-center gap-1.5 flex-1">
              {[1, 2, 3, 4].map((level) => (
                <span
                  key={level}
                  className="h-[2px] flex-1 rounded-full transition-colors duration-150"
                  style={{
                    backgroundColor:
                      strength.score >= level
                        ? '#14110F'
                        : 'rgba(20, 17, 15, 0.14)',
                  }}
                />
              ))}
            </div>
            <span className="text-[13px] leading-[18px] font-medium text-[var(--onb-ink-muted)] shrink-0">
              {strengthLabel}
            </span>
          </div>
        )}
      </div>

      <div
        style={{ '--cascade-idx': 3, '--cascade-step': '24ms' } as React.CSSProperties}
        className="onb-cascade-item flex flex-col gap-3"
      >
        <button
          type="submit"
          disabled={isSubmitting}
          className="onb-btn-primary w-full h-[44px]"
        >
          <span>
            {isSubmitting
              ? isAr
                ? 'جارٍ الحفظ...'
                : isFr
                ? 'Enregistrement...'
                : 'Saving...'
              : submitLabel ||
                (isAr
                  ? 'حفظ والمتابعة'
                  : isFr
                  ? 'Enregistrer et continuer'
                  : 'Save and continue')}
          </span>
          {!isSubmitting && (
            <ArrowRight
              size={16}
              strokeWidth={1.8}
              className={isAr ? 'rotate-180' : ''}
              aria-hidden="true"
            />
          )}
        </button>

        {onSignOut && (
          <button
            type="button"
            onClick={() => void onSignOut()}
            disabled={isSubmitting}
            className="onb-btn-ghost w-full"
          >
            <LogOut size={14} strokeWidth={1.6} aria-hidden="true" />
            <span>
              {isAr
                ? 'استخدام حساب آخر'
                : isFr
                ? 'Utiliser un autre compte'
                : 'Use another account'}
            </span>
          </button>
        )}
      </div>
    </form>
  );
};
