import React, { useEffect, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { MONTH_NAMES, MONTH_NAMES_HI } from '../utils/hazri';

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
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="महीना या साल चुनें"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-t-3xl border border-slate-200 bg-white p-4 pb-safe shadow-2xl sm:rounded-2xl sm:p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
              <CalendarDays className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                महीना / साल बदलें
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {MONTH_NAMES[monthIndex]} {year}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {!isViewingToday && (
              <button
                type="button"
                onClick={() => {
                  onJumpToday();
                  onClose();
                }}
                className="min-h-[32px] rounded-xl bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300"
              >
                आज
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="बंद करें"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mode Switcher: Month vs Year */}
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 dark:border-slate-800 dark:bg-slate-800/70">
          <button
            type="button"
            onClick={() => setMode('month')}
            className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
              mode === 'month'
                ? 'bg-white text-indigo-700 shadow-2xs dark:bg-slate-900 dark:text-indigo-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            महीना ({SHORT_MONTHS_EN[monthIndex]})
          </button>
          <button
            type="button"
            onClick={() => setMode('year')}
            className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
              mode === 'year'
                ? 'bg-white text-indigo-700 shadow-2xs dark:bg-slate-900 dark:text-indigo-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            साल ({draftYear})
          </button>
        </div>

        {/* MONTH GRID */}
        {mode === 'month' && (
          <div className="mt-3">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="पिछला साल"
                onClick={() => setDraftYear((y) => Math.max(1970, y - 1))}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setYearPageStart(Math.floor(draftYear / 12) * 12);
                  setMode('year');
                }}
                className="rounded-lg px-3 py-1 font-mono-num text-sm font-bold text-slate-900 hover:bg-slate-100 dark:text-white dark:hover:bg-slate-800"
              >
                {draftYear} ▾
              </button>
              <button
                type="button"
                aria-label="अगला साल"
                onClick={() => setDraftYear((y) => Math.min(2100, y + 1))}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {MONTH_NAMES_HI.map((hiName, idx) => {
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
                    className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border px-2 py-1.5 transition-all active:scale-95 ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                        : isCurrentReal
                          ? 'border-indigo-300 bg-indigo-50/70 text-indigo-800 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200'
                          : 'border-slate-200 bg-slate-50/80 text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="text-xs font-bold leading-tight">
                      {hiName}
                    </span>
                    <span
                      className={`mt-0.5 text-[10px] font-medium ${
                        isSelected
                          ? 'text-indigo-100'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {SHORT_MONTHS_EN[idx]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* YEAR GRID */}
        {mode === 'year' && (
          <div className="mt-3">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="पिछले 12 साल"
                onClick={() => setYearPageStart((s) => Math.max(1970, s - 12))}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                {yearPageStart} – {yearPageStart + 11}
              </span>
              <button
                type="button"
                aria-label="अगले 12 साल"
                onClick={() => setYearPageStart((s) => Math.min(2088, s + 12))}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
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
                    className={`flex min-h-[46px] items-center justify-center rounded-xl border font-mono-num text-sm font-bold transition-all active:scale-95 ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                        : isCurrentReal
                          ? 'border-indigo-300 bg-indigo-50/70 text-indigo-800 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200'
                          : 'border-slate-200 bg-slate-50/80 text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {yr}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
