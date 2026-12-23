import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import {
  setActivePmSubScreenAction,
  setScreenAction,
} from '../../../services/store';
import { useTranslation } from '../../../utils/useTranslation';
import type {
  HomeCompactStripConfig,
  HomePreviewCardConfig,
} from './homeTypes';
import { getHomeStrings } from './homeLocalization';
import { useHomeAccess } from './HomeShell';
import { useHomeNavGroup } from './HomeOperationalRow';

interface CardStyles {
  card: string;
  divider: string;
  rowHover: string;
  ring: string;
}

const NEUTRAL_CARD_STYLES: CardStyles = {
  card: 'bg-[var(--card)] hover:bg-[var(--hover)] [--sq-stroke:var(--sq-stroke-card)]',
  divider: 'divide-[var(--line)] border-[var(--line)]',
  rowHover: 'hover:bg-[var(--hover)]',
  ring: 'focus-visible:outline-2 focus-visible:outline-[var(--ink)] focus-visible:outline-offset-2',
};

export interface HomePreviewCardProps {
  config: HomePreviewCardConfig;
  className?: string;
}

export const HomePreviewCard: React.FC<HomePreviewCardProps> = React.memo(({
  config,
  className = '',
}) => {
  const { language } = useTranslation();
  const strings = getHomeStrings(language);
  const { canAccessScreen } = useHomeAccess();
  const inNavGroup = useHomeNavGroup();
  const styles = NEUTRAL_CARD_STYLES;

  if (!canAccessScreen(config.targetScreen)) {
    return null;
  }

  const navigate = () => {
    if (config.onNavigate) {
      config.onNavigate();
      return;
    }
    setScreenAction(config.targetScreen);
    if (config.targetPmSubScreen) {
      setActivePmSubScreenAction(config.targetPmSubScreen);
    }
  };

  const countDisplay =
    config.count !== undefined ? config.count : config.items.length;

  if (inNavGroup) {
    return (
      <button
        type="button"
        data-no-liquid="true"
        data-sq="row"
        data-sq-border="none"
        onClick={navigate}
        data-testid={`home-preview-${config.id}`}
        aria-label={`${strings.openModule} ${config.title}`}
        className={`group/row w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-start hover:bg-[var(--hover)] active:bg-[var(--hover)] transition-colors duration-150 cursor-pointer min-w-0 text-[var(--ink)] ${styles.ring} ${className}`}
      >
        <span className="text-[14px] font-semibold leading-[1.3] tracking-[-0.01em] text-[var(--ink)] truncate flex-1 min-w-0">
          {config.title}
        </span>

        <span className="shrink-0 flex items-center gap-3">
          <span className="text-[13px] font-medium tabular-nums text-[var(--text-3)] group-hover/row:text-[var(--ink)] transition-colors min-w-[2ch] text-end">
            {countDisplay}
          </span>
          <span
            aria-hidden="true"
            className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--text-3)] border border-transparent group-hover/row:text-[var(--ink)] group-hover/row:bg-[var(--card)] group-hover/row:border-[var(--line)] transition-all duration-200"
          >
            <ArrowUpRight
              size={15}
              strokeWidth={2}
              className="transition-transform duration-200 ease-out group-hover/row:translate-x-[1.5px] group-hover/row:-translate-y-[1.5px] rtl:scale-x-[-1] rtl:group-hover/row:-translate-x-[1.5px]"
            />
          </span>
        </span>
      </button>
    );
  }

  return (
    <div
      data-sq="panel"
      data-sq-border="solid"
      className={`group/card rounded-[var(--r-panel,24px)] sq-elev-card sq-elev-card-hover relative overflow-hidden h-full p-[var(--card-pad,20px)] card-opt flex flex-col justify-between gap-[var(--s4,16px)] transition-colors duration-200 min-w-0 text-[var(--ink)] text-start ${styles.card} ${className}`}
      data-testid={`home-preview-${config.id}`}
    >
      <div className="flex-1 flex flex-col gap-[var(--s4,16px)] min-h-0">
        {/* Card Header matching hero cards */}
        <div className="flex items-baseline justify-between gap-3 shrink-0">
          <button
            type="button"
            data-no-liquid="true"
            data-sq="row"
            data-sq-border="none"
            onClick={navigate}
            className={`relative flex items-baseline gap-2.5 min-w-0 flex-1 text-start cursor-pointer ${styles.ring}`}
          >
            <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--muted)] truncate">
              {config.title}
            </span>
            <span className="text-[11px] font-medium tabular-nums text-[var(--text-3)] shrink-0">
              {countDisplay}
            </span>
          </button>

          <button
            type="button"
            data-no-liquid="true"
            onClick={navigate}
            aria-label={`${strings.openModule} ${config.title}`}
            className={`text-[12px] font-medium text-[var(--text-3)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap shrink-0 transition-colors ${styles.ring} rounded-[var(--r-check,6px)]`}
          >
            {strings.openModule}
          </button>
        </div>

        {/* Top 3 Live Rows or Flat Empty Text (Zero Nested Box) */}
        {config.items.length > 0 ? (
          <ul className={`border-t border-[var(--line)] divide-y ${styles.divider}`}>
            {config.items.slice(0, 3).map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  data-no-liquid="true"
                  data-sq="row"
                  data-sq-border="none"
                  onClick={() => {
                    if (row.onClick) {
                      row.onClick();
                    } else {
                      navigate();
                    }
                  }}
                  className={`relative w-full py-[var(--s2,8px)] flex items-baseline justify-between gap-[var(--s3,12px)] text-start transition-colors cursor-pointer ${styles.rowHover}`}
                >
                  <div className="min-w-0 flex-1 flex flex-col gap-[2px]">
                    <div className="text-[13.5px] font-medium text-[var(--ink)] truncate">
                      {row.primary}
                    </div>
                    {row.secondary && (
                      <div className="text-[12px] text-[var(--text-3)] truncate tabular-nums">
                        {row.secondary}
                      </div>
                    )}
                  </div>

                  {row.trailing && (
                    <span className="text-[12.5px] font-semibold text-[var(--ink)] tabular-nums whitespace-nowrap shrink-0">
                      {row.trailing}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="pt-[var(--s4,16px)] border-t border-[var(--line)] flex-1 flex flex-col items-start justify-center gap-2.5">
            <p className="text-[13.5px] leading-[1.5] text-[var(--muted)]">
              {config.emptyTitle}
            </p>
            {config.emptyCtaLabel && (
              <button
                type="button"
                data-no-liquid="true"
                onClick={config.onEmptyAction || navigate}
                className="atr-setup-ghost h-[32px] px-3.5 rounded-full text-[12px] font-medium cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--ink)] focus-visible:outline-offset-2"
              >
                {config.emptyCtaLabel}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Card Footer Navigation Link */}
      {config.items.length > 0 && (
        <div
          className={`pt-[var(--s3,12px)] border-t flex items-baseline justify-between gap-3 shrink-0 ${styles.divider}`}
        >
          <span className="text-[12px] text-[var(--text-3)] truncate tabular-nums">
            {config.countLabel || `${countDisplay}`}
          </span>
          <button
            type="button"
            data-no-liquid="true"
            onClick={navigate}
            className={`inline-flex items-center text-[12.5px] font-semibold text-[var(--ink)] hover:underline cursor-pointer whitespace-nowrap shrink-0 ${styles.ring} rounded-[var(--r-check,6px)]`}
          >
            {config.viewAllLabel || strings.viewAll}
          </button>
        </div>
      )}
    </div>
  );
});

HomePreviewCard.displayName = 'HomePreviewCard';

export interface HomeCompactStripProps {
  config: HomeCompactStripConfig;
  className?: string;
}

/**
 * Compact horizontal shortcut strip used when the Pulse pod pairs Anchor + Preview + Team/Secondary route
 * while staying cleanly within the fixed desktop viewport budget.
 */
export const HomeCompactStrip: React.FC<HomeCompactStripProps> = ({
  config,
  className = '',
}) => {
  const { language } = useTranslation();
  const strings = getHomeStrings(language);
  const { canAccessScreen } = useHomeAccess();
  const inNavGroup = useHomeNavGroup();
  const styles = NEUTRAL_CARD_STYLES;

  if (!canAccessScreen(config.targetScreen)) {
    return null;
  }

  const navigate = () => {
    if (config.onNavigate) {
      config.onNavigate();
      return;
    }
    setScreenAction(config.targetScreen);
    if (config.targetPmSubScreen) {
      setActivePmSubScreenAction(config.targetPmSubScreen);
    }
  };

  if (inNavGroup) {
    return (
      <button
        type="button"
        data-no-liquid="true"
        data-sq="row"
        data-sq-border="none"
        onClick={navigate}
        data-testid={`home-strip-${config.id}`}
        aria-label={`${strings.openModule} ${config.title}`}
        className={`group/row w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-start hover:bg-[var(--hover)] active:bg-[var(--hover)] transition-colors duration-150 cursor-pointer min-w-0 text-[var(--ink)] ${styles.ring} ${className}`}
      >
        <span className="text-[14px] font-semibold leading-[1.3] tracking-[-0.01em] text-[var(--ink)] truncate flex-1 min-w-0">
          {config.title}
        </span>

        <span className="shrink-0 flex items-center gap-3">
          <span className="text-[13px] font-medium tabular-nums text-[var(--text-3)] group-hover/row:text-[var(--ink)] transition-colors min-w-[2ch] text-end">
            {config.count}
          </span>
          <span
            aria-hidden="true"
            className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--text-3)] border border-transparent group-hover/row:text-[var(--ink)] group-hover/row:bg-[var(--card)] group-hover/row:border-[var(--line)] transition-all duration-200"
          >
            <ArrowUpRight
              size={15}
              strokeWidth={2}
              className="transition-transform duration-200 ease-out group-hover/row:translate-x-[1.5px] group-hover/row:-translate-y-[1.5px] rtl:scale-x-[-1] rtl:group-hover/row:-translate-x-[1.5px]"
            />
          </span>
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      data-no-liquid="true"
      data-sq="panel"
      data-sq-border="solid"
      onClick={navigate}
      data-testid={`home-strip-${config.id}`}
      className={`group/card rounded-[var(--r-panel,24px)] sq-elev-card sq-elev-card-hover relative overflow-hidden w-full text-start px-[var(--card-pad,20px)] py-[var(--s3,12px)] flex items-baseline justify-between gap-3 transition-colors duration-200 cursor-pointer shrink-0 text-[var(--ink)] ${styles.card} ${styles.ring} ${className}`}
    >
      <div className="flex items-baseline gap-2.5 min-w-0 flex-1">
        <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--muted)] truncate">
          {config.title}
        </span>
        <span className="text-[11px] font-medium tabular-nums text-[var(--text-3)] shrink-0">
          {config.count}
        </span>
      </div>

      <div className="flex items-baseline gap-3 shrink-0">
        {config.statusText && (
          <span className="hidden sm:inline text-[12px] font-medium text-[var(--text-3)] tabular-nums whitespace-nowrap">
            {config.statusText}
          </span>
        )}
        <span className="text-[12px] font-medium text-[var(--text-3)] group-hover/card:text-[var(--ink)] whitespace-nowrap transition-colors">
          {strings.openModule}
        </span>
      </div>
    </button>
  );
};
