import type { BusinessSiteRecord, SiteCatalogItem } from '../../types';

export function resolveFeatureCards(site: BusinessSiteRecord | null | undefined): Array<Record<string, unknown>> {
  const draft = (site?.draftContent ?? {}) as Record<string, unknown>;
  return Array.isArray(draft.featureCards) ? (draft.featureCards as Array<Record<string, unknown>>) : [];
}

export function resolveListingCatalogItems(
  catalog: SiteCatalogItem[],
  _site?: BusinessSiteRecord | null
): SiteCatalogItem[] {
  return Array.isArray(catalog) ? catalog : [];
}

export function resolvePlansData(site: BusinessSiteRecord | null | undefined): Array<Record<string, unknown>> {
  const draft = (site?.draftContent ?? {}) as Record<string, unknown>;
  return Array.isArray(draft.plans) ? (draft.plans as Array<Record<string, unknown>>) : [];
}

export function resolvePriceListCatalogItems(
  catalog: SiteCatalogItem[],
  _site?: BusinessSiteRecord | null
): SiteCatalogItem[] {
  return Array.isArray(catalog) ? catalog : [];
}
