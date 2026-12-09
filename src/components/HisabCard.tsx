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
import {
  Account,
  AttendanceStatus,
  BusinessSetupProfile,
  DataMismatchItem,
  SalaryRule,
} from '../types';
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
import { calculateStaffStatutoryPayroll } from '../utils/businessCompliance';
import {
  BusinessDomainConfig,
  getDomainConfigById,
} from '../utils/businessDomain';

interface HisabCardProps {
  account: Account;
  year?: number;
  monthIndex?: number;
  upToDate: string;
  monthStart: string;
  monthEnd: string;
  calculation: MonthCalculation;
  defaultSalaryRule?: SalaryRule;
  businessProfile?: BusinessSetupProfile | null;
  domain?: BusinessDomainConfig;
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
  onOpenTransactions?: (filter: 'all' | 'adv' | 'pay') => void;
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
  businessProfile,
  domain,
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
  onOpenTransactions,
  onJumpToMonthYear,
}) => {
  const activeDomain = domain || getDomainConfigById(businessProfile?.businessTypeId);
  const isLandlordMode = activeDomain.mode === 'landlord';
  const isCoachingMode = activeDomain.mode === 'coaching';
  const isCollectionMode = isLandlordMode || isCoachingMode;
  const [salaryReviewSent, setSalaryReviewSent] = useState(false);
  const [carryForwardOpen, setCarryForwardOpen] = useState(false);
  const {
    counts,
    daysInMonth,
    totalWorkingDays,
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
  const accountedDeductDays =
    counts.A + counts.L + counts.H * 0.5 + unmarkedDays;
  const totalDeductDays = Math.max(0, baseDaysUpToDate - payableDays);
  const otherDeductDays = Math.max(0, totalDeductDays - accountedDeductDays);
  const showItemizedDeductions =
    totalDeductDays > 0.001 &&
    payableDays > 0 &&
    accountedDeductDays + otherDeductDays <= baseDaysUpToDate + 0.001;
  const statutory = calculateStaffStatutoryPayroll(
    salary,
    grossEarned,
    businessProfile
  );
  const collectionTotalBilled = (salary || 0) + (totalAdvance || 0);
  const collectionDue = collectionTotalBilled - (totalPayment || 0);
  const adjustedNetBalance = isCollectionMode
    ? collectionDue
    : netBalance + statutory.netAdjustment;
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
    ? `${formatRs(perDayRate)}/day`
    : `÷${divisorDays}`;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold text-slate-900 sm:text-lg dark:text-white">
            {account.name}&apos;s {activeDomain.tabs.salary}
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
                    Today
                  </button>
                )}
              </>
            ) : (
              <span className="font-mono-num text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
                Up to {formatDisplayDate(upToDate)}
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
          <span>Share</span>
        </button>
      </div>

      {/* Salary Mismatch Red Alert */}
      {salaryMismatch && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-red-400 bg-red-50 px-3 py-2 text-xs dark:border-red-700 dark:bg-red-950/50">
          <div className="min-w-0">
            <div className="font-extrabold text-red-700 dark:text-red-300">
              Salary Data Mismatch ({salaryMismatch.title})
            </div>
            <div className="mt-0.5 text-[11px] text-red-800 dark:text-red-200">
              Staff: <strong>{salaryMismatch.staffDisplay}</strong> · Owner (Locked):{' '}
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
                  'Please review and update this month salary'
                );
                setSalaryReviewSent(true);
              }}
              className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700 disabled:bg-amber-600"
            >
              <Send className="h-3 w-3" />
              <span>{salaryReviewSent ? 'Review Sent' : 'Send Review'}</span>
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
            Calculate Up To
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
              {activeDomain.copy.baseAmountLabel} (₹)
            </label>
            {canEditRule && !isCollectionMode && (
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
            placeholder={
              readOnlyFinance
                ? `Set by ${activeDomain.ownerLabel}`
                : activeDomain.copy.baseAmountPlaceholder
            }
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
          {readOnlyHint ||
            `Only the ${activeDomain.ownerLabel} can edit ${activeDomain.copy.baseAmountLabel.toLowerCase()}`}
        </p>
      ) : (
        !hasEarningsBasis &&
        lastKnownSalary > 0 && (
          <button
            type="button"
            onClick={() => onChangeSalary(lastKnownSalary)}
            className={`mt-1.5 text-xs font-semibold hover:underline ${activeDomain.theme.accentText}`}
          >
            Apply previous {activeDomain.copy.baseAmountLabel.toLowerCase()} (
            {formatRs(lastKnownSalary)})
          </button>
        )
      )}

      {!isCollectionMode && calculation.todayExcludedUnmarked && hasEarningsBasis && (
        <p className="mt-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Today&apos;s attendance is not marked yet — today is excluded from salary until marked.
        </p>
      )}

      {/* Attendance Summary Strip (Hidden for Landlord; P/A/L/O for Coaching; full 5-col for Payroll) */}
      {!isLandlordMode && (
        <div
          className={`mt-2.5 grid gap-1.5 sm:mt-3.5 sm:gap-2 ${
            isCoachingMode ? 'grid-cols-4' : 'grid-cols-5'
          }`}
        >
          {(isCoachingMode
            ? STAT_KEYS.filter((s) => s.key !== 'H')
            : STAT_KEYS
          ).map(({ key, colorClass }) => (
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
      )}

      {/* Calculation Breakdown */}
      <div className="mt-2.5 divide-y divide-dashed divide-slate-200 text-[13px] sm:mt-3.5 sm:text-sm dark:divide-slate-700/80">
        {hasCarryForward && !isCollectionMode && (
          <div className="py-1 sm:py-1.5">
            <button
              type="button"
              onClick={() => setCarryForwardOpen(true)}
              className="touch-manipulation group -mx-2 flex min-h-[38px] w-[calc(100%+1rem)] items-center justify-between gap-2 rounded-xl px-2 py-1 text-left transition-colors hover:bg-indigo-50/70 active:bg-indigo-100/70 dark:hover:bg-indigo-950/40"
            >
              <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {openingBalance > 0
                    ? 'Opening Balance (Carry Forward)'
                    : 'Previous Advance Balance'}
                </span>
                <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-indigo-600 underline decoration-indigo-300 underline-offset-2 group-hover:text-indigo-700 dark:text-indigo-400 dark:decoration-indigo-700">
                  View Details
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

        {isCollectionMode && salary > 0 && (
          <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
            <span className="text-slate-700 dark:text-slate-200">
              {activeDomain.copy.baseAmountLabel}
            </span>
            <span className="font-mono-num shrink-0 font-semibold text-slate-900 dark:text-white">
              {formatRs(salary)}
            </span>
          </div>
        )}

        {!isCollectionMode &&
          hasEarningsBasis &&
          (showItemizedDeductions ? (
            <>
              <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
                <span className="text-slate-600 dark:text-slate-300">
                  {isWorkingDaysBasis
                    ? `Base Salary (${baseDaysUpToDate} working ${baseDaysUpToDate === 1 ? 'day' : 'days'} × ${formatRs(perDayRate)})`
                    : `Base Salary (${baseDaysUpToDate} ${baseDaysUpToDate === 1 ? 'day' : 'days'} × ${formatRs(perDayRate)})`}
                </span>
                <span className="font-mono-num shrink-0 font-semibold text-slate-900 dark:text-slate-100">
                  {formatRs(perDayRate * baseDaysUpToDate)}
                </span>
              </div>

              {counts.A > 0 && (
                <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
                  <span className="text-slate-600 dark:text-slate-300">
                    Absent ({counts.A} {counts.A === 1 ? 'day' : 'days'})
                  </span>
                  <span className="font-mono-num shrink-0 font-medium text-red-600 dark:text-red-400">
                    − {formatRs(perDayRate * counts.A)}
                  </span>
                </div>
              )}

              {counts.L > 0 && (
                <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
                  <span className="text-slate-600 dark:text-slate-300">
                    Leave ({counts.L} {counts.L === 1 ? 'day' : 'days'})
                  </span>
                  <span className="font-mono-num shrink-0 font-medium text-red-600 dark:text-red-400">
                    − {formatRs(perDayRate * counts.L)}
                  </span>
                </div>
              )}

              {counts.H > 0 && (
                <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
                  <span className="text-slate-600 dark:text-slate-300">
                    Half Day ({counts.H})
                  </span>
                  <span className="font-mono-num shrink-0 font-medium text-red-600 dark:text-red-400">
                    − {formatRs(perDayRate * counts.H * 0.5)}
                  </span>
                </div>
              )}

              {unmarkedDays > 0 && (
                <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
                  <span className="text-slate-600 dark:text-slate-300">
                    Unmarked ({unmarkedDays} {unmarkedDays === 1 ? 'day' : 'days'})
                  </span>
                  <span className="font-mono-num shrink-0 font-medium text-red-600 dark:text-red-400">
                    − {formatRs(perDayRate * unmarkedDays)}
                  </span>
                </div>
              )}

              {otherDeductDays > 0.01 && (
                <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
                  <span className="text-slate-600 dark:text-slate-300">
                    Unpaid Holiday ({Number(otherDeductDays.toFixed(1))}{' '}
                    {otherDeductDays === 1 ? 'day' : 'days'})
                  </span>
                  <span className="font-mono-num shrink-0 font-medium text-red-600 dark:text-red-400">
                    − {formatRs(perDayRate * otherDeductDays)}
                  </span>
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
              <span className="text-slate-700 dark:text-slate-200">
                {payableDays > 0
                  ? `Salary Earned (${payableDays} ${payableDays === 1 ? 'day' : 'days'} × ${formatRs(perDayRate)})`
                  : 'Salary Earned (0 days)'}
              </span>
              <span className="font-mono-num shrink-0 font-semibold text-slate-900 dark:text-white">
                {formatRs(grossEarned)}
              </span>
            </div>
          ))}

        {totalAdvance > 0 &&
          (onOpenTransactions ? (
            <div className="py-1 sm:py-1.5">
              <button
                type="button"
                onClick={() => onOpenTransactions('adv')}
                className="touch-manipulation group -mx-2 flex min-h-[38px] w-[calc(100%+1rem)] items-center justify-between gap-2 rounded-xl px-2 py-1 text-left transition-colors hover:bg-rose-50/70 active:bg-rose-100/70 dark:hover:bg-rose-950/35"
              >
                <span className="font-medium text-slate-700 group-hover:text-rose-700 dark:text-slate-200 dark:group-hover:text-rose-300">
                  {isCollectionMode
                    ? activeDomain.copy.chargeOrAdvanceLabel
                    : 'Advance Taken'}
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  <span
                    className={`font-mono-num font-semibold ${
                      isCollectionMode
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {isCollectionMode ? '+ ' : '− '}
                    {formatRs(totalAdvance)}
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-rose-600 dark:text-slate-500 dark:group-hover:text-rose-400" />
                </span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
              <span className="text-slate-600 dark:text-slate-300">
                {isCollectionMode
                  ? activeDomain.copy.chargeOrAdvanceLabel
                  : 'Advance Taken'}
              </span>
              <span
                className={`font-mono-num shrink-0 font-medium ${
                  isCollectionMode
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {isCollectionMode ? '+ ' : '− '}
                {formatRs(totalAdvance)}
              </span>
            </div>
          ))}

        {!isCollectionMode && totalLoanEmi > 0 && (
          <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span className="font-medium text-amber-800 dark:text-amber-300">
                Big Advance EMI
              </span>
              {onOpenLoanAccount && (
                <button
                  type="button"
                  onClick={onOpenLoanAccount}
                  className="text-[11px] font-semibold text-indigo-600 underline decoration-indigo-300 underline-offset-2 hover:text-indigo-700 dark:text-indigo-400"
                >
                  (Edit / View)
                </button>
              )}
            </div>
            <span className="font-mono-num shrink-0 font-semibold text-amber-700 dark:text-amber-300">
              − {formatRs(totalLoanEmi)}
            </span>
          </div>
        )}

        {totalPayment > 0 &&
          (onOpenTransactions ? (
            <div className="py-1 sm:py-1.5">
              <button
                type="button"
                onClick={() => onOpenTransactions('pay')}
                className="touch-manipulation group -mx-2 flex min-h-[38px] w-[calc(100%+1rem)] items-center justify-between gap-2 rounded-xl px-2 py-1 text-left transition-colors hover:bg-emerald-50/70 active:bg-emerald-100/70 dark:hover:bg-emerald-950/35"
              >
                <span className="font-medium text-slate-700 group-hover:text-emerald-700 dark:text-slate-200 dark:group-hover:text-emerald-300">
                  {isCollectionMode
                    ? activeDomain.copy.paymentEntryLabel
                    : 'Payment Received'}
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  <span className="font-mono-num font-semibold text-emerald-600 dark:text-emerald-400">
                    − {formatRs(totalPayment)}
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-600 dark:text-slate-500 dark:group-hover:text-emerald-400" />
                </span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
              <span className="text-slate-600 dark:text-slate-300">
                {isCollectionMode
                  ? activeDomain.copy.paymentEntryLabel
                  : 'Payment Received'}
              </span>
              <span className="font-mono-num shrink-0 font-medium text-emerald-600 dark:text-emerald-400">
                − {formatRs(totalPayment)}
              </span>
            </div>
          ))}

        {statutory.taAmount > 0 && (
          <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
            <span className="text-slate-600 dark:text-slate-300">
              TA (Travel Allowance)
            </span>
            <span className="font-mono-num shrink-0 font-semibold text-emerald-600 dark:text-emerald-400">
              + {formatRs(statutory.taAmount)}
            </span>
          </div>
        )}

        {statutory.daAmount > 0 && (
          <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
            <span className="text-slate-600 dark:text-slate-300">
              DA ({businessProfile?.defaultDaPercent || 0}% Allowance)
            </span>
            <span className="font-mono-num shrink-0 font-semibold text-emerald-600 dark:text-emerald-400">
              + {formatRs(statutory.daAmount)}
            </span>
          </div>
        )}

        {statutory.esicEmployee > 0 && (
          <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
            <span className="text-slate-600 dark:text-slate-300">
              ESIC (0.75% Emp · Er {formatRs(statutory.esicEmployer)})
            </span>
            <span className="font-mono-num shrink-0 font-medium text-rose-600 dark:text-rose-400">
              − {formatRs(statutory.esicEmployee)}
            </span>
          </div>
        )}

        {statutory.pfEmployee > 0 && (
          <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
            <span className="text-slate-600 dark:text-slate-300">
              EPF / PF (12% Emp · Er {formatRs(statutory.pfEmployer)})
            </span>
            <span className="font-mono-num shrink-0 font-medium text-rose-600 dark:text-rose-400">
              − {formatRs(statutory.pfEmployee)}
            </span>
          </div>
        )}

        {statutory.professionalTax > 0 && (
          <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
            <span className="text-slate-600 dark:text-slate-300">
              Professional Tax ({businessProfile?.stateCode || 'State'})
            </span>
            <span className="font-mono-num shrink-0 font-medium text-rose-600 dark:text-rose-400">
              − {formatRs(statutory.professionalTax)}
            </span>
          </div>
        )}

        {statutory.tdsAmount > 0 && (
          <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
            <span className="text-slate-600 dark:text-slate-300">
              Income Tax (Est. Monthly TDS)
            </span>
            <span className="font-mono-num shrink-0 font-medium text-rose-600 dark:text-rose-400">
              − {formatRs(statutory.tdsAmount)}
            </span>
          </div>
        )}

        {showTotalRow && (
          <div className="flex items-center justify-between gap-2 pt-2.5 pb-0.5 text-sm font-bold sm:pt-3 sm:text-base">
            <span className="text-slate-900 dark:text-white">
              {isCollectionMode
                ? adjustedNetBalance <= 0
                  ? isLandlordMode
                    ? 'Rent Paid (Full)'
                    : 'Fees Paid (Full)'
                  : isLandlordMode
                    ? 'Rent Pending (बकाया)'
                    : 'Fee Pending (बकाया)'
                : statutory.hasAnyAdjustment
                  ? 'In-Hand Payable (After Rules)'
                  : totalLoanEmi > 0
                    ? 'In-Hand Payable (After EMI)'
                    : hasCarryForward
                      ? 'Net Payable (Incl. Opening)'
                      : 'Net Payable'}
            </span>
            <span
              className={`font-mono-num shrink-0 text-base sm:text-lg ${
                isCollectionMode
                  ? adjustedNetBalance <= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : activeDomain.theme.accentText
                  : adjustedNetBalance < 0
                    ? 'text-red-600 dark:text-red-400'
                    : activeDomain.theme.accentText
              }`}
            >
              {isCollectionMode && adjustedNetBalance <= 0
                ? adjustedNetBalance < 0
                  ? `Extra +${formatRs(Math.abs(adjustedNetBalance))}`
                  : '₹0 (Paid)'
                : formatRs(adjustedNetBalance)}
            </span>
          </div>
        )}

        {!hasEarningsBasis && (
          <p className="pt-2.5 text-center text-xs text-slate-500 dark:text-slate-400">
            Enter {activeDomain.copy.baseAmountLabel.toLowerCase()} above to
            calculate automatically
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
            aria-label="Choose salary calculation rule"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-4 pb-safe shadow-2xl sm:rounded-2xl sm:p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            {!customEditorOpen ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Salary Calculation Rule
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Select how daily rate is calculated each month
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeModal}
                    aria-label="Close"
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
                        Set as Default Rule
                      </div>
                      <p className="text-[11px] leading-snug text-indigo-800/80 dark:text-indigo-300/85">
                        Current Default:{' '}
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
                        <span>Fixed 26 Days (Salary ÷ 26 · All Months)</span>
                        {areSalaryRulesEqual(
                          effectiveDefaultRule,
                          buildFixedDaysSalaryRule(26)
                        ) && (
                          <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            Default
                          </span>
                        )}
                        {salaryBasis === 'custom_days' &&
                          salaryRule.customDays === 26 &&
                          !salaryRule.customDailyRate && (
                            <Check className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                          )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        26-day base · Only Absent, Unpaid Leave &amp; Half Day are deducted
                      </p>
                    </div>
                    {salary > 0 && (
                      <span className="font-mono-num shrink-0 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                        {formatRs(salary / 26)}/day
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
                        <span>Calendar Month Days (28 / 29 / 30 / 31)</span>
                        {areSalaryRulesEqual(effectiveDefaultRule, {
                          basis: 'calendar_days',
                        }) && (
                          <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            Default
                          </span>
                        )}
                        {salaryBasis === 'calendar_days' && (
                          <Check className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Auto ÷ {daysInMonth} days · Only Absent, Leave &amp; Half Day deducted
                      </p>
                    </div>
                    {salary > 0 && (
                      <span className="font-mono-num shrink-0 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                        {formatRs(salary / daysInMonth)}/day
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
                        <span>Working Days (Excl. Sundays)</span>
                        {areSalaryRulesEqual(effectiveDefaultRule, {
                          basis: 'working_days',
                        }) && (
                          <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            Default
                          </span>
                        )}
                        {salaryBasis === 'working_days' && (
                          <Check className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        ÷ {totalWorkingDays} working days this month · Paid for Present + Holidays
                      </p>
                    </div>
                    {salary > 0 && totalWorkingDays > 0 && (
                      <span className="font-mono-num shrink-0 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                        {formatRs(salary / totalWorkingDays)}/day
                      </span>
                    )}
                  </button>

                  {/* Option 4: Quick Fixed Days Selector (26 / 27 / 28 / 30 / 31 or own 1-31) */}
                  <div
                    className={`rounded-xl border p-3 ${
                      salaryBasis === 'custom_days' && Boolean(salaryRule.customDays)
                        ? 'border-indigo-500 bg-indigo-50/50 dark:border-indigo-500 dark:bg-indigo-950/30'
                        : 'border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        Custom Fixed Days
                      </div>
                      {effectiveDefaultRule.basis === 'custom_days' &&
                        effectiveDefaultRule.customDays &&
                        !effectiveDefaultRule.customDailyRate && (
                          <span className="shrink-0 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            Default: {effectiveDefaultRule.customDays}d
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
                              {isThisDefault ? 'Default' : 'days'}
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
                        placeholder="Enter days (1–31)"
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
                        Apply
                      </button>
                    </div>
                    {salary > 0 && parsedQuickFixedDays && (
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        Daily rate at {parsedQuickFixedDays} days:{' '}
                        <span className="font-mono-num font-semibold text-indigo-600 dark:text-indigo-400">
                          {formatRs(salary / parsedQuickFixedDays)}/day
                        </span>
                      </p>
                    )}
                  </div>

                  {/* Option 5: Advanced Custom (Direct rate, Sunday/Holiday paid toggles) */}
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
                        <span>Advanced Custom Rule</span>
                        {effectiveDefaultRule.basis === 'custom_days' &&
                          (Boolean(effectiveDefaultRule.customDailyRate) ||
                            !areSalaryRulesEqual(
                              effectiveDefaultRule,
                              buildFixedDaysSalaryRule(
                                effectiveDefaultRule.customDays || 30
                              )
                            )) && (
                            <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                              Default
                            </span>
                          )}
                        {salaryBasis === 'custom_days' && (
                          <Check className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Direct daily rate ₹, Sunday Paid, Holiday &amp; deduction rules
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
                      aria-label="Back"
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Custom Salary Rule
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={closeModal}
                    aria-label="Close"
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-3.5 space-y-3">
                  {/* Rate Mode Selector */}
                  <div>
                    <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      How should daily rate be calculated?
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
                        Direct Daily Rate (₹)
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
                        From Monthly Salary
                      </button>
                    </div>

                    {customRateMode === 'rate' ? (
                      <input
                        type="number"
                        min="1"
                        inputMode="decimal"
                        value={customRateInput}
                        onChange={(e) => setCustomRateInput(e.target.value)}
                        placeholder="Enter daily rate ₹"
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
                        placeholder="Total monthly days (1–31)"
                        className="mt-2 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono-num text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    )}
                  </div>

                  {/* Custom Toggles */}
                  <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        Sunday Paid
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
                        {customSundayPaid ? 'Yes' : 'No'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        Public Holiday Paid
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
                        {customHolidayPaid ? 'Yes' : 'No'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        Calculation Mode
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
                          Count Present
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
                          Deduct Absent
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
                    <span>Set this as my Default salary rule</span>
                  </label>

                  <button
                    type="button"
                    disabled={!canSaveCustom}
                    onClick={handleSaveCustomRule}
                    className="min-h-[44px] w-full rounded-xl bg-indigo-600 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {saveAsDefault ? 'Save & Set as Default' : 'Save Rule'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Carry Forward Detailed Breakdown Modal */}
      {carryForwardOpen && hasCarryForward && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setCarryForwardOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Opening Balance Breakdown"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[86vh] w-full max-w-md flex-col rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-4 pt-4 pb-3 sm:px-5 dark:border-slate-800">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {openingBalance > 0
                    ? 'Opening Balance Breakdown'
                    : 'Previous Advance Balance'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {typeof monthIndex === 'number' && typeof year === 'number'
                    ? `${carryForwardBreakdown.length} prior ${carryForwardBreakdown.length === 1 ? 'month' : 'months'} before ${MONTH_NAMES[monthIndex]} ${year}`
                    : `Summary of ${carryForwardBreakdown.length} previous months`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCarryForwardOpen(false)}
                aria-label="Close"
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
                      ? 'Total Carry Forward Due'
                      : 'Total Previous Advance'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tap any month below to open its full statement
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
                  No previous month history available.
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
                              ? `Salary ${formatRs(item.salary)} · ${item.payableDays} days`
                              : `${item.payableDays} days`}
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
                            <span>Open</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-dashed border-slate-200 pt-2 text-xs dark:border-slate-700">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-slate-500 dark:text-slate-400">Earned</span>
                          <span className="font-mono-num font-semibold text-slate-800 dark:text-slate-100">
                            {formatRs(item.grossEarned)}
                          </span>
                        </div>
                        {item.totalAdvance > 0 && (
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-slate-500 dark:text-slate-400">Advance</span>
                            <span className="font-mono-num font-semibold text-rose-600 dark:text-rose-400">
                              − {formatRs(item.totalAdvance)}
                            </span>
                          </div>
                        )}
                        {item.totalPayment > 0 && (
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-slate-500 dark:text-slate-400">Payment</span>
                            <span className="font-mono-num font-semibold text-emerald-600 dark:text-emerald-400">
                              − {formatRs(item.totalPayment)}
                            </span>
                          </div>
                        )}
                        {item.totalLoanEmi > 0 && (
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-amber-700 dark:text-amber-300">Big Advance EMI</span>
                            <span className="font-mono-num font-semibold text-amber-700 dark:text-amber-300">
                              − {formatRs(item.totalLoanEmi)}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-slate-500 dark:text-slate-400">Month Net</span>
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
                      </div>

                      {priorAdvWithReason.length > 0 && (
                        <div className="mt-2 space-y-0.5 rounded-lg bg-white/80 px-2.5 py-1.5 text-[11px] dark:bg-slate-900/60">
                          <div className="font-semibold text-rose-700 dark:text-rose-300">
                            Advance Notes:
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
                            ? `Month Net: ${
                                monthNetPositive
                                  ? `+${formatRs(item.monthNet)}`
                                  : `−${formatRs(Math.abs(item.monthNet))}`
                              }`
                            : `Closing after ${MONTH_NAMES[item.monthIndex]}`}
                        </span>
                        <span
                          className={`font-mono-num font-bold ${
                            runningPositive
                              ? 'text-indigo-700 dark:text-indigo-300'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {item.totalLoanEmi > 0 ? 'Balance: ' : ''}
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
                  Open {MONTH_NAMES[
                    carryForwardBreakdown[carryForwardBreakdown.length - 1]
                      .monthIndex
                  ]}{' '}
                  Statement →
                </button>
              )}
              <button
                type="button"
                onClick={() => setCarryForwardOpen(false)}
                className="touch-manipulation min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
