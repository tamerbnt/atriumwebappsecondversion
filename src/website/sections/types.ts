import type {
  BusinessSiteRecord,
  SiteLocationRecord,
  SiteModuleConfig,
  SiteTeamMemberRecord,
  WebsiteLanguage,
} from '../../types';

export interface OpenFormModalOptions {
  kind?: string;
  title?: string;
  subtitle?: string;
  submitLabel?: string;
  defaultItemId?: string;
  defaultItemName?: string;
  defaultItemPrice?: number;
  formKind?: string;
  mode?: string;
  [key: string]: unknown;
}

export interface SiteSubmissionPayload {
  kind?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  wilayaCode?: string;
  address?: string;
  notes?: string;
  items?: Array<{ id?: string; name?: string; qty?: number; unitPrice?: number }>;
  voucherCode?: string;
  [key: string]: unknown;
}

export interface SiteRenderContext {
  site: BusinessSiteRecord;
  businessName: string;
  lang: WebsiteLanguage;
  [key: string]: unknown;
}

export function pickLocalized(
  lang: WebsiteLanguage,
  values: { fr?: string | null; ar?: string | null; en?: string | null },
  fallback = ''
): string {
  if (lang === 'ar') return (values.ar || values.fr || values.en || fallback || '').trim();
  if (lang === 'en') return (values.en || values.fr || values.ar || fallback || '').trim();
  return (values.fr || values.en || values.ar || fallback || '').trim();
}

export function extractLocationsFromSite(site: BusinessSiteRecord | null | undefined): SiteLocationRecord[] {
  if (!site) return [];
  const customLocs = site.draftContent?.locations;
  if (Array.isArray(customLocs) && customLocs.length > 0) {
    return customLocs.map((l) => ({
      ...l,
      name: l.name || l.labelFr || site.slug,
      address: l.address || l.addressFr || site.settings?.addressFr || '',
    }));
  }
  const addr = site.settings?.addressFr || site.settings?.addressAr;
  if (!addr && !site.settings?.phone) return [];
  return [
    {
      id: 'primary-location',
      name: site.slug,
      labelFr: site.slug,
      address: addr || '',
      addressFr: site.settings?.addressFr || '',
      addressAr: site.settings?.addressAr || '',
      formattedAddress: addr || '',
      phone: site.settings?.phone,
      wilayaCode: site.settings?.wilayaCode,
      lat: Number.NaN,
      lng: Number.NaN,
      isPrimary: true,
    },
  ];
}

export function extractTeamFromSite(site: BusinessSiteRecord | null | undefined): SiteTeamMemberRecord[] {
  if (!site) return [];
  const explicit = site.draftContent?.teamMembers;
  if (Array.isArray(explicit) && explicit.length > 0) {
    return explicit.filter((m) => m.isVisible !== false);
  }
  const practitioners = site.draftContent?.practitionerList;
  if (Array.isArray(practitioners) && practitioners.length > 0) {
    return practitioners.map((p, idx) => ({
      id: p.staffId || `prac-${idx}`,
      staffId: p.staffId,
      name: p.name,
      roleFr: p.specialtyFr,
      roleAr: p.specialtyAr,
      roleEn: p.specialtyFr,
      avatarUrl: p.avatarUrl,
      isVisible: true,
    }));
  }
  return [];
}

export function getPrimaryFormTargetId(modules: SiteModuleConfig[]): string {
  const formMod = modules.find((m) => m.enabled && m.kind === 'form');
  return formMod?.id || 'sec-form';
}

export function hasCollectionSectionContent(
  mod: SiteModuleConfig | null | undefined,
  _site: BusinessSiteRecord | null | undefined
): boolean {
  if (!mod) return false;
  return mod.enabled !== false;
}
