import type { BusinessSiteRecord } from '../../types';

export const CATEGORY_TEST_FIXTURES: Record<string, Record<string, unknown>> = {};

export function buildSiteRecordFromFixture(category: string): Partial<BusinessSiteRecord> {
  return {
    id: `fixture-${category}`,
    context: category as BusinessSiteRecord['context'],
    slug: `demo-${category.replace(/_/g, '-')}`,
    defaultLang: 'fr',
  };
}
