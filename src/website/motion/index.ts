import React, { useRef } from 'react';
import { X } from 'lucide-react';
import { useDialogFocusTrap } from './useDialogFocusTrap';

export { AccordionRow } from './AccordionRow';
export { CartDrawer, type SiteCartItem } from './CartDrawer';
export { FloatingField } from './FloatingField';
export { FormModal } from './FormModal';
export { ItemDetailModal, type ItemDetailPayload } from './ItemDetailModal';
export { LenisScrollController, type LenisScrollState } from './LenisScrollController';
export { LightboxModal, type LightboxItem } from './LightboxModal';
export { LoadingMorphButton } from './LoadingMorphButton';
export { MagneticButton } from './MagneticButton';
export { MarqueeStrip } from './MarqueeStrip';
export { MotionReducedProvider, useWebsiteMotion } from './MotionReducedProvider';
export { useDialogFocusTrap } from './useDialogFocusTrap';

export interface SummaryRecapRow {
  label: string;
  value: string;
}

export interface SiteToastItem {
  id: string;
  message: string;
  tone?: 'success' | 'error' | 'info';
}

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children?: React.ReactNode;
  [key: string]: unknown;
}

export const ModalDialog: React.FC<ModalDialogProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  useDialogFocusTrap(open, ref, onClose);
  if (!open) return null;
  return React.createElement(
    'div',
    {
      className: 'ov open',
      role: 'dialog',
      'aria-modal': 'true',
      onClick: (e: React.MouseEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) onClose();
      },
    },
    React.createElement(
      'div',
      { ref, className: 'md2 open relative', style: { maxWidth: '520px', width: '100%' } },
      React.createElement(
        'button',
        { type: 'button', className: 'xb', 'aria-label': 'Close', onClick: onClose },
        React.createElement(X, { size: 16, strokeWidth: 2, 'aria-hidden': 'true' })
      ),
      title ? React.createElement('h3', null, title) : null,
      subtitle ? React.createElement('p', { className: 'opacity-75 text-sm' }, subtitle) : null,
      children
    )
  );
};

export interface ToastBannerProps {
  toasts: SiteToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({ toasts, onDismiss }) => {
  if (!toasts || toasts.length === 0) return null;
  return React.createElement(
    'div',
    { className: 'fixed bottom-4 end-4 z-[9999] flex flex-col gap-2 max-w-sm' },
    toasts.map((t) =>
      React.createElement(
        'div',
        {
          key: t.id,
          role: 'status',
          className:
            'px-4 py-2.5 rounded-lg shadow-lg text-sm flex items-center justify-between gap-3 bg-[#14110F] text-[#FBF8F5]',
        },
        React.createElement('span', null, t.message),
        React.createElement(
          'button',
          {
            type: 'button',
            'aria-label': 'Dismiss',
            onClick: () => onDismiss(t.id),
            className: 'opacity-70 hover:opacity-100',
          },
          React.createElement(X, { size: 14 })
        )
      )
    )
  );
};
