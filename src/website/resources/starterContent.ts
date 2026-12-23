import type { BusinessSiteRecord, SiteSectionKind } from '../../types';

export function countEmptyFillableSections(_site: BusinessSiteRecord | null | undefined): number {
  return 0;
}

export function populateSectionStarterData(
  site: BusinessSiteRecord,
  _sectionKind: SiteSectionKind
): BusinessSiteRecord {
  return site;
}

export function populateAllEmptyCustomSections(
  site: BusinessSiteRecord
): { site: BusinessSiteRecord; filledCount: number } {
  return { site, filledCount: 0 };
}
