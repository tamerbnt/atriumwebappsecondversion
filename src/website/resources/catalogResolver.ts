import type { BusinessSiteRecord, SiteCatalogItem } from '../../types';

export interface SiteCatalogSyncConfig {
  syncCatalog?: boolean;
  syncPrices?: boolean;
  syncStock?: boolean;
  autoHideOutOfStock?: boolean;
  showPriceOnRequest?: boolean;
  [key: string]: unknown;
}

export function getSiteSyncConfig(site: BusinessSiteRecord | null | undefined): SiteCatalogSyncConfig {
  const draft = (site?.draftContent ?? {}) as Record<string, unknown>;
  const raw = (draft.syncConfig ?? draft.catalogSyncConfig ?? {}) as SiteCatalogSyncConfig;
  return {
    syncCatalog: raw.syncCatalog !== false,
    syncPrices: raw.syncPrices !== false,
    syncStock: raw.syncStock !== false,
    autoHideOutOfStock: Boolean(raw.autoHideOutOfStock),
    showPriceOnRequest: Boolean(raw.showPriceOnRequest),
    ...raw,
  };
}

export function getCatalogSyncKey(item: Partial<SiteCatalogItem> | Record<string, unknown>): string {
  const rec = item as Record<string, unknown>;
  return String(rec.syncKey ?? rec.sourceId ?? rec.id ?? '');
}

export function resolveCatalogUnitPriceCentimes(
  item: Partial<SiteCatalogItem> | Record<string, unknown> | null | undefined
): number {
  if (!item) return 0;
  const rec = item as Record<string, unknown>;
  if (typeof rec.priceCentimes === 'number' && Number.isFinite(rec.priceCentimes)) {
    return Math.max(0, Math.round(rec.priceCentimes));
  }
  if (typeof rec.unitPriceCentimes === 'number' && Number.isFinite(rec.unitPriceCentimes)) {
    return Math.max(0, Math.round(rec.unitPriceCentimes));
  }
  if (typeof rec.price === 'number' && Number.isFinite(rec.price)) {
    return Math.max(0, Math.round(rec.price * 100));
  }
  return 0;
}

export function resolveEffectiveCatalogForSite(
  site: BusinessSiteRecord | null | undefined,
  _options?: Record<string, unknown>
): SiteCatalogItem[] {
  if (!site) return [];
  const draft = (site.draftContent ?? {}) as Record<string, unknown>;
  const rawItems = Array.isArray(draft.catalogItems)
    ? (draft.catalogItems as SiteCatalogItem[])
    : Array.isArray((site as unknown as Record<string, unknown>).catalogItems)
      ? ((site as unknown as Record<string, unknown>).catalogItems as SiteCatalogItem[])
      : [];
  return rawItems.filter((item) => item && (item as unknown as Record<string, unknown>).isVisible !== false);
}
