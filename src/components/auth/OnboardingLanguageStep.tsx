import React from 'react';
import type { SupportedLanguage } from '../../types/index';
import { OnbChoiceRow, OnbRowGroup } from './OnboardingRowSystem';

export interface OnboardingLanguageStepProps {
  language: SupportedLanguage;
  onSelectLanguage: (lang: SupportedLanguage) => void;
}

interface LanguageOption {
  code: SupportedLanguage;
  nativeName: string;
}

const LANGUAGE_OPTIONS: ReadonlyArray<LanguageOption> = [
  { code: 'fr', nativeName: 'Français' },
  { code: 'en', nativeName: 'English' },
  { code: 'ar', nativeName: 'العربية' },
];

export const OnboardingLanguageStep: React.FC<OnboardingLanguageStepProps> = ({
  language,
  onSelectLanguage,
}) => {
  return (
    <div
      data-testid="onb-language-step"
      className="w-full max-w-[440px] mx-auto"
    >
      <OnbRowGroup
        role="group"
        style={{ '--cascade-idx': 2, '--cascade-step': '24ms' } as React.CSSProperties}
        className="onb-cascade-item"
      >
        {LANGUAGE_OPTIONS.map((opt, idx) => {
          const isSelected = language === opt.code;
          return (
            <OnbChoiceRow
              key={opt.code}
              data-testid={`onb-lang-${opt.code}`}
              selected={isSelected}
              height={56}
              divider={idx < LANGUAGE_OPTIONS.length - 1}
              onClick={() => onSelectLanguage(opt.code)}
            >
              <span
                className="text-[17px] leading-[22px] block"
                style={{
                  fontFamily: opt.code === 'ar' ? "'Cairo', var(--font-sans)" : 'var(--font-sans)',
                  letterSpacing: opt.code === 'ar' ? '0' : '-0.012em',
                }}
              >
                {opt.nativeName}
              </span>
            </OnbChoiceRow>
          );
        })}
      </OnbRowGroup>
    </div>
  );
};
