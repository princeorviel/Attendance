import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Share2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Account, AttendanceStatus, SalaryRule } from '../types';
import {
  MONTH_NAMES,
  MonthCalculation,
  STATUS_META,
  formatDisplayDate,
  formatRs,
} from '../utils/hazri';

interface HisabCardProps {
  account: Account;
  year?: number;
  monthIndex?: number;
  upToDate: string;
  monthStart: string;
  monthEnd: string;
  calculation: MonthCalculation;
  readOnlyFinance?: boolean;
  readOnlyHint?: string;
  isCurrentMonth?: boolean;
  onOpenMonthPicker?: () => void;
  onOpenYearPicker?: () => void;
  onResetToCurrentMonth?: () => void;
  onChangeUpToDate: (value: string) => void;
  onChangeSalary: (value: number) => void;
  onChangeSalaryRule?: (rule: SalaryRule) => void;
  onShareLedger: () => void;
}

const STAT_KEYS: Array<{
  key: Exclude<AttendanceStatus, ''>;
  colorClass: string;
}> = [
  { key: 'P', colorClass: 'text-emerald-600 dark:text-emerald-400' },
  { key: 'A', colorClass: 'text-red-600 dark:text-red-400' },
  { key: 'L', colorClass: 'text-amber-600 dark:text-amber-400' },
  { key: 'H', colorClass: 'text-violet-600 dark:text-violet-400' },
  { key: 'O', colorClass: 'text-slate-600 dark:text-slate-300' },
];

export const HisabCard: React.FC<HisabCardProps> = ({
  account,
  year,
  monthIndex,
  upToDate,
  monthStart: _monthStart,
  monthEnd: _monthEnd,
  calculation,
  readOnlyFinance,
  readOnlyHint,
  isCurrentMonth = true,
  onOpenMonthPicker,
  onOpenYearPicker,
  onResetToCurrentMonth,
  onChangeUpToDate,
  onChangeSalary,
  onChangeSalaryRule,
  onShareLedger,
}) => {
  const {
    counts,
    daysInMonth,
    totalWorkingDays,
    workingDaysUpToDate,
    divisorDays,
    baseDaysUpToDate,
    salaryBasis,
    salaryRule,
    unmarkedDays,
    payableDays,
    salary,
    perDayRate,
    grossEarned,
    totalAdvance,
    totalPayment,
    openingBalance,
    netBalance,
    lastKnownSalary,
  } = calculation;

  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [customEditorOpen, setCustomEditorOpen] = useState(false);
  const [customRateMode, setCustomRateMode] = useState<'rate' | 'days'>(
    salaryRule.customDailyRate ? 'rate' : 'days'
  );
  const [customRateInput, setCustomRateInput] = useState(
    salaryRule.customDailyRate ? String(salaryRule.customDailyRate) : ''
  );
  const [customDaysInput, setCustomDaysInput] = useState(
    salaryRule.customDays ? String(salaryRule.customDays) : ''
  );
  const [customSundayPaid, setCustomSundayPaid] = useState(
    Boolean(salaryRule.sundayPaid)
  );
  const [customHolidayPaid, setCustomHolidayPaid] = useState(
    salaryRule.holidayPaid !== false
  );
  const [customDeductMode, setCustomDeductMode] = useState(
    Boolean(salaryRule.deductAbsentOnly)
  );

  useEffect(() => {
    setCustomRateMode(salaryRule.customDailyRate ? 'rate' : 'days');
    setCustomRateInput(
      salaryRule.customDailyRate ? String(salaryRule.customDailyRate) : ''
    );
    setCustomDaysInput(
      salaryRule.customDays ? String(salaryRule.customDays) : ''
    );
    setCustomSundayPaid(Boolean(salaryRule.sundayPaid));
    setCustomHolidayPaid(salaryRule.holidayPaid !== false);
    setCustomDeductMode(Boolean(salaryRule.deductAbsentOnly));
  }, [salaryRule, account.id]);

  const isDefaultRule = salaryBasis === 'working_days';
  const isCustomDirectRate =
    salaryBasis === 'custom_days' && Boolean(salaryRule.customDailyRate);
  const hasEarningsBasis = salary > 0 || isCustomDirectRate;
  const canEditRule = Boolean(!readOnlyFinance && onChangeSalaryRule);
  const hasCarryForward = Math.round(openingBalance) !== 0;
  const showTotalRow =
    hasEarningsBasis ||
    hasCarryForward ||
    totalAdvance > 0 ||
    totalPayment > 0;

  const parsedCustomRate = (() => {
    const t = customRateInput.trim();
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) && n > 0 ? n : null;
  })();

  const parsedCustomDays = (() => {
    const t = customDaysInput.trim();
    if (!t) return null;
    const n = Math.round(Number(t));
    return Number.isFinite(n) && n >= 1 && n <= 31 ? n : null;
  })();

  const canSaveCustom =
    customRateMode === 'rate'
      ? Boolean(parsedCustomRate)
      : Boolean(parsedCustomDays);

  const closeModal = () => {
    setRuleModalOpen(false);
    setCustomEditorOpen(false);
  };

  const handleSaveCustomRule = () => {
    if (!onChangeSalaryRule || !canSaveCustom) return;
    onChangeSalaryRule({
      basis: 'custom_days',
      customDailyRate:
        customRateMode === 'rate' ? parsedCustomRate || undefined : undefined,
      customDays:
        customRateMode === 'days' ? parsedCustomDays || undefined : undefined,
      sundayPaid: customSundayPaid,
      holidayPaid: customHolidayPaid,
      deductAbsentOnly: customDeductMode,
    });
    closeModal();
  };

  const ruleBadgeShort = isCustomDirectRate
    ? `${formatRs(perDayRate)}/दिन`
    : `÷${divisorDays}`;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold text-slate-900 sm:text-lg dark:text-white">
            {account.name} का हिसाब
          </h2>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
            {typeof monthIndex === 'number' &&
            typeof year === 'number' &&
            onOpenMonthPicker &&
            onOpenYearPicker ? (
              <>
                <button
                  type="button"
                  onClick={onOpenMonthPicker}
                  className="inline-flex items-center gap-0.5 rounded-md border border-indigo-200 bg-indigo-50/80 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                >
                  <span>{MONTH_NAMES[monthIndex]}</span>
                  <span className="text-[9px] opacity-75">▾</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenYearPicker}
                  className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono-num text-[11px] font-semibold text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <span>{year}</span>
                  <span className="text-[9px] opacity-75">▾</span>
                </button>
                {!isCurrentMonth && onResetToCurrentMonth && (
                  <button
                    type="button"
                    onClick={onResetToCurrentMonth}
                    className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                  >
                    आज
                  </button>
                )}
              </>
            ) : (
              <span className="font-mono-num text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
                {formatDisplayDate(upToDate)} तक
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onShareLedger}
          className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 sm:min-h-[38px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Share2 className="h-3.5 w-3.5" />
          <span>शेयर</span>
        </button>
      </div>

      {/* Date Filter & Monthly Salary Side-by-Side */}
      <div className="mt-2.5 grid grid-cols-2 gap-2 sm:mt-3.5 sm:gap-3">
        <div className="min-w-0">
          <label
            htmlFor="hisab-upto-date"
            className="block truncate text-[11px] font-medium text-slate-500 sm:text-xs dark:text-slate-400"
          >
            इस तारीख तक हिसाब
          </label>
          <input
            id="hisab-upto-date"
            type="date"
            value={upToDate}
            onChange={(e) => {
              if (e.target.value) onChangeUpToDate(e.target.value);
            }}
            className="mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono-num text-xs text-slate-900 focus:border-indigo-500 focus:outline-none sm:min-h-[44px] sm:px-3 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div className="min-w-0">
          <div className="flex items-center justify-between gap-1">
            <label
              htmlFor="monthly-salary-input"
              className="block truncate text-[11px] font-medium text-slate-500 sm:text-xs dark:text-slate-400"
            >
              महीने की सैलरी (₹)
            </label>
            {canEditRule && (
              <button
                type="button"
                onClick={() => {
                  setCustomEditorOpen(false);
                  setRuleModalOpen(true);
                }}
                className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-indigo-600 hover:underline sm:text-xs dark:text-indigo-400"
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>{ruleBadgeShort}</span>
              </button>
            )}
          </div>
          <input
            id="monthly-salary-input"
            type="number"
            inputMode="decimal"
            value={salary || ''}
            readOnly={Boolean(readOnlyFinance)}
            placeholder={readOnlyFinance ? 'Owner सेट करेंगे' : 'जैसे 12000'}
            onChange={(e) => {
              if (!readOnlyFinance) {
                onChangeSalary(parseFloat(e.target.value) || 0);
              }
            }}
            className={`mt-1 min-h-[40px] w-full rounded-xl border border-slate-200 px-2.5 py-1.5 font-mono-num text-sm font-semibold focus:outline-none sm:min-h-[44px] sm:px-3 sm:text-base dark:border-slate-700 ${
              readOnlyFinance
                ? 'cursor-not-allowed bg-slate-100 text-slate-500 dark:bg-slate-800/40 dark:text-slate-400'
                : 'bg-slate-50 text-slate-900 focus:border-indigo-500 dark:bg-slate-800 dark:text-slate-100'
            }`}
          />
        </div>
      </div>

      {readOnlyFinance ? (
        <p className="mt-1 text-[11px] font-medium text-slate-400">
          {readOnlyHint || 'केवल Owner सैलरी बदल सकते हैं'}
        </p>
      ) : (
        !hasEarningsBasis &&
        lastKnownSalary > 0 && (
          <button
            type="button"
            onClick={() => onChangeSalary(lastKnownSalary)}
            className="mt-1.5 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            पिछली सैलरी ({formatRs(lastKnownSalary)}) लागू करें
          </button>
        )
      )}

      {/* 5-Column Summary Strip */}
      <div className="mt-2.5 grid grid-cols-5 gap-1.5 sm:mt-3.5 sm:gap-2">
        {STAT_KEYS.map(({ key, colorClass }) => (
          <div
            key={key}
            className="rounded-xl bg-slate-50 px-1 py-2 text-center sm:py-2.5 dark:bg-slate-800/80"
          >
            <div className={`font-mono-num text-base font-bold sm:text-xl ${colorClass}`}>
              {counts[key]}
            </div>
            <div className="mt-0.5 text-[10px] font-medium text-slate-500 sm:text-[11px] dark:text-slate-400">
              {STATUS_META[key].label}
            </div>
          </div>
        ))}
      </div>

      {/* Calculation Breakdown */}
      <div className="mt-2.5 divide-y divide-dashed divide-slate-200 text-[13px] sm:mt-3.5 sm:text-sm dark:divide-slate-700/80">
        {hasCarryForward && (
          <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {openingBalance > 0
                ? 'पिछला बाकी (Carry Forward)'
                : 'पिछला एडवांस / बकाया'}
            </span>
            <span
              className={`font-mono-num shrink-0 font-semibold ${
                openingBalance > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {openingBalance > 0
                ? `+ ${formatRs(openingBalance)}`
                : `− ${formatRs(Math.abs(openingBalance))}`}
            </span>
          </div>
        )}

        {hasEarningsBasis && (
          <>
            <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
              <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span>
                  {isCustomDirectRate ? 'प्रतिदिन रेट' : 'महीने की सैलरी'}
                </span>
                {canEditRule ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomEditorOpen(false);
                      setRuleModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 font-medium text-indigo-600 underline decoration-indigo-300 underline-offset-2 hover:text-indigo-700 dark:text-indigo-400 dark:decoration-indigo-700"
                  >
                    <span>
                      {isCustomDirectRate
                        ? '(कस्टम · बदलें)'
                        : `(÷ ${divisorDays} दिन · बदलें)`}
                    </span>
                  </button>
                ) : (
                  <span>
                    {isCustomDirectRate ? '(कस्टम)' : `(÷ ${divisorDays} दिन)`}
                  </span>
                )}
              </div>
              <span className="font-mono-num shrink-0 font-medium text-slate-900 dark:text-slate-100">
                {isCustomDirectRate ? `${formatRs(perDayRate)}/दिन` : formatRs(salary)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
              <span className="text-slate-600 dark:text-slate-300">
                {isDefaultRule
                  ? `${workingDaysUpToDate} दिन (रविवार छोड़कर) × ${formatRs(perDayRate)}`
                  : `${baseDaysUpToDate} दिन × ${formatRs(perDayRate)}`}
              </span>
              <span className="font-mono-num shrink-0 font-medium text-slate-900 dark:text-slate-100">
                {formatRs(perDayRate * baseDaysUpToDate)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
              <span className="text-slate-600 dark:text-slate-300">
                Absent {counts.A} दिन × {formatRs(perDayRate)}
              </span>
              <span className="font-mono-num shrink-0 font-medium text-red-600 dark:text-red-400">
                − {formatRs(perDayRate * counts.A)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
              <span className="text-slate-600 dark:text-slate-300">
                {unmarkedDays > 0 || isDefaultRule
                  ? `Leave ${counts.L} + Half ${counts.H} + बिना entry ${unmarkedDays} दिन`
                  : `Leave ${counts.L} + Half ${counts.H} दिन`}
              </span>
              <span className="font-mono-num shrink-0 font-medium text-red-600 dark:text-red-400">
                −{' '}
                {formatRs(
                  perDayRate *
                    (counts.L +
                      counts.H * 0.5 +
                      (unmarkedDays > 0 || isDefaultRule ? unmarkedDays : 0))
                )}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
              <span className="text-slate-700 dark:text-slate-200">
                {isDefaultRule
                  ? `इस महीने की कमाई (${payableDays} दिन${
                      counts.O > 0 ? ` · ${counts.P}P + ${counts.O} छुट्टी Paid` : ''
                    })`
                  : `इस महीने की कमाई (${payableDays} दिन)`}
              </span>
              <span className="font-mono-num shrink-0 font-semibold text-slate-900 dark:text-white">
                {formatRs(grossEarned)}
              </span>
            </div>
          </>
        )}

        <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
          <span className="text-slate-600 dark:text-slate-300">Advance लिया</span>
          <span className="font-mono-num shrink-0 font-medium text-red-600 dark:text-red-400">
            − {formatRs(totalAdvance)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
          <span className="text-slate-600 dark:text-slate-300">Payment मिली</span>
          <span className="font-mono-num shrink-0 font-medium text-emerald-600 dark:text-emerald-400">
            − {formatRs(totalPayment)}
          </span>
        </div>

        {showTotalRow && (
          <div className="flex items-center justify-between gap-2 pt-2.5 pb-0.5 text-sm font-bold sm:pt-3 sm:text-base">
            <span className="text-slate-900 dark:text-white">
              {hasCarryForward
                ? 'कुल बाकी (पिछले हिसाब सहित)'
                : 'बाकी (इस तारीख तक)'}
            </span>
            <span
              className={`font-mono-num shrink-0 text-base sm:text-lg ${
                netBalance < 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-indigo-600 dark:text-indigo-400'
              }`}
            >
              {formatRs(netBalance)}
            </span>
          </div>
        )}

        {!hasEarningsBasis && (
          <p className="pt-2.5 text-center text-xs text-slate-500 dark:text-slate-400">
            सैलरी भरो तो इस महीने की कमाई भी जुड़ जाएगी
          </p>
        )}
      </div>

      {/* Salary Calculation Rule Picker Modal */}
      {ruleModalOpen && canEditRule && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={closeModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="सैलरी हिसाब का तरीका चुनें"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-4 pb-safe shadow-2xl sm:rounded-2xl sm:p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            {!customEditorOpen ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      सैलरी हिसाब का तरीका चुनें
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      अपनी दुकान या मालिक के नियम के हिसाब से चुनें
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeModal}
                    aria-label="बंद करें"
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-3.5 space-y-2.5">
                  {/* Option 1: Working days (Default) */}
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSalaryRule?.({ basis: 'working_days' });
                      closeModal();
                    }}
                    className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
                      salaryBasis === 'working_days'
                        ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/40'
                        : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                        <span>रविवार छोड़कर (Default)</span>
                        {salaryBasis === 'working_days' && (
                          <Check className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        सैलरी ÷ {totalWorkingDays} काम के दिन · Present + छुट्टी का पूरा पेमेंट
                      </p>
                    </div>
                    {salary > 0 && totalWorkingDays > 0 && (
                      <span className="font-mono-num shrink-0 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                        {formatRs(salary / totalWorkingDays)}/दिन
                      </span>
                    )}
                  </button>

                  {/* Option 2: Auto 28 / 29 / 30 / 31 calendar month days */}
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSalaryRule?.({ basis: 'calendar_days' });
                      closeModal();
                    }}
                    className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
                      salaryBasis === 'calendar_days'
                        ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/40'
                        : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                        <span>महीने के पूरे दिन (28 / 29 / 30 / 31)</span>
                        {salaryBasis === 'calendar_days' && (
                          <Check className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        महीने के हिसाब से अपने आप ÷ {daysInMonth} दिन · सिर्फ़ Absent / Leave / Half कटेंगे
                      </p>
                    </div>
                    {salary > 0 && (
                      <span className="font-mono-num shrink-0 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                        {formatRs(salary / daysInMonth)}/दिन
                      </span>
                    )}
                  </button>

                  {/* Option 3: Custom (User sets everything on their own) */}
                  <button
                    type="button"
                    onClick={() => setCustomEditorOpen(true)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
                      salaryBasis === 'custom_days'
                        ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/40'
                        : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                        <span>अपने हिसाब से सेट करें (Custom)</span>
                        {salaryBasis === 'custom_days' && (
                          <Check className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        प्रतिदिन रेट, महीने के दिन, रविवार व छुट्टी खुद तय करें
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCustomEditorOpen(false)}
                      aria-label="वापस"
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      अपना सैलरी नियम सेट करें
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={closeModal}
                    aria-label="बंद करें"
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-3.5 space-y-3">
                  {/* Rate Mode Selector */}
                  <div>
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      रेट कैसे तय हो?
                    </div>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setCustomRateMode('rate')}
                        className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          customRateMode === 'rate'
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                            : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        सीधा प्रतिदिन रेट (₹)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomRateMode('days')}
                        className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          customRateMode === 'days'
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                            : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        महीने की सैलरी से
                      </button>
                    </div>

                    {customRateMode === 'rate' ? (
                      <input
                        type="number"
                        min="1"
                        inputMode="decimal"
                        value={customRateInput}
                        onChange={(e) => setCustomRateInput(e.target.value)}
                        placeholder="प्रतिदिन रेट ₹ लिखें"
                        className="mt-2 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono-num text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    ) : (
                      <input
                        type="number"
                        min="1"
                        max="31"
                        inputMode="numeric"
                        value={customDaysInput}
                        onChange={(e) => setCustomDaysInput(e.target.value)}
                        placeholder="महीने के कुल दिन (1–31)"
                        className="mt-2 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono-num text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    )}
                  </div>

                  {/* Custom Toggles */}
                  <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        रविवार का पैसा मिले (Sunday Paid)
                      </span>
                      <button
                        type="button"
                        onClick={() => setCustomSundayPaid((v) => !v)}
                        className={`min-h-[34px] min-w-[64px] rounded-lg px-3 text-xs font-semibold ${
                          customSundayPaid
                            ? 'bg-indigo-600 text-white'
                            : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {customSundayPaid ? 'हाँ' : 'नहीं'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        अन्य छुट्टी का पैसा मिले (Holiday Paid)
                      </span>
                      <button
                        type="button"
                        onClick={() => setCustomHolidayPaid((v) => !v)}
                        className={`min-h-[34px] min-w-[64px] rounded-lg px-3 text-xs font-semibold ${
                          customHolidayPaid
                            ? 'bg-indigo-600 text-white'
                            : 'border border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {customHolidayPaid ? 'हाँ' : 'नहीं'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        हिसाब का तरीका
                      </span>
                      <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                        <button
                          type="button"
                          onClick={() => setCustomDeductMode(false)}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                            !customDeductMode
                              ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          Present गिनें
                        </button>
                        <button
                          type="button"
                          onClick={() => setCustomDeductMode(true)}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                            customDeductMode
                              ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          Absent काटें
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canSaveCustom}
                    onClick={handleSaveCustomRule}
                    className="min-h-[44px] w-full rounded-xl bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    नियम सेव करें
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
