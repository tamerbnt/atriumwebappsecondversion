import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Check, ChevronDown, Search, X } from 'lucide-react';

export interface OnbRowGroupProps {
  children: React.ReactNode;
  className?: string;
  twoColumn?: boolean;
  testId?: string;
  role?: string;
  'aria-label'?: string;
  style?: React.CSSProperties;
  shakeKey?: number | string;
}

/**
 * Single flat monochrome container modeled after Apple Inset Grouped Lists.
 * Pure #FFFFFF surface, 1px hairline outer border, 16px radius, zero shadow.
 */
export const OnbRowGroup: React.FC<OnbRowGroupProps> = ({
  children,
  className = '',
  twoColumn = false,
  testId,
  role,
  'aria-label': ariaLabel,
  style,
  shakeKey,
}) => {
  const [shaking, setShaking] = useState(false);
  const lastKeyRef = useRef<number | string | undefined>(undefined);

  useEffect(() => {
    if (!shakeKey || shakeKey === lastKeyRef.current) return;
    lastKeyRef.current = shakeKey;
    setShaking(false);
    const raf = requestAnimationFrame(() => setShaking(true));
    const timer = window.setTimeout(() => setShaking(false), 460);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [shakeKey]);

  return (
    <div
      data-testid={testId}
      role={role}
      aria-label={ariaLabel}
      style={style}
      className={`onb-row-group ${twoColumn ? 'onb-row-grid-2col' : 'flex flex-col'} ${
        shaking ? 'onb-error-shake' : ''
      } w-full ${className}`}
    >
      {children}
    </div>
  );
};

export interface OnbTrailingCheckProps {
  selected: boolean;
  className?: string;
}

/**
 * Trailing 18px Apple circular selection indicator.
 * Shows a quiet outline ring at rest so every row reads as immediately clickable,
 * and smoothly fills solid monochrome ink with a crisp white Check when selected.
 */
export const OnbTrailingCheck: React.FC<OnbTrailingCheckProps> = ({
  selected,
  className = '',
}) => (
  <span
    aria-hidden="true"
    className={`onb-row-check ${selected ? 'is-selected' : ''} ${className}`}
  >
    <Check size={11} strokeWidth={2.75} />
  </span>
);

export interface OnbChoiceRowProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  height?: 48 | 52 | 56 | 68;
  leadingIcon?: React.ReactNode;
  trailing?: React.ReactNode;
  hideCheckSlot?: boolean;
  divider?: boolean;
  cascadeIndex?: number;
  cascadeStepMs?: number;
}

/**
 * Standard Apple-proportioned monochrome selection row.
 * Text-only rows use a 20px inset hairline; rows with a leading icon slot
 * use a 52px inset hairline (20px padding + 20px icon slot + 12px gap).
 */
export const OnbChoiceRow: React.FC<OnbChoiceRowProps> = ({
  selected = false,
  height = 56,
  leadingIcon,
  trailing,
  hideCheckSlot = false,
  divider = true,
  cascadeIndex,
  cascadeStepMs = 24,
  className = '',
  style,
  children,
  type = 'button',
  ...rest
}) => {
  const heightClass =
    height === 48
      ? 'min-h-[48px]'
      : height === 52
      ? 'min-h-[52px]'
      : height === 68
      ? 'min-h-[68px]'
      : 'min-h-[56px]';

  const hasIcon = Boolean(leadingIcon);
  const mergedStyle: React.CSSProperties =
    cascadeIndex !== undefined
      ? ({
          '--cascade-idx': cascadeIndex,
          '--cascade-step': `${cascadeStepMs}ms`,
          ...style,
        } as React.CSSProperties)
      : style || {};

  return (
    <button
      type={type}
      aria-pressed={rest['aria-pressed'] ?? selected}
      style={mergedStyle}
      className={`onb-row ${heightClass} ${divider ? 'has-divider' : ''} ${
        hasIcon ? 'has-leading-icon' : ''
      } ${selected ? 'is-selected' : ''} ${
        cascadeIndex !== undefined ? 'onb-cascade-item' : ''
      } ${className}`}
      {...rest}
    >
      {hasIcon && (
        <span className="onb-row-icon" aria-hidden="true">
          {leadingIcon}
        </span>
      )}
      <span className="onb-row-label">{children}</span>
      {trailing && <span className="onb-row-trailing">{trailing}</span>}
      {!hideCheckSlot && <OnbTrailingCheck selected={selected} />}
    </button>
  );
};

export interface OnbFormRowProps {
  label: React.ReactNode;
  htmlFor?: string;
  children: React.ReactNode;
  divider?: boolean;
  invalid?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Apple-style 52px grouped form row with a fixed 156px label column on desktop
 * and crisp single-column stacking on compact mobile viewports.
 */
export const OnbFormRow: React.FC<OnbFormRowProps> = ({
  label,
  htmlFor,
  children,
  divider = true,
  invalid = false,
  className = '',
  style,
}) => {
  return (
    <div
      style={style}
      className={`onb-form-row ${divider ? 'has-divider' : ''} ${
        invalid ? 'is-invalid' : ''
      } ${className}`}
    >
      {htmlFor ? (
        <label htmlFor={htmlFor} className="onb-form-label">
          {label}
        </label>
      ) : (
        <span className="onb-form-label">{label}</span>
      )}
      <div className="onb-form-control">{children}</div>
    </div>
  );
};

export interface OnbNoticeRowProps {
  children: React.ReactNode;
  testId?: string;
  className?: string;
  role?: 'alert' | 'status';
  action?: React.ReactNode;
  shakeKey?: number | string;
}

/**
 * Quiet monochrome inline validation or status notice with optional error shake trigger.
 */
export const OnbNoticeRow: React.FC<OnbNoticeRowProps> = ({
  children,
  testId,
  className = '',
  role = 'alert',
  action,
  shakeKey,
}) => {
  const [shaking, setShaking] = useState(false);
  const lastKeyRef = useRef<number | string | undefined>(undefined);

  useEffect(() => {
    if (!shakeKey || shakeKey === lastKeyRef.current) return;
    lastKeyRef.current = shakeKey;
    setShaking(false);
    const raf = requestAnimationFrame(() => setShaking(true));
    const timer = window.setTimeout(() => setShaking(false), 460);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [shakeKey]);

  return (
    <div
      role={role}
      data-testid={testId}
      className={`onb-notice-row ${shaking ? 'onb-error-shake' : ''} ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <AlertCircle
          size={16}
          strokeWidth={1.75}
          aria-hidden="true"
          className="shrink-0 mt-[2px] text-[var(--onb-ink)]"
        />
        <div className="min-w-0 text-[14px] leading-[20px] text-[var(--onb-ink)] font-normal">
          {children}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};

export interface OnbSelectOption {
  value: string;
  label: string;
}

export interface OnbSelectProps {
  id?: string;
  name?: string;
  value: string;
  options: OnbSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  searchable?: boolean;
  disabled?: boolean;
  dir?: 'ltr' | 'rtl';
  className?: string;
}

/**
 * Apple-style flat monochrome floating popover select dropdown.
 * Replaces legacy browser <select> menus with keyboard navigation,
 * automatic viewport flip, and optional live search (e.g. 58 wilayas).
 */
export const OnbSelect: React.FC<OnbSelectProps> = ({
  id,
  name,
  value,
  options,
  onChange,
  placeholder = 'Select…',
  searchPlaceholder = 'Search…',
  emptyText = 'No matches',
  searchable,
  disabled = false,
  dir = 'ltr',
  className = '',
}) => {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [position, setPosition] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
    placement: 'bottom' | 'top';
  } | null>(null);

  const showSearch = searchable ?? options.length > 8;

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q)
    );
  }, [options, query]);

  const computePosition = () => {
    const btn = triggerRef.current;
    if (!btn || typeof window === 'undefined') return;
    const rect = btn.getBoundingClientRect();
    const rowRect = btn.closest('.onb-form-row')?.getBoundingClientRect() || rect;
    const width = Math.min(Math.max(rect.width, 240), Math.min(rowRect.width, window.innerWidth - 24));
    const spaceBelow = window.innerHeight - rect.bottom - 16;
    const spaceAbove = rect.top - 16;
    const preferTop = spaceBelow < 220 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(160, Math.min(300, (preferTop ? spaceAbove : spaceBelow) - (showSearch ? 46 : 8)));

    let left = dir === 'rtl' ? rect.right - width : rect.left;
    if (left + width > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - width - 12);
    }
    if (left < 12) left = 12;

    const top = preferTop ? rect.top - 6 : rect.bottom + 6;
    setPosition({
      top,
      left,
      width,
      maxHeight,
      placement: preferTop ? 'top' : 'bottom',
    });
  };

  useEffect(() => {
    if (!open) return;
    computePosition();
    const idx = Math.max(
      0,
      filteredOptions.findIndex((opt) => opt.value === value)
    );
    setHighlightedIndex(idx);

    const focusTimer = window.setTimeout(() => {
      if (showSearch) {
        searchInputRef.current?.focus({ preventScroll: true });
      }
      const activeEl = listRef.current?.querySelector<HTMLElement>('[data-selected="true"]');
      activeEl?.scrollIntoView({ block: 'nearest' });
    }, 20);

    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const onWindowChange = () => computePosition();

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    window.addEventListener('resize', onWindowChange);
    window.addEventListener('scroll', onWindowChange, true);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      window.removeEventListener('resize', onWindowChange);
      window.removeEventListener('scroll', onWindowChange, true);
    };
  }, [open, showSearch, dir]);

  useEffect(() => {
    if (!open) {
      setQuery('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setHighlightedIndex(0);
  }, [query, open]);

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus({ preventScroll: true });
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => {
        const next = Math.min(filteredOptions.length - 1, prev + 1);
        listRef.current?.children[next]?.scrollIntoView({ block: 'nearest' });
        return next;
      });
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => {
        const next = Math.max(0, prev - 1);
        listRef.current?.children[next]?.scrollIntoView({ block: 'nearest' });
        return next;
      });
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredOptions[highlightedIndex];
      if (target) handleSelect(target.value);
    }
  };

  return (
    <>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`onb-form-input flex items-center justify-between gap-2 cursor-pointer bg-transparent ${
          !selectedOption ? 'text-[rgba(110,106,101,0.65)]' : 'text-[var(--onb-ink)]'
        } ${className}`}
      >
        <span className="truncate text-start">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          size={15}
          strokeWidth={1.7}
          aria-hidden="true"
          className={`shrink-0 text-[var(--onb-ink-muted)] transition-transform duration-150 ${
            open ? 'rotate-180' : 'rotate-0'
          }`}
        />
      </button>

      {open &&
        position &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            dir={dir}
            data-placement={position.placement}
            className="onb-select-popover"
            style={{
              position: 'fixed',
              top: position.top,
              left: position.left,
              width: position.width,
              transform: position.placement === 'top' ? 'translateY(-100%)' : undefined,
              zIndex: 9998,
            }}
            onKeyDown={handleKeyDown}
          >
            {showSearch && (
              <div className="onb-select-search">
                <Search
                  size={14}
                  strokeWidth={1.7}
                  aria-hidden="true"
                  className="shrink-0 text-[#6E6A65]"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[14px] leading-[20px] text-[#14110F] placeholder:text-[#6E6A65]/70"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear"
                    className="p-0.5 text-[#6E6A65] hover:text-[#14110F] cursor-pointer"
                  >
                    <X size={13} strokeWidth={1.8} />
                  </button>
                )}
              </div>
            )}

            <div
              ref={listRef}
              role="listbox"
              className="onb-select-list"
              style={{ maxHeight: position.maxHeight }}
            >
              {filteredOptions.length === 0 ? (
                <div className="px-3.5 py-4 text-[14px] text-[#6E6A65] text-center">
                  {emptyText}
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === highlightedIndex;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      data-selected={isSelected ? 'true' : undefined}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleSelect(opt.value)}
                      className={`onb-select-option ${isSelected ? 'is-selected' : ''} ${
                        isHighlighted ? 'is-highlighted' : ''
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && (
                        <Check
                          size={15}
                          strokeWidth={2.2}
                          aria-hidden="true"
                          className="shrink-0 text-[#14110F]"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
