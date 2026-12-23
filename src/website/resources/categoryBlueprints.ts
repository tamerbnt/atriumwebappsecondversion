import type { BusinessSiteRecord, SiteModuleConfig, SiteSectionKind } from '../../types';

export interface CategoryBlueprint {
  category: string;
  accentHex: string;
  defaultModules: SiteModuleConfig[];
  label?: { fr: string; ar: string; en: string };
}

export interface AddableSectionMeta {
  kind: SiteSectionKind;
  label: { fr: string; ar: string; en: string };
  description?: { fr: string; ar: string; en: string };
}

const DEFAULT_KINDS: SiteSectionKind[] = [
  'header',
  'hero',
  'stats_band',
  'feature_cards',
  'listings',
  'price_list',
  'plans',
  'steps',
  'team',
  'testimonials',
  'gallery',
  'faq',
  'visit_map',
  'form',
  'final_cta',
  'footer',
];

function makeModule(kind: SiteSectionKind, order: number): SiteModuleConfig {
  return {
    id: `mod-${kind}`,
    kind,
    enabled: true,
    order,
    locked: kind === 'header' || kind === 'hero' || kind === 'final_cta' || kind === 'footer',
  } as unknown as SiteModuleConfig;
}

export const ADDABLE_SECTION_CATALOG: AddableSectionMeta[] = [
  { kind: 'stats_band', label: { fr: 'Chiffres clés', ar: 'أرقام رئيسية', en: 'Key Stats' } },
  { kind: 'feature_cards', label: { fr: 'Atouts', ar: 'المزايا', en: 'Features' } },
  { kind: 'listings', label: { fr: 'Catalogue', ar: 'الكتالوج', en: 'Listings' } },
  { kind: 'price_list', label: { fr: 'Tarifs', ar: 'الأسعار', en: 'Price List' } },
  { kind: 'plans', label: { fr: 'Formules', ar: 'الباقات', en: 'Plans' } },
  { kind: 'steps', label: { fr: 'Étapes', ar: 'الخطوات', en: 'Steps' } },
  { kind: 'schedule', label: { fr: 'Horaires', ar: 'المواعيد', en: 'Schedule' } },
  { kind: 'availability_calendar', label: { fr: 'Disponibilités', ar: 'التوفر', en: 'Availability' } },
  { kind: 'milestones', label: { fr: 'Jalons', ar: 'المراحل', en: 'Milestones' } },
  { kind: 'team', label: { fr: 'Équipe', ar: 'الفريق', en: 'Team' } },
  { kind: 'testimonials', label: { fr: 'Témoignages', ar: 'الشهادات', en: 'Testimonials' } },
  { kind: 'logo_strip', label: { fr: 'Partenaires', ar: 'الشركاء', en: 'Logos' } },
  { kind: 'gallery', label: { fr: 'Galerie', ar: 'المعرض', en: 'Gallery' } },
  { kind: 'faq', label: { fr: 'FAQ', ar: 'الأسئلة الشائعة', en: 'FAQ' } },
  { kind: 'tracker', label: { fr: 'Suivi', ar: 'التتبع', en: 'Tracker' } },
  { kind: 'visit_map', label: { fr: 'Carte & Accès', ar: 'الخريطة والموقع', en: 'Visit & Map' } },
  { kind: 'form', label: { fr: 'Formulaire', ar: 'النموذج', en: 'Form' } },
];

const CATEGORY_ACCENTS: Record<string, string> = {
  membership_session: '#E8473F',
  appointment_service: '#D44A8E',
  pos_inventory: '#F28A2E',
  project_milestone: '#3B6FD4',
  rental_booking: '#1F9E95',
  education_cohort: '#6E4BC4',
  freelance_solo: '#E8473F',
  trading_commercial: '#F28A2E',
  medical_clinic: '#1F9E95',
  legal_accounting: '#6E4BC4',
  auto_garage: '#E8473F',
  real_estate: '#4CAF6D',
  manufacturing_production: '#F28A2E',
  logistics_delivery: '#3B6FD4',
  construction_contractor: '#D97706',
  agriculture_farming: '#4CAF6D',
};

export const CATEGORY_BLUEPRINTS: Record<string, CategoryBlueprint> = Object.fromEntries(
  Object.entries(CATEGORY_ACCENTS).map(([category, accentHex]) => [
    category,
    {
      category,
      accentHex,
      defaultModules: DEFAULT_KINDS.map((kind, i) => makeModule(kind, i)),
    },
  ])
);

export function getCategoryBlueprint(category: string): CategoryBlueprint {
  return CATEGORY_BLUEPRINTS[category] || CATEGORY_BLUEPRINTS.pos_inventory;
}

export function createDefaultModuleForKind(
  kind: SiteSectionKind,
  order = 0
): SiteModuleConfig {
  return makeModule(kind, order);
}

export function resolveOrderedModules(
  site: BusinessSiteRecord | null | undefined,
  category?: string
): SiteModuleConfig[] {
  const bp = getCategoryBlueprint(category || site?.context || 'pos_inventory');
  const raw = (site?.draftContent as Record<string, unknown> | undefined)?.modules;
  const list = Array.isArray(raw) && raw.length > 0 ? (raw as SiteModuleConfig[]) : bp.defaultModules;
  return [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}
