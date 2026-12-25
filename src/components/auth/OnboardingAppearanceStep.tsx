import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import type { AppPalette, AppTheme, AppThemeMode, SupportedLanguage } from '../../types/index';
import { OnbChoiceRow, OnbRowGroup } from './OnboardingRowSystem';

export interface OnboardingAppearanceStepProps {
  language: SupportedLanguage;
  theme: AppTheme;
  themeMode: AppThemeMode;
  palette: AppPalette;
  onSelectThemeMode: (mode: AppThemeMode, event: React.MouseEvent<HTMLButtonElement>) => void;
  onSelectPalette: (palette: AppPalette, event: React.MouseEvent<HTMLButtonElement>) => void;
}

interface PaletteOption {
  id: AppPalette;
  name: string;
}

const ONBOARDING_PALETTES: ReadonlyArray<PaletteOption> = [
  { id: 'default', name: 'Atrium Default' },
  { id: 'calm', name: 'Calm' },
  { id: 'color', name: 'Colorful' },
  { id: 'pro', name: 'Professional' },
  { id: 'dune', name: 'Dune' },
  { id: 'orchid', name: 'Orchid' },
  { id: 'cobalt', name: 'Cobalt' },
  { id: 'mocha', name: 'Mocha' },
  { id: 'emerald', name: 'Emerald' },
  { id: 'signal', name: 'Signal' },
  { id: 'glacier', name: 'Glacier' },
  { id: 'ruby', name: 'Ruby' },
];

export const OnboardingAppearanceStep: React.FC<OnboardingAppearanceStepProps> = ({
  language,
  theme,
  themeMode,
  palette,
  onSelectThemeMode,
  onSelectPalette,
}) => {
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const modeOptions: ReadonlyArray<{
    mode: AppThemeMode;
    title: string;
    icon: React.ReactNode;
  }> = [
    {
      mode: 'dark',
      title: isAr ? 'داكن' : isFr ? 'Sombre' : 'Dark',
      icon: <Moon size={18} strokeWidth={1.5} />,
    },
    {
      mode: 'light',
      title: isAr ? 'فاتح' : isFr ? 'Clair' : 'Light',
      icon: <Sun size={18} strokeWidth={1.5} />,
    },
    {
      mode: 'auto',
      title: isAr ? 'تلقائي' : isFr ? 'Automatique' : 'System Auto',
      icon: <Monitor size={18} strokeWidth={1.5} />,
    },
  ];

  return (
    <div
      data-testid="onb-appearance-step"
      className="w-full max-w-[640px] mx-auto flex flex-col gap-6 text-start"
    >
      {/* Group 1: Display Mode (3 monochrome rows with 52px inset dividers) */}
      <OnbRowGroup
        role="group"
        style={{ '--cascade-idx': 2, '--cascade-step': '24ms' } as React.CSSProperties}
        className="onb-cascade-item"
      >
        {modeOptions.map((opt, idx) => (
          <OnbChoiceRow
            key={opt.mode}
            data-testid={`onb-theme-mode-${opt.mode}`}
            selected={themeMode === opt.mode}
            height={56}
            leadingIcon={opt.icon}
            divider={idx < modeOptions.length - 1}
            onClick={(e) => onSelectThemeMode(opt.mode, e)}
          >
            {opt.title}
          </OnbChoiceRow>
        ))}
      </OnbRowGroup>

      {/* Group 2: Unified 2-Column Palette Hairline Grid */}
      <OnbRowGroup
        twoColumn
        role="group"
        style={{ '--cascade-idx': 3, '--cascade-step': '24ms' } as React.CSSProperties}
        className="onb-cascade-item"
      >
        {ONBOARDING_PALETTES.map((pal) => {
          const isSelected = palette === pal.id;
          return (
            <OnbChoiceRow
              key={pal.id}
              data-testid={`onb-palette-${pal.id}`}
              selected={isSelected}
              height={48}
              divider
              onClick={(e) => onSelectPalette(pal.id, e)}
              trailing={
                <span
                  data-pal={pal.id}
                  data-theme={theme}
                  data-mode={theme}
                  aria-hidden="true"
                  className="inline-flex items-center overflow-hidden rounded-[4px] border border-[rgba(20,17,15,0.12)] shrink-0"
                  style={{ width: 28, height: 12 }}
                >
                  <span style={{ backgroundColor: 'var(--app)' }} className="w-1/3 h-full" />
                  <span style={{ backgroundColor: 'var(--pri)' }} className="w-1/3 h-full" />
                  <span style={{ backgroundColor: 'var(--ink)' }} className="w-1/3 h-full" />
                </span>
              }
            >
              <span className="truncate block text-[15px]">{pal.name}</span>
            </OnbChoiceRow>
          );
        })}
      </OnbRowGroup>
    </div>
  );
};
