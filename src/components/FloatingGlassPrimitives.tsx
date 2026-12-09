import React from 'react';
import { ArrowLeft, Check } from 'lucide-react';

interface FloatingPopupOverlayProps {
  onClose: () => void;
  ariaLabel?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export const FloatingPopupOverlay: React.FC<FloatingPopupOverlayProps> = ({
  onClose,
  ariaLabel = 'Dialog',
  children,
  maxWidthClass = 'max-w-[380px]',
}) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label={ariaLabel}
    onClick={onClose}
    className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-slate-950/28 px-4 py-6 backdrop-blur-[6px] pt-safe pb-safe"
  >
    <div
      onClick={(e) => e.stopPropagation()}
      className={`my-auto flex w-full ${maxWidthClass} flex-col items-center gap-2.5`}
    >
      {children}
    </div>
  </div>
);

interface FloatingHeaderRowProps {
  onBack: () => void;
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
}

export const FloatingHeaderRow: React.FC<FloatingHeaderRowProps> = ({
  onBack,
  title,
  subtitle,
  rightSlot,
}) => (
  <div className="flex w-full items-center gap-2.5">
    <button
      type="button"
      onClick={onBack}
      aria-label="Back"
      className="touch-manipulation flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/85 bg-white/92 text-slate-900 shadow-[0_14px_32px_-12px_rgba(15,23,42,0.28)] backdrop-blur-2xl transition-transform active:scale-95"
    >
      <ArrowLeft className="h-4 w-4" />
    </button>
    <div className="flex min-h-[44px] min-w-0 flex-1 flex-col items-center justify-center rounded-full border border-white/85 bg-white/90 px-4 py-1 text-center shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
      <span className="max-w-full truncate text-[13.5px] font-bold leading-tight text-slate-900">
        {title}
      </span>
      {subtitle && (
        <span className="max-w-full truncate text-[10.5px] font-semibold leading-tight text-slate-500">
          {subtitle}
        </span>
      )}
    </div>
    {rightSlot}
  </div>
);

interface FloatingFieldPillProps {
  label: string;
  icon?: React.ReactNode;
  iconBgClass?: string;
  children: React.ReactNode;
  compact?: boolean;
}

export const FloatingFieldPill: React.FC<FloatingFieldPillProps> = ({
  label,
  icon,
  iconBgClass = 'bg-rose-50 text-[#ff2b7a]',
  children,
  compact = false,
}) => (
  <label
    className={`flex w-full items-center gap-2.5 rounded-full border border-white/90 bg-white/94 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20 ${
      compact ? 'min-h-[50px] px-3.5 py-1' : 'min-h-[54px] px-4 py-1.5'
    }`}
  >
    {icon && (
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${iconBgClass}`}
      >
        {icon}
      </span>
    )}
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[10px] font-semibold leading-tight text-slate-500">
        {label}
      </span>
      {children}
    </span>
  </label>
);

export const FLOATING_INPUT_CLASS =
  'w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none';

export const FLOATING_SELECT_CLASS =
  'w-full bg-transparent text-[13.5px] font-bold text-slate-900 focus:outline-none';

interface FloatingPrimaryCtaProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  showCheck?: boolean;
}

export const FloatingPrimaryCta: React.FC<FloatingPrimaryCtaProps> = ({
  label,
  showCheck = true,
  className = '',
  ...rest
}) => (
  <button
    type={rest.type || 'button'}
    {...rest}
    className={`touch-manipulation mt-1 flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#ff2a78] via-[#ec22a1] to-[#c026d3] px-5 text-[14.5px] font-bold text-white shadow-[0_18px_38px_-10px_rgba(236,34,161,0.52)] transition-transform active:scale-[0.98] disabled:opacity-60 ${className}`}
  >
    {showCheck && <Check className="h-4.5 w-4.5 shrink-0" />}
    <span className="truncate">{label}</span>
  </button>
);

interface FloatingSecondaryPillProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  danger?: boolean;
}

export const FloatingSecondaryPill: React.FC<FloatingSecondaryPillProps> = ({
  danger = false,
  className = '',
  children,
  ...rest
}) => (
  <button
    type={rest.type || 'button'}
    {...rest}
    className={`touch-manipulation inline-flex h-10 items-center justify-center gap-1.5 rounded-full border px-4 text-[12.5px] font-semibold shadow-[0_10px_24px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl transition-transform active:scale-95 ${
      danger
        ? 'border-rose-200 bg-rose-50/95 text-rose-600'
        : 'border-white/90 bg-white/90 text-slate-700'
    } ${className}`}
  >
    {children}
  </button>
);

export const floatingPillToggleClass = (active: boolean) =>
  `touch-manipulation inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-bold transition-all active:scale-95 ${
    active
      ? 'bg-[#ff2b7a] text-white shadow-[0_10px_24px_-8px_rgba(255,43,122,0.58)]'
      : 'border border-white/90 bg-white/92 text-slate-800 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl hover:bg-white'
  }`;
