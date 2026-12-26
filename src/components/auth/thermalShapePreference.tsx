import React, { useEffect, useState } from 'react';

export type ThermalShapeId = 'original' | 'fluid' | 'ribbon' | 'horizon' | 'veils';

export interface ThermalShapeOption {
  id: ThermalShapeId;
  label: string;
}

export const THERMAL_SHAPE_OPTIONS: ReadonlyArray<ThermalShapeOption> = [
  { id: 'original', label: 'Original' },
  { id: 'fluid', label: 'Fluid' },
  { id: 'ribbon', label: 'Ribbon' },
  { id: 'horizon', label: 'Horizon' },
  { id: 'veils', label: 'Veils' },
];

const STORAGE_KEY = 'atrium_dev_thermal_shape_v1';
const CHANGE_EVENT = 'atrium:thermal-shape-change';

export const DEFAULT_THERMAL_SHAPE: ThermalShapeId = 'veils';

function isValidShape(value: string | null): value is ThermalShapeId {
  return (
    value === 'original' ||
    value === 'fluid' ||
    value === 'ribbon' ||
    value === 'horizon' ||
    value === 'veils'
  );
}

export function getThermalShape(): ThermalShapeId {
  if (typeof window === 'undefined') return DEFAULT_THERMAL_SHAPE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (isValidShape(raw)) return raw;
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_THERMAL_SHAPE;
}

export function setThermalShape(shape: ThermalShapeId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, shape);
  } catch {
    // Ignore storage write errors
  }
  window.dispatchEvent(new CustomEvent<ThermalShapeId>(CHANGE_EVENT, { detail: shape }));
}

export function useThermalShape(): ThermalShapeId {
  const [shape, setShape] = useState<ThermalShapeId>(() => getThermalShape());

  useEffect(() => {
    const onCustomChange = (e: Event) => {
      const next = (e as CustomEvent<ThermalShapeId>).detail;
      if (isValidShape(next)) {
        setShape(next);
      } else {
        setShape(getThermalShape());
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setShape(isValidShape(e.newValue) ? e.newValue : DEFAULT_THERMAL_SHAPE);
      }
    };
    window.addEventListener(CHANGE_EVENT, onCustomChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CHANGE_EVENT, onCustomChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return shape;
}

export const ThermalShapeDevSwitcher: React.FC<{ visible?: boolean }> = ({ visible = true }) => {
  const activeShape = useThermalShape();
  const [isOpen, setIsOpen] = useState(false);

  if (!import.meta.env.DEV || !visible) return null;

  return (
    <div
      dir="ltr"
      data-testid="dev-thermal-shape-switcher"
      className="fixed bottom-4 right-4 z-[90] flex flex-col items-end gap-2 select-none"
    >
      {isOpen && (
        <div
          role="radiogroup"
          aria-label="Backdrop gradient shape preview"
          className="flex items-center gap-1 rounded-[12px] border border-[rgba(20,17,15,0.12)] bg-white/92 p-1 shadow-[0_8px_24px_-8px_rgba(20,17,15,0.18)] backdrop-blur-md"
        >
          {THERMAL_SHAPE_OPTIONS.map((opt) => {
            const selected = opt.id === activeShape;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setThermalShape(opt.id)}
                className={`rounded-[8px] px-3 py-1.5 text-[12px] leading-[16px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  selected
                    ? 'bg-[#14110F] text-white'
                    : 'text-[#4A4642] hover:bg-[rgba(20,17,15,0.06)] hover:text-[#14110F]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="flex items-center gap-2 rounded-[10px] border border-[rgba(20,17,15,0.14)] bg-white/92 px-3 py-1.5 text-[12px] leading-[16px] font-medium text-[#14110F] shadow-[0_4px_16px_-6px_rgba(20,17,15,0.16)] backdrop-blur-md transition-colors hover:bg-white cursor-pointer"
      >
        <span className="inline-block h-2 w-2 rounded-[2px] bg-[#E61300]" aria-hidden="true" />
        <span>
          Shape: {THERMAL_SHAPE_OPTIONS.find((o) => o.id === activeShape)?.label ?? 'Ribbon'}
        </span>
      </button>
    </div>
  );
};
