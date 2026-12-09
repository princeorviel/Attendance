import React, { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { MONTH_NAMES } from '../utils/hazri';
import {
  FloatingPopupOverlay,
  FloatingSecondaryPill,
} from './FloatingGlassPrimitives';

interface MonthYearPickerModalProps {
  isOpen: boolean;
  initialMode: 'month' | 'year';
  year: number;
  monthIndex: number;
  todayYear: number;
  todayMonthIndex: number;
  onSelect: (nextYear: number, nextMonthIndex: number) => void;
  onJumpToday: () => void;
  onClose: () => void;
}

const SHORT_MONTHS_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const MonthYearPickerModal: React.FC<MonthYearPickerModalProps> = ({
  isOpen,
  initialMode,
  year,
  monthIndex,
  todayYear,
  todayMonthIndex,
  onSelect,
  onJumpToday,
  onClose,
}) => {
  const [mode, setMode] = useState<'month' | 'year'>(initialMode);
  const [draftYear, setDraftYear] = useState<number>(year);
  const [yearPageStart, setYearPageStart] = useState<number>(
    Math.floor(year / 12) * 12
  );

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setDraftYear(year);
    setYearPageStart(Math.floor(year / 12) * 12);
  }, [isOpen, initialMode, year]);

  if (!isOpen) return null;

  const isViewingToday =
    year === todayYear && monthIndex === todayMonthIndex;

  const yearsGrid = Array.from({ length: 12 }, (_, i) => yearPageStart + i);

  return (
    <FloatingPopupOverlay
      onClose={onClose}
      ariaLabel="Select month or year"
      maxWidthClass="max-w-[370px]"
    >
      {/* Floating Circular Back + Segmented Pink/White Switcher */}
      <div className="flex w-full items-center gap-2.5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back"
          className="touch-manipulation flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/85 bg-white/92 text-slate-900 shadow-[0_14px_32px_-12px_rgba(15,23,42,0.28)] backdrop-blur-2xl transition-transform active:scale-95"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <div className="grid flex-1 grid-cols-2 rounded-full border border-white/85 bg-white/88 p-1 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
          <button
            type="button"
            onClick={() => setMode('month')}
            className={`touch-manipulation min-h-[36px] rounded-full px-3 py-1.5 text-[12.5px] font-bold transition-all ${
              mode === 'month'
                ? 'bg-[#ff2b7a] text-white shadow-[0_8px_20px_-6px_rgba(255,43,122,0.6)]'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            Month ({SHORT_MONTHS_EN[monthIndex]})
          </button>
          <button
            type="button"
            onClick={() => setMode('year')}
            className={`touch-manipulation min-h-[36px] rounded-full px-3 py-1.5 text-[12.5px] font-bold transition-all ${
              mode === 'year'
                ? 'bg-[#ff2b7a] text-white shadow-[0_8px_20px_-6px_rgba(255,43,122,0.6)]'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            Year ({draftYear})
          </button>
        </div>
      </div>

      {/* MONTH GRID */}
      {mode === 'month' && (
        <>
          <div className="flex w-full items-center justify-between gap-2 rounded-full border border-white/90 bg-white/94 px-2 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
            <button
              type="button"
              aria-label="Previous year"
              onClick={() => setDraftYear((y) => Math.max(1970, y - 1))}
              className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-full bg-slate-100/90 text-slate-800 transition-transform active:scale-95"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setYearPageStart(Math.floor(draftYear / 12) * 12);
                setMode('year');
              }}
              className="touch-manipulation inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-num text-[14.5px] font-bold text-slate-900"
            >
              <CalendarDays className="h-4 w-4 text-[#ff2b7a]" />
              <span>{draftYear} ▾</span>
            </button>
            <button
              type="button"
              aria-label="Next year"
              onClick={() => setDraftYear((y) => Math.min(2100, y + 1))}
              className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-full bg-slate-100/90 text-slate-800 transition-transform active:scale-95"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid w-full grid-cols-3 gap-2">
            {MONTH_NAMES.map((enName, idx) => {
              const isSelected = draftYear === year && idx === monthIndex;
              const isCurrentReal =
                draftYear === todayYear && idx === todayMonthIndex;
              return (
                <button
                  key={SHORT_MONTHS_EN[idx]}
                  type="button"
                  onClick={() => {
                    onSelect(draftYear, idx);
                    onClose();
                  }}
                  className={`touch-manipulation flex min-h-[50px] flex-col items-center justify-center rounded-full px-2 py-1.5 transition-all active:scale-95 ${
                    isSelected
                      ? 'bg-gradient-to-r from-[#ff2a78] to-[#c026d3] text-white shadow-[0_12px_26px_-8px_rgba(236,34,161,0.58)]'
                      : isCurrentReal
                        ? 'border-2 border-[#ff2b7a]/60 bg-white/95 text-[#ff2b7a] shadow-[0_10px_24px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl'
                        : 'border border-white/90 bg-white/92 text-slate-900 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl hover:bg-white'
                  }`}
                >
                  <span className="text-[13px] font-bold leading-tight">
                    {SHORT_MONTHS_EN[idx]}
                  </span>
                  <span
                    className={`mt-0.5 text-[10px] font-semibold ${
                      isSelected ? 'text-white/85' : 'text-slate-500'
                    }`}
                  >
                    {enName}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* YEAR GRID */}
      {mode === 'year' && (
        <>
          <div className="flex w-full items-center justify-between gap-2 rounded-full border border-white/90 bg-white/94 px-2 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
            <button
              type="button"
              aria-label="Previous 12 years"
              onClick={() => setYearPageStart((s) => Math.max(1970, s - 12))}
              className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-full bg-slate-100/90 text-slate-800 transition-transform active:scale-95"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-mono-num text-[14px] font-bold text-slate-900">
              {yearPageStart} – {yearPageStart + 11}
            </span>
            <button
              type="button"
              aria-label="Next 12 years"
              onClick={() => setYearPageStart((s) => Math.min(2088, s + 12))}
              className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-full bg-slate-100/90 text-slate-800 transition-transform active:scale-95"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid w-full grid-cols-3 gap-2">
            {yearsGrid.map((yr) => {
              const isSelected = yr === year;
              const isCurrentReal = yr === todayYear;
              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() => {
                    onSelect(yr, monthIndex);
                    onClose();
                  }}
                  className={`touch-manipulation flex min-h-[48px] items-center justify-center rounded-full font-mono-num text-[14px] font-bold transition-all active:scale-95 ${
                    isSelected
                      ? 'bg-gradient-to-r from-[#ff2a78] to-[#c026d3] text-white shadow-[0_12px_26px_-8px_rgba(236,34,161,0.58)]'
                      : isCurrentReal
                        ? 'border-2 border-[#ff2b7a]/60 bg-white/95 text-[#ff2b7a] shadow-[0_10px_24px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl'
                        : 'border border-white/90 bg-white/92 text-slate-900 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl hover:bg-white'
                  }`}
                >
                  {yr}
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* Floating Footer Pills */}
      <div className="mt-1 flex items-center justify-center gap-2">
        {!isViewingToday && (
          <button
            type="button"
            onClick={() => {
              onJumpToday();
              onClose();
            }}
            className="touch-manipulation inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#ff2b7a] px-5 text-[12.5px] font-bold text-white shadow-[0_12px_26px_-8px_rgba(255,43,122,0.55)] transition-transform active:scale-95"
          >
            Jump to Today
          </button>
        )}
        <FloatingSecondaryPill onClick={onClose}>Close</FloatingSecondaryPill>
      </div>
    </FloatingPopupOverlay>
  );
};
