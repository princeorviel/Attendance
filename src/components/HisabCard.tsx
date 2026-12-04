import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Send,
  Share2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Account, AttendanceStatus, DataMismatchItem, SalaryRule } from '../types';
import {
  MONTH_NAMES,
  MonthCalculation,
  NEW_INSTALL_DEFAULT_SALARY_RULE,
  STATUS_META,
  areSalaryRulesEqual,
  buildFixedDaysSalaryRule,
  formatDisplayDate,
  formatRs,
  formatSalaryRuleLabel,
  getMoneyEntryNote,
  isRegularMoneyEntry,
} from '../utils/hazri';

interface HisabCardProps {
  account: Account;
  year?: number;
  monthIndex?: number;
  upToDate: string;
  monthStart: string;
  monthEnd: string;
  calculation: MonthCalculation;
  defaultSalaryRule?: SalaryRule;
  readOnlyFinance?: boolean;
  readOnlyHint?: string;
  salaryMismatch?: DataMismatchItem | null;
  onSendMismatchReview?: (
    mismatch: DataMismatchItem,
    note: string
  ) => Promise<void>;
  isCurrentMonth?: boolean;
  onOpenMonthPicker?: () => void;
  onOpenYearPicker?: () => void;
  onResetToCurrentMonth?: () => void;
  onChangeUpToDate: (value: string) => void;
  onChangeSalary: (value: number) => void;
  onChangeSalaryRule?: (
    rule: SalaryRule,
    options?: { setAsDefault?: boolean }
  ) => void;
  onShareLedger: () => void;
  onOpenLoanAccount?: () => void;
  onJumpToMonthYear?: (nextYear: number, nextMonthIndex: number) => void;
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
  defaultSalaryRule,
  readOnlyFinance,
  readOnlyHint,
  salaryMismatch,
  onSendMismatchReview,
  isCurrentMonth = true,
  onOpenMonthPicker,
  onOpenYearPicker,
  onResetToCurrentMonth,
  onChangeUpToDate,
  onChangeSalary,
  onChangeSalaryRule,
  onShareLedger,
  onOpenLoanAccount,
  onJumpToMonthYear,
}) => {
  const [salaryReviewSent, setSalaryReviewSent] = useState(false);
  const [carryForwardOpen, setCarryForwardOpen] = useState(false);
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
    totalLoanEmi,
    loanRemaining,
    loanTotalAdded,
    openingBalance,
    carryForwardBreakdown,
    netBalance,
    lastKnownSalary,
  } = calculation;

  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [customEditorOpen, setCustomEditorOpen] = useState(false);
  const [saveAsDefault, setSaveAsDefault] = useState(true);
  const [quickFixedDaysInput, setQuickFixedDaysInput] = useState(
    salaryRule.basis === 'custom_days' && salaryRule.customDays
      ? String(salaryRule.customDays)
      : ''
  );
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
    setQuickFixedDaysInput(
      salaryRule.basis === 'custom_days' && salaryRule.customDays
        ? String(salaryRule.customDays)
        : ''
    );
    setCustomSundayPaid(Boolean(salaryRule.sundayPaid));
    setCustomHolidayPaid(salaryRule.holidayPaid !== false);
    setCustomDeductMode(Boolean(salaryRule.deductAbsentOnly));
  }, [salaryRule, account.id]);

  useEffect(() => {
    setCarryForwardOpen(false);
  }, [account.id, year, monthIndex]);

  const effectiveDefaultRule: SalaryRule =
    defaultSalaryRule || NEW_INSTALL_DEFAULT_SALARY_RULE;
  const isWorkingDaysBasis = salaryBasis === 'working_days';
  const isCustomDirectRate =
    salaryBasis === 'custom_days' && Boolean(salaryRule.customDailyRate);
  const hasEarningsBasis = salary > 0 || isCustomDirectRate;
  const canEditRule = Boolean(!readOnlyFinance && onChangeSalaryRule);
  const hasCarryForward = Math.round(openingBalance) !== 0;
  const showTotalRow =
    hasEarningsBasis ||
    hasCarryForward ||
    totalAdvance > 0 ||
    totalLoanEmi > 0 ||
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

  const parsedQuickFixedDays = (() => {
    const t = quickFixedDaysInput.trim();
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

  const applyRule = (rule: SalaryRule) => {
    onChangeSalaryRule?.(rule, { setAsDefault: saveAsDefault });
    closeModal();
  };

  const handleSaveCustomRule = () => {
    if (!onChangeSalaryRule || !canSaveCustom) return;
    applyRule({
      basis: 'custom_days',
      customDailyRate:
        customRateMode === 'rate' ? parsedCustomRate || undefined : undefined,
      customDays:
        customRateMode === 'days' ? parsedCustomDays || undefined : undefined,
      sundayPaid: customSundayPaid,
      holidayPaid: customHolidayPaid,
      deductAbsentOnly: customDeductMode,
    });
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

      {/* Salary Mismatch Red Alert */}
      {salaryMismatch && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-red-400 bg-red-50 px-3 py-2 text-xs dark:border-red-700 dark:bg-red-950/50">
          <div className="min-w-0">
            <div className="font-extrabold text-red-700 dark:text-red-300">
              ❌ सैलरी डेटा मिसमैच ({salaryMismatch.title})
            </div>
            <div className="mt-0.5 text-[11px] text-red-800 dark:text-red-200">
              स्टाफ़: <strong>{salaryMismatch.staffDisplay}</strong> · मालिक (लॉक्ड):{' '}
              <strong>{salaryMismatch.ownerDisplay}</strong>
            </div>
          </div>
          {onSendMismatchReview && (
            <button
              type="button"
              disabled={salaryReviewSent}
              onClick={async () => {
                await onSendMismatchReview(
                  salaryMismatch,
                  'कृपया इस महीने की सैलरी जांच कर सुधारें'
                );
                setSalaryReviewSent(true);
              }}
              className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700 disabled:bg-amber-600"
            >
              <Send className="h-3 w-3" />
              <span>{salaryReviewSent ? 'रिव्यू भेजा गया' : 'रिव्यू भेजें'}</span>
            </button>
          )}
        </div>
      )}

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
          <div className="py-1 sm:py-1.5">
            <button
              type="button"
              onClick={() => setCarryForwardOpen(true)}
              className="touch-manipulation group -mx-2 flex min-h-[38px] w-[calc(100%+1rem)] items-center justify-between gap-2 rounded-xl px-2 py-1 text-left transition-colors hover:bg-indigo-50/70 active:bg-indigo-100/70 dark:hover:bg-indigo-950/40"
            >
              <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {openingBalance > 0
                    ? 'पिछला बाकी (Carry Forward)'
                    : 'पिछला एडवांस / बकाया'}
                </span>
                <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-indigo-600 underline decoration-indigo-300 underline-offset-2 group-hover:text-indigo-700 dark:text-indigo-400 dark:decoration-indigo-700">
                  विवरण देखें
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1">
                <span
                  className={`font-mono-num font-bold ${
                    openingBalance > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {openingBalance > 0
                    ? `+ ${formatRs(openingBalance)}`
                    : `− ${formatRs(Math.abs(openingBalance))}`}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600 dark:text-slate-500 dark:group-hover:text-indigo-400" />
              </span>
            </button>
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
                {isWorkingDaysBasis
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
                {unmarkedDays > 0 || isWorkingDaysBasis
                  ? `Leave ${counts.L} + Half ${counts.H} + बिना entry ${unmarkedDays} दिन`
                  : `Leave ${counts.L} + Half ${counts.H} दिन`}
              </span>
              <span className="font-mono-num shrink-0 font-medium text-red-600 dark:text-red-400">
                −{' '}
                {formatRs(
                  perDayRate *
                    (counts.L +
                      counts.H * 0.5 +
                      (unmarkedDays > 0 || isWorkingDaysBasis ? unmarkedDays : 0))
                )}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
              <span className="text-slate-700 dark:text-slate-200">
                {isWorkingDaysBasis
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

        {(totalLoanEmi > 0 || loanRemaining > 0) && (
          <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span className="font-medium text-amber-800 dark:text-amber-300">
                बड़े Advance / Loan किश्त (EMI)
              </span>
              {onOpenLoanAccount && (
                <button
                  type="button"
                  onClick={onOpenLoanAccount}
                  className="text-[11px] font-semibold text-indigo-600 underline decoration-indigo-300 underline-offset-2 hover:text-indigo-700 dark:text-indigo-400"
                >
                  {totalLoanEmi > 0 ? '(बदलें / देखें)' : '(किश्त काटें)'}
                </button>
              )}
            </div>
            <span className="font-mono-num shrink-0 font-semibold text-amber-700 dark:text-amber-300">
              − {formatRs(totalLoanEmi)}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
          <span className="text-slate-600 dark:text-slate-300">Payment मिली</span>
          <span className="font-mono-num shrink-0 font-medium text-emerald-600 dark:text-emerald-400">
            − {formatRs(totalPayment)}
          </span>
        </div>

        {showTotalRow && (
          <div className="flex items-center justify-between gap-2 pt-2.5 pb-0.5 text-sm font-bold sm:pt-3 sm:text-base">
            <span className="text-slate-900 dark:text-white">
              {totalLoanEmi > 0
                ? 'हाथ में देय सैलरी (किश्त बाद)'
                : hasCarryForward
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

                <div className="mt-3 space-y-2.5 max-h-[75vh] overflow-y-auto pr-0.5">
                  {/* Save as Default Toggle */}
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-3 py-2.5 dark:border-indigo-900 dark:bg-indigo-950/40">
                    <input
                      type="checkbox"
                      checked={saveAsDefault}
                      onChange={(e) => setSaveAsDefault(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-indigo-950 dark:text-indigo-100">
                        इसे अपना Default बनाएं
                      </div>
                      <p className="text-[11px] leading-snug text-indigo-800/80 dark:text-indigo-300/85">
                        अभी आपका Default:{' '}
                        <span className="font-semibold">
                          {formatSalaryRuleLabel(
                            effectiveDefaultRule,
                            totalWorkingDays,
                            daysInMonth
                          )}
                        </span>
                      </p>
                    </div>
                  </label>

                  {/* Option 1 (Primary Default for all months): Fixed 26 Days (salary ÷ 26) */}
                  <button
                    type="button"
                    onClick={() => applyRule(buildFixedDaysSalaryRule(26))}
                    className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
                      salaryBasis === 'custom_days' &&
                      salaryRule.customDays === 26 &&
                      !salaryRule.customDailyRate
                        ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/40'
                        : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                        <span>फिक्स 26 दिन (सैलरी ÷ 26 · सभी महीने)</span>
                        {areSalaryRulesEqual(
                          effectiveDefaultRule,
                          buildFixedDaysSalaryRule(26)
                        ) && (
                          <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            आपका Default
                          </span>
                        )}
                        {salaryBasis === 'custom_days' &&
                          salaryRule.customDays === 26 &&
                          !salaryRule.customDailyRate && (
                            <Check className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                          )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        कुल 26 दिन (सैलरी ÷ 26) · सिर्फ़ Absent / Unpaid Leave / Half कटेंगे
                      </p>
                    </div>
                    {salary > 0 && (
                      <span className="font-mono-num shrink-0 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                        {formatRs(salary / 26)}/दिन
                      </span>
                    )}
                  </button>

                  {/* Option 2: Auto 28 / 29 / 30 / 31 calendar month days */}
                  <button
                    type="button"
                    onClick={() => applyRule({ basis: 'calendar_days' })}
                    className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
                      salaryBasis === 'calendar_days'
                        ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/40'
                        : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                        <span>महीने के पूरे दिन (28 / 29 / 30 / 31)</span>
                        {areSalaryRulesEqual(effectiveDefaultRule, {
                          basis: 'calendar_days',
                        }) && (
                          <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            आपका Default
                          </span>
                        )}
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

                  {/* Option 3: Working days (Excluding Sundays) */}
                  <button
                    type="button"
                    onClick={() => applyRule({ basis: 'working_days' })}
                    className={`flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition-colors ${
                      salaryBasis === 'working_days'
                        ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/40'
                        : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                        <span>रविवार छोड़कर (ऑटो)</span>
                        {areSalaryRulesEqual(effectiveDefaultRule, {
                          basis: 'working_days',
                        }) && (
                          <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            आपका Default
                          </span>
                        )}
                        {salaryBasis === 'working_days' && (
                          <Check className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        इस महीने ÷ {totalWorkingDays} काम के दिन · Present + छुट्टी का पूरा पेमेंट
                      </p>
                    </div>
                    {salary > 0 && totalWorkingDays > 0 && (
                      <span className="font-mono-num shrink-0 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                        {formatRs(salary / totalWorkingDays)}/दिन
                      </span>
                    )}
                  </button>

                  {/* Option 3: Quick Fixed Days Selector (26 / 27 / 28 / 30 / 31 or own 1-31) */}
                  <div
                    className={`rounded-xl border p-3 ${
                      salaryBasis === 'custom_days' && Boolean(salaryRule.customDays)
                        ? 'border-indigo-500 bg-indigo-50/50 dark:border-indigo-500 dark:bg-indigo-950/30'
                        : 'border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        फिक्स दिन चुनें (कोई भी दिन Default करें)
                      </div>
                      {effectiveDefaultRule.basis === 'custom_days' &&
                        effectiveDefaultRule.customDays &&
                        !effectiveDefaultRule.customDailyRate && (
                          <span className="shrink-0 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            आपका Default: {effectiveDefaultRule.customDays} दिन
                          </span>
                        )}
                    </div>
                    <div className="mt-2 grid grid-cols-5 gap-1.5">
                      {[26, 27, 28, 30, 31].map((d) => {
                        const isSelected =
                          salaryBasis === 'custom_days' &&
                          salaryRule.customDays === d;
                        const isThisDefault =
                          effectiveDefaultRule.basis === 'custom_days' &&
                          effectiveDefaultRule.customDays === d &&
                          !effectiveDefaultRule.customDailyRate;
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => applyRule(buildFixedDaysSalaryRule(d))}
                            className={`flex min-h-[38px] flex-col items-center justify-center rounded-lg border px-1 py-1 text-xs font-bold transition-colors ${
                              isSelected
                                ? 'border-indigo-600 bg-indigo-600 text-white'
                                : isThisDefault
                                  ? 'border-emerald-500 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-200'
                                  : 'border-slate-200 bg-white text-slate-800 hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="font-mono-num">{d}</span>
                            <span
                              className={`text-[9px] font-medium ${
                                isSelected
                                  ? 'text-indigo-100'
                                  : isThisDefault
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {isThisDefault ? 'Default' : 'दिन'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-2 flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={31}
                        inputMode="numeric"
                        value={quickFixedDaysInput}
                        onChange={(e) => setQuickFixedDaysInput(e.target.value)}
                        placeholder="कोई भी दिन लिखें (1–31)"
                        className="min-h-[36px] min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono-num text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        disabled={!parsedQuickFixedDays}
                        onClick={() => {
                          if (!parsedQuickFixedDays) return;
                          applyRule(buildFixedDaysSalaryRule(parsedQuickFixedDays));
                        }}
                        className="min-h-[36px] shrink-0 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-45"
                      >
                        लागू करें
                      </button>
                    </div>
                    {salary > 0 && parsedQuickFixedDays && (
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {parsedQuickFixedDays} दिन पर प्रतिदिन रेट:{' '}
                        <span className="font-mono-num font-semibold text-indigo-600 dark:text-indigo-400">
                          {formatRs(salary / parsedQuickFixedDays)}/दिन
                        </span>
                      </p>
                    )}
                  </div>

                  {/* Option 4: Advanced Custom (Direct rate, Sunday/Holiday paid toggles) */}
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
                      <div className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                        <span>एडवांस कस्टम नियम (रेट / रविवार सेटिंग)</span>
                        {effectiveDefaultRule.basis === 'custom_days' &&
                          (Boolean(effectiveDefaultRule.customDailyRate) ||
                            !areSalaryRulesEqual(
                              effectiveDefaultRule,
                              buildFixedDaysSalaryRule(
                                effectiveDefaultRule.customDays || 30
                              )
                            )) && (
                            <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                              आपका Default
                            </span>
                          )}
                        {salaryBasis === 'custom_days' && (
                          <Check className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        सीधा प्रतिदिन रेट ₹, Sunday Paid, Holiday व Present/Absent नियम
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

                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={saveAsDefault}
                      onChange={(e) => setSaveAsDefault(e.target.checked)}
                      className="h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>इसे अपना Default सैलरी नियम भी बनाएं</span>
                  </label>

                  <button
                    type="button"
                    disabled={!canSaveCustom}
                    onClick={handleSaveCustomRule}
                    className="min-h-[44px] w-full rounded-xl bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {saveAsDefault
                      ? 'नियम सेव करें व Default बनाएं'
                      : 'नियम सेव करें'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Carry Forward (पिछला बाकी) Detailed Breakdown Modal */}
      {carryForwardOpen && hasCarryForward && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setCarryForwardOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="पिछला बाकी पूरा विवरण"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[86vh] w-full max-w-md flex-col rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-4 pt-4 pb-3 sm:px-5 dark:border-slate-800">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {openingBalance > 0
                    ? 'पिछला बाकी — पूरा विवरण'
                    : 'पिछला एडवांस / बकाया — पूरा विवरण'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {typeof monthIndex === 'number' && typeof year === 'number'
                    ? `${MONTH_NAMES[monthIndex]} ${year} से पहले के ${carryForwardBreakdown.length} महीने का हिसाब`
                    : `पिछले ${carryForwardBreakdown.length} महीने का संचित हिसाब`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCarryForwardOpen(false)}
                aria-label="बंद करें"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Total Summary Banner */}
            <div className="px-4 pt-3 sm:px-5">
              <div
                className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 ${
                  openingBalance > 0
                    ? 'border-emerald-200 bg-emerald-50/75 dark:border-emerald-900/70 dark:bg-emerald-950/35'
                    : 'border-rose-200 bg-rose-50/75 dark:border-rose-900/70 dark:bg-rose-950/35'
                }`}
              >
                <div>
                  <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {openingBalance > 0
                      ? 'कुल पिछला लेना बाकी (Carry Forward)'
                      : 'कुल पिछला एडवांस / बकाया'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    किसी भी महीने पर टैप करके पूरा हिसाब खोलें
                  </div>
                </div>
                <div
                  className={`font-mono-num shrink-0 text-lg font-extrabold ${
                    openingBalance > 0
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {openingBalance > 0
                    ? `+ ${formatRs(openingBalance)}`
                    : `− ${formatRs(Math.abs(openingBalance))}`}
                </div>
              </div>
            </div>

            {/* Month-by-Month Breakdown List */}
            <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto px-4 pb-4 sm:px-5">
              {carryForwardBreakdown.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  पिछले महीनों का कोई विवरण उपलब्ध नहीं है।
                </p>
              ) : (
                carryForwardBreakdown.map((item) => {
                  const monthNetPositive = item.monthNet >= 0;
                  const runningPositive = item.runningBalance >= 0;
                  const priorAdvEntries = (account.money || []).filter(
                    (m) =>
                      isRegularMoneyEntry(m) &&
                      m.t === 'adv' &&
                      m.d.slice(0, 7) === item.ymKey
                  );
                  const priorAdvWithReason = priorAdvEntries
                    .map((m) => ({
                      id: m.id,
                      amount: m.a,
                      date: m.d,
                      reason: getMoneyEntryNote(account, m),
                    }))
                    .filter((x) => Boolean(x.reason));

                  const handleJumpToPriorMonth = () => {
                    if (!onJumpToMonthYear) return;
                    setCarryForwardOpen(false);
                    onJumpToMonthYear(item.year, item.monthIndex);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  };

                  return (
                    <div
                      key={item.ymKey}
                      role={onJumpToMonthYear ? 'button' : undefined}
                      tabIndex={onJumpToMonthYear ? 0 : undefined}
                      onClick={onJumpToMonthYear ? handleJumpToPriorMonth : undefined}
                      onKeyDown={
                        onJumpToMonthYear
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleJumpToPriorMonth();
                              }
                            }
                          : undefined
                      }
                      className={`rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3 transition-colors dark:border-slate-800 dark:bg-slate-800/50 ${
                        onJumpToMonthYear
                          ? 'cursor-pointer hover:border-indigo-300 hover:bg-indigo-50/40 active:scale-[0.99] dark:hover:border-indigo-700 dark:hover:bg-indigo-950/30'
                          : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-white">
                            {MONTH_NAMES[item.monthIndex]} {item.year}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {item.salary > 0
                              ? `सैलरी ${formatRs(item.salary)} · ${item.payableDays} दिन`
                              : `${item.payableDays} दिन`}
                            {item.counts.P > 0 || item.counts.A > 0
                              ? ` (${item.counts.P}P · ${item.counts.A}A${
                                  item.counts.H > 0 ? ` · ${item.counts.H}H` : ''
                                }${item.counts.L > 0 ? ` · ${item.counts.L}L` : ''})`
                              : ''}
                          </div>
                        </div>
                        {onJumpToMonthYear && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleJumpToPriorMonth();
                            }}
                            className="touch-manipulation inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl border border-indigo-200 bg-white px-2.5 py-1 text-xs font-bold text-indigo-700 shadow-2xs transition-colors hover:bg-indigo-50 active:scale-[0.98] dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-indigo-950/60"
                          >
                            <span>खोलें</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-dashed border-slate-200 pt-2 text-xs dark:border-slate-700">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-slate-500 dark:text-slate-400">कमाई</span>
                          <span className="font-mono-num font-semibold text-slate-800 dark:text-slate-100">
                            {formatRs(item.grossEarned)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-slate-500 dark:text-slate-400">Advance</span>
                          <span className="font-mono-num font-semibold text-rose-600 dark:text-rose-400">
                            − {formatRs(item.totalAdvance)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-slate-500 dark:text-slate-400">Payment</span>
                          <span className="font-mono-num font-semibold text-emerald-600 dark:text-emerald-400">
                            − {formatRs(item.totalPayment)}
                          </span>
                        </div>
                        {item.totalLoanEmi > 0 ? (
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-amber-700 dark:text-amber-300">Loan किश्त</span>
                            <span className="font-mono-num font-semibold text-amber-700 dark:text-amber-300">
                              − {formatRs(item.totalLoanEmi)}
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-slate-500 dark:text-slate-400">महीने का नेट</span>
                            <span
                              className={`font-mono-num font-bold ${
                                monthNetPositive
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {monthNetPositive
                                ? `+ ${formatRs(item.monthNet)}`
                                : `− ${formatRs(Math.abs(item.monthNet))}`}
                            </span>
                          </div>
                        )}
                      </div>

                      {priorAdvWithReason.length > 0 && (
                        <div className="mt-2 space-y-0.5 rounded-lg bg-white/80 px-2.5 py-1.5 text-[11px] dark:bg-slate-900/60">
                          <div className="font-semibold text-rose-700 dark:text-rose-300">
                            Advance विवरण:
                          </div>
                          {priorAdvWithReason.map((adv) => (
                            <div
                              key={adv.id}
                              className="flex items-baseline justify-between gap-2 text-slate-600 dark:text-slate-300"
                            >
                              <span className="min-w-0 break-words">
                                {adv.reason} ({formatDisplayDate(adv.date)})
                              </span>
                              <span className="font-mono-num shrink-0 font-semibold text-rose-600 dark:text-rose-400">
                                {formatRs(adv.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-200/80 pt-1.5 text-[11px] dark:border-slate-700/80">
                        <span className="font-medium text-slate-600 dark:text-slate-300">
                          {item.totalLoanEmi > 0
                            ? `महीने का नेट: ${
                                monthNetPositive
                                  ? `+${formatRs(item.monthNet)}`
                                  : `−${formatRs(Math.abs(item.monthNet))}`
                              }`
                            : `${MONTH_NAMES[item.monthIndex]} के बाद कुल बाकी`}
                        </span>
                        <span
                          className={`font-mono-num font-bold ${
                            runningPositive
                              ? 'text-indigo-700 dark:text-indigo-300'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {item.totalLoanEmi > 0 ? 'कुल: ' : ''}
                          {runningPositive
                            ? `+ ${formatRs(item.runningBalance)}`
                            : `− ${formatRs(Math.abs(item.runningBalance))}`}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Actions */}
            <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-3 pb-safe sm:px-5 dark:border-slate-800">
              {onJumpToMonthYear && carryForwardBreakdown.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const latest =
                      carryForwardBreakdown[carryForwardBreakdown.length - 1];
                    setCarryForwardOpen(false);
                    onJumpToMonthYear(latest.year, latest.monthIndex);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="touch-manipulation min-h-[42px] flex-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-indigo-700 sm:text-sm"
                >
                  {MONTH_NAMES[
                    carryForwardBreakdown[carryForwardBreakdown.length - 1]
                      .monthIndex
                  ]}{' '}
                  का हिसाब खोलें →
                </button>
              )}
              <button
                type="button"
                onClick={() => setCarryForwardOpen(false)}
                className="touch-manipulation min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                बंद करें
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
