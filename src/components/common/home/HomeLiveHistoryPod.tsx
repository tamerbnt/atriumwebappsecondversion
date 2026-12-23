import React, { useEffect, useMemo, useState } from 'react';
import { History } from 'lucide-react';
import { EmptyState } from '../../../atrium/components/EmptyState';
import { KineticEmptyStateMotion } from '../../ui/kinetic/KineticEmptyStateMotion';
import { useTranslation } from '../../../utils/useTranslation';
import { LiveSegmentedControl, type SegmentedOption } from '../../ui/live/LiveSegmentedControl';
import { useHomeAccess } from './HomeShell';
import { HomeKineticEventRow } from './HomeKineticEventRow';
import { getHomeStrings } from './homeLocalization';
import type { HomeDailyEvent, HomeHistoriqueFilterOption } from './homeTypes';

export interface HomeLiveHistoryPodProps {
  title?: string;
  subtitle?: string;
  events: HomeDailyEvent[];
  filters?: HomeHistoriqueFilterOption[];
  initialLimit?: number;
  inHeroSlot?: boolean;
  className?: string;
}

const INCREMENT_STEP = 16;

export const HomeLiveHistoryPod: React.FC<HomeLiveHistoryPodProps> = ({
  title,
  events,
  filters = [],
  initialLimit = 12,
  inHeroSlot = false,
  className = '',
}) => {
  const { language } = useTranslation();
  const strings = getHomeStrings(language);
  const { canAccessScreen } = useHomeAccess();
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(initialLimit);

  useEffect(() => {
    setVisibleCount(initialLimit);
  }, [initialLimit, activeFilter]);

  const accessibleEvents = useMemo(
    () =>
      events.filter((ev) =>
        ev.targetScreen ? canAccessScreen(ev.targetScreen) : true
      ),
    [events, canAccessScreen]
  );

  const filterChips = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of accessibleEvents) {
      counts.set(ev.categoryKey, (counts.get(ev.categoryKey) || 0) + 1);
    }
    const base: Array<{ id: string; label: string; count: number }> = [
      { id: 'all', label: strings.historiqueAllFilter, count: accessibleEvents.length },
    ];
    for (const f of filters) {
      const c = counts.get(f.id) || 0;
      if (c > 0 || f.id === activeFilter) {
        base.push({ id: f.id, label: f.label, count: c });
      }
    }
    return base;
  }, [accessibleEvents, filters, strings.historiqueAllFilter, activeFilter]);

  const segmentedOptions: SegmentedOption[] = useMemo(
    () =>
      filterChips.map((chip) => ({
        value: chip.id,
        label: chip.label,
        count: chip.count,
      })),
    [filterChips]
  );

  const filteredEvents = useMemo(
    () =>
      accessibleEvents.filter((ev) =>
        activeFilter === 'all' ? true : ev.categoryKey === activeFilter
      ),
    [accessibleEvents, activeFilter]
  );

  const visibleEvents = useMemo(
    () => filteredEvents.slice(0, visibleCount),
    [filteredEvents, visibleCount]
  );
  const isShowingAll = visibleCount >= filteredEvents.length;

  const hasFilters = activeFilter !== 'all';

  const resetFilters = () => {
    setActiveFilter('all');
  };

  return (
    <section
      data-testid="home-row-historique"
      data-sq="panel"
      data-sq-border="solid"
      className={`rounded-[var(--r-panel,24px)] sq-elev-card bg-[var(--card)] [--sq-stroke:var(--sq-stroke-card)] p-[var(--card-pad,20px)] text-[var(--ink)] text-start flex flex-col justify-between gap-[var(--s4,16px)] min-w-0 ${
        inHeroSlot ? 'h-full min-h-[260px]' : ''
      } ${className}`.trim()}
    >
      {/* Top metadata row matching hero cards */}
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h2 className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--muted)] truncate">
            {title || strings.historiqueTitle}
          </h2>
          <span className="text-[11px] font-medium tabular-nums text-[var(--text-3)] shrink-0">
            {filteredEvents.length}
          </span>
        </div>

        {hasFilters && (
          <button
            type="button"
            data-no-liquid="true"
            onClick={resetFilters}
            className="atr-setup-ghost h-[30px] px-3 rounded-full text-[12px] font-medium whitespace-nowrap cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--ink)] focus-visible:outline-offset-2"
          >
            {strings.historiqueReset}
          </button>
        )}
      </div>

      {/* Filter Control */}
      {segmentedOptions.length > 1 && (
        <div className="max-w-full overflow-x-auto flex items-center shrink-0">
          <LiveSegmentedControl
            size="md"
            aria-label={title || strings.historiqueTitle}
            options={segmentedOptions}
            value={activeFilter}
            onValueChange={setActiveFilter}
          />
        </div>
      )}

      {/* Content area separated by clean hairline matching hero cards */}
      {visibleEvents.length > 0 ? (
        <div
          role="list"
          className={`border-t border-[var(--line)] divide-y divide-[var(--line)] min-w-0 ${
            inHeroSlot ? 'flex-1 max-h-[240px] overflow-y-auto -mx-2 px-2' : ''
          }`}
        >
          {visibleEvents.map((event, idx) => (
            <HomeKineticEventRow
              key={event.id}
              event={event}
              index={idx}
              isExpanded={expandedId === event.id}
              onToggleExpand={(id) => setExpandedId((prev) => (prev === id ? null : id))}
              openLabel={strings.openModule}
            />
          ))}
        </div>
      ) : (
        <div
          className={`pt-2 border-t border-[var(--line)] min-h-[260px] flex flex-col ${
            inHeroSlot ? 'flex-1 justify-center' : ''
          }`}
        >
          <KineticEmptyStateMotion motionKey={`history-empty-${activeFilter}-${language}`}>
            <EmptyState
              variant="island"
              tone="neutral"
              width={420}
              ghostRows={3}
              icon={<History size={20} strokeWidth={1.8} aria-hidden="true" />}
              title={
                hasFilters
                  ? strings.historiqueEmptyTitle
                  : strings.historiqueNoEventsTitle
              }
              description={
                hasFilters
                  ? strings.historiqueEmptyDesc
                  : strings.historiqueNoEventsDesc
              }
              primaryAction={
                hasFilters
                  ? {
                      label: strings.historiqueEmptyCta,
                      onClick: resetFilters,
                    }
                  : undefined
              }
            />
          </KineticEmptyStateMotion>
        </div>
      )}

      {/* Footer pagination bar */}
      {visibleEvents.length > 0 && filteredEvents.length > initialLimit && (
        <div className="pt-[var(--s3,12px)] border-t border-[var(--line)] flex items-baseline justify-between gap-3 shrink-0">
          <span className="text-[12px] text-[var(--text-3)] truncate tabular-nums">
            {visibleEvents.length} / {filteredEvents.length} {strings.historiqueEventsCount}
          </span>
          <button
            type="button"
            data-no-liquid="true"
            onClick={() =>
              setVisibleCount((prev) =>
                prev >= filteredEvents.length
                  ? initialLimit
                  : Math.min(filteredEvents.length, prev + INCREMENT_STEP)
              )
            }
            className="atr-setup-ghost h-[30px] px-3 rounded-full text-[12px] font-medium whitespace-nowrap cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--ink)] focus-visible:outline-offset-2"
          >
            {isShowingAll
              ? strings.historiqueShowLess
              : `${strings.historiqueShowAll} (${filteredEvents.length})`}
          </button>
        </div>
      )}
    </section>
  );
};

(HomeLiveHistoryPod as React.FC<HomeLiveHistoryPodProps> & { __homeSlot?: string }).__homeSlot = 'history';
