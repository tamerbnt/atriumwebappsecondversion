import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { setScreenAction } from '../../../services/store';
import type { HomeKioskConfig } from './homeTypes';
import { useHomeAccess } from './HomeShell';
import { useHomeNavGroup } from './HomeOperationalRow';

export interface HomeKioskCardProps {
  config: HomeKioskConfig;
  className?: string;
}

export const HomeKioskCard: React.FC<HomeKioskCardProps> = ({
  config,
  className = '',
}) => {
  const { canAccessScreen } = useHomeAccess();
  const inNavGroup = useHomeNavGroup();

  if (!canAccessScreen(config.targetScreen)) {
    return null;
  }

  const handleLaunch = () => {
    if (config.onNavigate) {
      config.onNavigate();
    } else {
      setScreenAction(config.targetScreen);
    }
  };

  if (inNavGroup) {
    return (
      <button
        type="button"
        data-no-liquid="true"
        data-sq="row"
        data-sq-border="none"
        onClick={handleLaunch}
        data-testid={`home-kiosk-${config.id}`}
        aria-label={config.ctaLabel || config.title}
        className={`group/row w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-start hover:bg-[var(--hover)] active:bg-[var(--hover)] transition-colors duration-150 cursor-pointer min-w-0 text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--ink)] focus-visible:outline-offset-2 ${className}`}
      >
        <span className="text-[14px] font-semibold leading-[1.3] tracking-[-0.01em] text-[var(--ink)] truncate flex-1 min-w-0">
          {config.title}
        </span>

        <span className="shrink-0 flex items-center gap-3">
          <span className="text-[13px] font-medium tabular-nums text-[var(--text-3)] group-hover/row:text-[var(--ink)] transition-colors min-w-[2ch] text-end">
            {config.metricValue}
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
      className={`flex-1 rounded-[var(--r-panel,24px)] sq-elev-card bg-[var(--card)] [--sq-stroke:var(--sq-stroke-card)] p-[var(--card-pad,20px)] card-opt transition-colors duration-200 text-[var(--ink)] text-start relative overflow-hidden flex flex-col justify-between gap-[var(--s4,16px)] ${className}`}
      data-testid={`home-kiosk-${config.id}`}
    >
      <div className="relative z-10 flex flex-col gap-[var(--s4,16px)]">
        <div className="flex items-baseline justify-between gap-3">
          <div className="min-w-0 flex-1 flex flex-col items-start text-start gap-1">
            <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--muted)] block truncate">
              {config.eyebrow}
            </span>
            <h3 className="font-display rtl:[font-family:'Cairo',var(--font-display)] font-bold text-[clamp(1.5rem,2.4vw,2rem)] leading-[1.05] text-[var(--ink)] uppercase truncate">
              {config.title}
            </h3>
          </div>

          <div className="text-end shrink-0 flex flex-col gap-[2px]">
            <span className="font-display rtl:[font-family:'Cairo',var(--font-ui)] font-bold text-[26px] leading-[1.08] text-[var(--ink)] tabular-nums block">
              {config.metricValue}
            </span>
            <span className="text-[12px] text-[var(--text-3)] block whitespace-nowrap">
              {config.metricLabel}
            </span>
          </div>
        </div>

        {config.items.length > 0 && (
          <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)]">
            {config.items.slice(0, 3).map((item) => (
              <li
                key={item.id}
                className="py-[var(--s2,8px)] flex items-baseline justify-between gap-3"
              >
                <div className="min-w-0 flex-1 flex flex-col gap-[2px]">
                  <span className="text-[13.5px] font-medium text-[var(--ink)] truncate block">
                    {item.primary}
                  </span>
                  {item.secondary && (
                    <span className="text-[12px] text-[var(--text-3)] truncate block tabular-nums">
                      {item.secondary}
                    </span>
                  )}
                </div>
                {item.trailing && (
                  <span className="text-[12.5px] font-semibold text-[var(--ink)] tabular-nums whitespace-nowrap shrink-0">
                    {item.trailing}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="relative z-10 pt-[var(--s3,12px)] border-t border-[var(--line)] flex items-center justify-start">
        <button
          type="button"
          data-no-liquid="true"
          onClick={handleLaunch}
          className="atr-setup-cta min-h-[40px] px-6 py-2 rounded-full text-[13.5px] font-semibold inline-flex items-center justify-center cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--ink)] focus-visible:outline-offset-2"
        >
          {config.ctaLabel}
        </button>
      </div>
    </div>
  );
};
