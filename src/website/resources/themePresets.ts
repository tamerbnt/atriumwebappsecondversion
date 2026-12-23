import type { SiteBackgroundTreatment } from '../../types';

export const PDF_DARK_ANCHOR_BG = '#0E0B0A';

export interface BackgroundPresetSpec {
  id: SiteBackgroundTreatment;
  label: { fr: string; ar: string; en: string };
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  border: string;
  isDark: boolean;
}

export const GLOBAL_BACKGROUND_PRESETS: Record<string, BackgroundPresetSpec> = {
  light_paper: {
    id: 'light_paper' as SiteBackgroundTreatment,
    label: { fr: 'Papier clair', ar: 'ورق فاتح', en: 'Light Paper' },
    bg: '#FBF8F5',
    surface: '#FFFFFF',
    ink: '#14110F',
    muted: '#5D554E',
    border: '#E4DCD5',
    isDark: false,
  },
  warm_stone: {
    id: 'warm_stone' as SiteBackgroundTreatment,
    label: { fr: 'Pierre chaude', ar: 'حجر دافئ', en: 'Warm Stone' },
    bg: '#F3ECE4',
    surface: '#FAF6F0',
    ink: '#14110F',
    muted: '#5C5249',
    border: '#DDD2C5',
    isDark: false,
  },
  dark_espresso: {
    id: 'dark_espresso' as SiteBackgroundTreatment,
    label: { fr: 'Expresso sombre', ar: 'إسبريسو داكن', en: 'Dark Espresso' },
    bg: '#14110F',
    surface: '#1E1916',
    ink: '#FBF8F5',
    muted: '#B8ADA3',
    border: '#2E2723',
    isDark: true,
  },
  noir_stage: {
    id: 'noir_stage' as SiteBackgroundTreatment,
    label: { fr: 'Noir scène', ar: 'أسود مسرحي', en: 'Noir Stage' },
    bg: '#0E0B0A',
    surface: '#181412',
    ink: '#F5EFE8',
    muted: '#A89F96',
    border: '#2B2420',
    isDark: true,
  },
  mist_slate: {
    id: 'mist_slate' as SiteBackgroundTreatment,
    label: { fr: 'Ardoise douce', ar: 'رمادي ناعم', en: 'Mist Slate' },
    bg: '#F4F6F8',
    surface: '#FFFFFF',
    ink: '#14171A',
    muted: '#54606B',
    border: '#DCE2E8',
    isDark: false,
  },
  amber_glow: {
    id: 'amber_glow' as SiteBackgroundTreatment,
    label: { fr: 'Ambre doux', ar: 'عنبر دافئ', en: 'Amber Glow' },
    bg: '#FFF8E8',
    surface: '#FFFFFF',
    ink: '#1A140C',
    muted: '#665846',
    border: '#EBDAB6',
    isDark: false,
  },
};

function parseHexRgb(hex: string): [number, number, number] {
  const clean = (hex || '#000000').replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

export function ensureAccessibleInk(bgHex: string, preferredInk?: string): string {
  if (preferredInk && getContrastRatio(preferredInk, bgHex) >= 4.5) return preferredInk;
  const darkInk = '#14110F';
  const lightInk = '#FBF8F5';
  return getContrastRatio(darkInk, bgHex) >= getContrastRatio(lightInk, bgHex) ? darkInk : lightInk;
}

export function ensureAccessibleAccent(accentHex: string, bgHex: string): string {
  const candidate = /^#[0-9a-f]{3,6}$/i.test(accentHex || '') ? accentHex : '#CF5A2E';
  if (getContrastRatio(candidate, bgHex) >= 3.0) return candidate;
  return relativeLuminance(bgHex) > 0.5 ? '#A83F1A' : '#F2B632';
}

export function resolveModuleSurface(
  globalBg: string | SiteBackgroundTreatment | undefined,
  moduleBg?: string | null
): BackgroundPresetSpec {
  const base =
    (typeof globalBg === 'string' && GLOBAL_BACKGROUND_PRESETS[globalBg]) ||
    GLOBAL_BACKGROUND_PRESETS.light_paper;
  if (moduleBg && GLOBAL_BACKGROUND_PRESETS[moduleBg]) {
    return GLOBAL_BACKGROUND_PRESETS[moduleBg];
  }
  if (moduleBg && /^#[0-9a-f]{3,6}$/i.test(moduleBg)) {
    const ink = ensureAccessibleInk(moduleBg);
    const isDark = relativeLuminance(moduleBg) < 0.35;
    return {
      ...base,
      bg: moduleBg,
      surface: isDark ? '#1E1916' : '#FFFFFF',
      ink,
      muted: isDark ? '#B8ADA3' : '#5D554E',
      border: isDark ? '#2E2723' : '#E4DCD5',
      isDark,
    };
  }
  return base;
}
