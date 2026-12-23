import React from 'react';
import type { SiteModuleConfig } from '../../types';
import {
  extractLocationsFromSite,
  extractTeamFromSite,
  getPrimaryFormTargetId,
  hasCollectionSectionContent,
  pickLocalized,
  type OpenFormModalOptions,
  type SiteRenderContext,
  type SiteSubmissionPayload,
} from './types';

export {
  extractLocationsFromSite,
  extractTeamFromSite,
  getPrimaryFormTargetId,
  hasCollectionSectionContent,
  pickLocalized,
  type OpenFormModalOptions,
  type SiteRenderContext,
  type SiteSubmissionPayload,
};

interface GenericSectionProps {
  ctx: SiteRenderContext;
  mod?: SiteModuleConfig;
  [key: string]: unknown;
}

function makeSection(name: string): React.FC<GenericSectionProps> {
  const Comp: React.FC<GenericSectionProps> = ({ mod }) => {
    const heading = (mod as unknown as { title?: string } | undefined)?.title;
    if (!heading && name !== 'HeroSection' && name !== 'HeaderNav' && name !== 'FooterSection') {
      return null;
    }
    return React.createElement(
      'section',
      { id: mod?.id, 'data-section': name, className: 'py-8 px-6 max-w-6xl mx-auto' },
      heading ? React.createElement('h2', { className: 'text-2xl font-bold mb-4' }, heading) : null
    );
  };
  Comp.displayName = name;
  return Comp;
}

export const HeaderNav = makeSection('HeaderNav');
export const HeroSection = makeSection('HeroSection');
export const StatsBandSection = makeSection('StatsBandSection');
export const FeatureCardsSection = makeSection('FeatureCardsSection');
export const ListingsSection = makeSection('ListingsSection');
export const PriceListSection = makeSection('PriceListSection');
export const PlansSection = makeSection('PlansSection');
export const StepsSection = makeSection('StepsSection');
export const ScheduleSection = makeSection('ScheduleSection');
export const AvailabilityCalendarSection = makeSection('AvailabilityCalendarSection');
export const MilestonesSection = makeSection('MilestonesSection');
export const TeamSection = makeSection('TeamSection');
export const TestimonialsSection = makeSection('TestimonialsSection');
export const LogoStripSection = makeSection('LogoStripSection');
export const GallerySection = makeSection('GallerySection');
export const FaqSection = makeSection('FaqSection');
export const TrackerSection = makeSection('TrackerSection');
export const VisitMapSection = makeSection('VisitMapSection');
export const FormSection = makeSection('FormSection');
export const FinalCtaSection = makeSection('FinalCtaSection');
export const FooterSection: React.FC<GenericSectionProps> = ({ ctx, mod }) =>
  React.createElement(
    'footer',
    { id: mod?.id, className: 'py-10 px-6 text-center text-sm opacity-75 border-t border-black/10' },
    React.createElement('div', null, `© ${new Date().getFullYear()} ${ctx?.businessName || 'Atrium'}`)
  );
