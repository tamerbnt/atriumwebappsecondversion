import React, { createContext, useContext, useEffect, useState } from 'react';

interface WebsiteMotionContextValue {
  reducedMotion: boolean;
}

const WebsiteMotionContext = createContext<WebsiteMotionContextValue>({
  reducedMotion: false,
});

function readReducedMotion(): boolean {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-atr-motion');
    if (attr === 'off') return true;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }
  return false;
}

export interface MotionReducedProviderProps {
  forcedReducedMotion?: boolean;
  children: React.ReactNode;
}

export const MotionReducedProvider: React.FC<MotionReducedProviderProps> = ({
  forcedReducedMotion,
  children,
}) => {
  const [systemReduced, setSystemReduced] = useState<boolean>(() => readReducedMotion());

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sync = () => setSystemReduced(readReducedMotion());
    sync();

    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-atr-motion'],
    });

    const mql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    if (mql?.addEventListener) {
      mql.addEventListener('change', sync);
    }

    return () => {
      observer.disconnect();
      if (mql?.removeEventListener) {
        mql.removeEventListener('change', sync);
      }
    };
  }, []);

  const reducedMotion = forcedReducedMotion !== undefined ? Boolean(forcedReducedMotion) : systemReduced;

  return (
    <WebsiteMotionContext.Provider value={{ reducedMotion }}>
      {children}
    </WebsiteMotionContext.Provider>
  );
};

export function useWebsiteMotion(): WebsiteMotionContextValue {
  return useContext(WebsiteMotionContext);
}
