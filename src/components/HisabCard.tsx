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
  getMonthCommissionSummary,
  getMonthDailyTaSummary,
  isRegularMoneyEntry,
} from '../utils/hazri';
import { calculateStaffStatutoryPayroll } from '../utils/businessCompliance';
import {
  BusinessDomainConfig,
  getDomainConfigById,
} from '../utils/businessDomain';
import {
  FLOATING_INPUT_CLASS,
  FloatingFieldPill,
  FloatingHeaderRow,
  FloatingPopupOverlay,
  FloatingPrimaryCta,
  FloatingSecondaryPill,
  floatingPillToggleClass,
} from './FloatingGlassPrimitives';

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
  onEditStaffAllowances?: () => void;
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
  onEditStaffAllowances,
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
    salaryRule.basis === 'calendar_days'
      ? salaryRule.sundayPaid !== false
      : Boolean(salaryRule.sundayPaid)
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
    setCustomSundayPaid(
      salaryRule.basis === 'calendar_days'
        ? salaryRule.sundayPaid !== false
        : Boolean(salaryRule.sundayPaid)
    );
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
    !(isCustomDirectRate && !salaryRule.deductAbsentOnly) &&
    !(salaryBasis === 'calendar_days' && salaryRule.deductAbsentOnly === false) &&
    totalDeductDays > 0.001 &&
    payableDays > 0 &&
    accountedDeductDays + otherDeductDays <= baseDaysUpToDate + 0.001;
  const ymKey =
    typeof year === 'number' && typeof monthIndex === 'number'
      ? `${year}-${String(monthIndex + 1).padStart(2, '0')}`
      : upToDate.slice(0, 7);
  const dailyTaSummary = getMonthDailyTaSummary(account, ymKey, upToDate);
  const commissionSummary = getMonthCommissionSummary(account, ymKey, upToDate);
  const statutory = calculateStaffStatutoryPayroll(
    salary,
    grossEarned,
    businessProfile,
    account,
    dailyTaSummary.total,
    dailyTaSummary.daysCount,
    commissionSummary.total,
    commissionSummary.daysCount,
    commissionSummary.totalSales,
    ymKey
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
    totalPayment > 0 ||
    statutory.taAmount > 0 ||
    statutory.commissionAmount > 0 ||
    statutory.totalBonusAmount > 0;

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
              {isCustomDirectRate && !isCollectionMode
                ? 'Daily Wage (₹/दिन)'
                : `${activeDomain.copy.baseAmountLabel} (₹)`}
            </label>
            {canEditRule && !isCollectionMode && (
              <div className="inline-flex shrink-0 items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[10px] font-bold dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    if (!isCustomDirectRate || !onChangeSalaryRule) return;
                    const fallbackMonthlyRule: SalaryRule =
                      effectiveDefaultRule.basis === 'custom_days' &&
                      effectiveDefaultRule.customDailyRate
                        ? buildFixedDaysSalaryRule(26, false)
                        : effectiveDefaultRule;
                    onChangeSalaryRule(fallbackMonthlyRule, {
                      setAsDefault: false,
                    });
                  }}
                  className={`touch-manipulation rounded-md px-1.5 py-0.5 transition-colors ${
                    !isCustomDirectRate
                      ? 'bg-white text-indigo-700 shadow-2xs dark:bg-slate-900 dark:text-indigo-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isCustomDirectRate || !onChangeSalaryRule) return;
                    const suggestedRate = Math.max(
                      1,
                      Math.round(perDayRate) || 400
                    );
                    onChangeSalaryRule(
                      {
                        basis: 'custom_days',
                        customDailyRate: suggestedRate,
                        sundayPaid: false,
                        holidayPaid: false,
                        deductAbsentOnly: false,
                      },
                      { setAsDefault: false }
                    );
                  }}
                  className={`touch-manipulation rounded-md px-1.5 py-0.5 transition-colors ${
                    isCustomDirectRate
                      ? 'bg-amber-500 text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  दिहाड़ी
                </button>
              </div>
            )}
          </div>
          {isCustomDirectRate && !isCollectionMode ? (
            <input
              id="monthly-salary-input"
              type="number"
              min="1"
              inputMode="decimal"
              value={customRateInput}
              readOnly={Boolean(readOnlyFinance)}
              placeholder={
                readOnlyFinance
                  ? `Set by ${activeDomain.ownerLabel}`
                  : 'जैसे 400 ₹/दिन'
              }
              onChange={(e) => {
                if (readOnlyFinance || !onChangeSalaryRule) return;
                const raw = e.target.value;
                setCustomRateInput(raw);
                const parsed = parseFloat(raw);
                if (Number.isFinite(parsed) && parsed > 0) {
                  onChangeSalaryRule(
                    {
                      basis: 'custom_days',
                      customDailyRate: parsed,
                      sundayPaid: Boolean(salaryRule.sundayPaid),
                      holidayPaid: Boolean(salaryRule.holidayPaid),
                      deductAbsentOnly: Boolean(salaryRule.deductAbsentOnly),
                    },
                    { setAsDefault: false }
                  );
                }
              }}
              className={`mt-1 min-h-[40px] w-full rounded-xl border px-2.5 py-1.5 font-mono-num text-sm font-semibold focus:outline-none sm:min-h-[44px] sm:px-3 sm:text-base ${
                readOnlyFinance
                  ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400'
                  : 'border-amber-300 bg-amber-50/60 text-slate-900 focus:border-amber-500 dark:border-amber-800 dark:bg-amber-950/30 dark:text-slate-100'
              }`}
            />
          ) : (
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
          )}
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

      {!isCollectionMode && (
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
          <span className="leading-snug">
            {isCustomDirectRate && salaryRule.customDailyRate ? (
              <>
                <span className="font-semibold text-amber-700 dark:text-amber-300">
                  दिहाड़ी: {formatRs(salaryRule.customDailyRate)}/दिन
                </span>{' '}
                · Half-Day = {formatRs(salaryRule.customDailyRate / 2)} ·{' '}
                {salaryRule.deductAbsentOnly
                  ? 'सिर्फ Absent कटेगा'
                  : 'जितने दिन Present (P) उतने दिन की कमाई'}
                {salaryRule.sundayPaid ? ' · Sunday Paid' : ' · Sunday/छुट्टी काम करने पर ही जुड़ेगी'}
              </>
            ) : salary > 0 && divisorDays > 0 ? (
              <>
                <span className="font-mono-num font-bold text-slate-800 dark:text-slate-100">
                  1 दिन = {formatRs(perDayRate)}
                </span>{' '}
                ({formatRs(salary)} ÷ {divisorDays} दिन ·{' '}
                {salaryBasis === 'working_days'
                  ? 'रविवार छोड़कर काम के दिन'
                  : salaryBasis === 'calendar_days'
                    ? salaryRule.sundayPaid === false
                      ? 'महीने के असली दिन · Sunday Unpaid'
                      : 'महीने के असली दिन · Sunday Paid'
                    : `${salaryRule.sundayPaid ? 'Sunday Paid' : 'Sunday Unpaid'} · ${
                        salaryRule.deductAbsentOnly
                          ? 'सिर्फ Absent/Half-Day कटेगा'
                          : 'जितने दिन Present उतने दिन का पैसा'
                      }`}
                )
              </>
            ) : (
              <>
                महीने की salary डालें या ऊपर{' '}
                <span className="font-semibold text-amber-700 dark:text-amber-300">
                  दिहाड़ी
                </span>{' '}
                चुनकर रोज़ का रेट (₹/दिन) सेट करें
              </>
            )}
          </span>
          {canEditRule && (
            <button
              type="button"
              onClick={() => {
                setCustomEditorOpen(false);
                setRuleModalOpen(true);
              }}
              className="touch-manipulation inline-flex shrink-0 items-center gap-1 font-bold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>{ruleBadgeShort}</span>
            </button>
          )}
        </div>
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
                {isCustomDirectRate
                  ? payableDays > 0
                    ? `Daily Wage (${payableDays} ${payableDays === 1 ? 'day' : 'days'} × ${formatRs(perDayRate)}/दिन)`
                    : 'Daily Wage (0 days worked)'
                  : payableDays > 0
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
          <div className="py-1.5 sm:py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-300">
                {statutory.dailyTaAmount > 0 && statutory.fixedTaAmount > 0
                  ? `TA (Monthly + ${statutory.dailyTaDays} ${statutory.dailyTaDays === 1 ? 'Trip' : 'Trips'})`
                  : statutory.dailyTaAmount > 0
                    ? `Trip TA (${statutory.dailyTaDays} ${statutory.dailyTaDays === 1 ? 'day' : 'days'})`
                    : 'TA (Travel Allowance)'}
              </span>
              <span className="font-mono-num shrink-0 font-semibold text-emerald-600 dark:text-emerald-400">
                + {formatRs(statutory.taAmount)}
              </span>
            </div>
            {dailyTaSummary.entries.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1.5 pl-1">
                {dailyTaSummary.entries.map((item) => (
                  <span
                    key={item.date}
                    className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-mono-num text-[10.5px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                  >
                    <span>{formatDisplayDate(item.date).slice(0, 5)}</span>
                    <span>₹{item.amount}</span>
                    {item.note && (
                      <span className="max-w-[90px] truncate font-sans font-medium opacity-80">
                        · {item.note}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {statutory.daAmount > 0 && (
          <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
            <span className="text-slate-600 dark:text-slate-300">
              DA ({statutory.appliedDaPercent || businessProfile?.defaultDaPercent || 0}% Allowance)
            </span>
            <span className="font-mono-num shrink-0 font-semibold text-emerald-600 dark:text-emerald-400">
              + {formatRs(statutory.daAmount)}
            </span>
          </div>
        )}

        {statutory.commissionAmount > 0 && (
          <div className="py-1.5 sm:py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-300">
                Sales Commission (
                {commissionSummary.monthlyEntry &&
                commissionSummary.entries.length === 0
                  ? 'Monthly'
                  : commissionSummary.monthlyEntry
                    ? `Monthly + ${statutory.commissionDays} ${
                        statutory.commissionDays === 1 ? 'day' : 'days'
                      }`
                    : `${statutory.commissionDays} ${
                        statutory.commissionDays === 1 ? 'day' : 'days'
                      }`}
                {statutory.totalSalesAmount > 0
                  ? ` · Sales ${formatRs(statutory.totalSalesAmount)}`
                  : ''}
                )
              </span>
              <span className="font-mono-num shrink-0 font-semibold text-teal-600 dark:text-teal-400">
                + {formatRs(statutory.commissionAmount)}
              </span>
            </div>
            {(commissionSummary.monthlyEntry ||
              commissionSummary.entries.length > 0) && (
              <div className="mt-1 flex flex-wrap gap-1.5 pl-1">
                {commissionSummary.monthlyEntry && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 font-mono-num text-[10.5px] font-semibold text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                    <span className="font-sans">Monthly</span>
                    <span>₹{commissionSummary.monthlyEntry.commission}</span>
                    {commissionSummary.monthlyEntry.sales > 0 && (
                      <span className="opacity-75">
                        (Sale ₹
                        {commissionSummary.monthlyEntry.sales.toLocaleString(
                          'en-IN'
                        )}
                        {commissionSummary.monthlyEntry.rate
                          ? ` @ ${commissionSummary.monthlyEntry.rate}%`
                          : ''}
                        )
                      </span>
                    )}
                    {commissionSummary.monthlyEntry.note && (
                      <span className="max-w-[110px] truncate font-sans font-medium opacity-80">
                        · {commissionSummary.monthlyEntry.note}
                      </span>
                    )}
                  </span>
                )}
                {commissionSummary.entries.map((item) => (
                  <span
                    key={item.date}
                    className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 font-mono-num text-[10.5px] font-semibold text-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                  >
                    <span>{formatDisplayDate(item.date).slice(0, 5)}</span>
                    <span>₹{item.amount}</span>
                    {item.sales > 0 && (
                      <span className="opacity-75">
                        (Sale ₹{item.sales.toLocaleString('en-IN')})
                      </span>
                    )}
                    {item.note && (
                      <span className="max-w-[90px] truncate font-sans font-medium opacity-80">
                        · {item.note}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {statutory.salesTarget > 0 && (
          <div className="py-1.5 sm:py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-300">
                Sales Target ({formatRs(statutory.totalSalesAmount)} /{' '}
                {formatRs(statutory.salesTarget)} · {statutory.targetProgressPct}%)
              </span>
              {statutory.targetAchieved && statutory.targetBonusAmount > 0 ? (
                <span className="font-mono-num shrink-0 font-semibold text-emerald-600 dark:text-emerald-400">
                  + {formatRs(statutory.targetBonusAmount)}
                </span>
              ) : (
                <span className="font-mono-num shrink-0 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  {statutory.targetAchieved
                    ? 'Achieved ✓'
                    : `${formatRs(Math.max(0, statutory.salesTarget - statutory.totalSalesAmount))} left`}
                </span>
              )}
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  statutory.targetAchieved ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
                style={{
                  width: `${Math.min(100, Math.max(0, statutory.targetProgressPct))}%`,
                }}
              />
            </div>
          </div>
        )}

        {statutory.festivalBonusAmount > 0 && (
          <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
            <span className="text-slate-600 dark:text-slate-300">
              {statutory.festivalBonusLabel}
            </span>
            <span className="font-mono-num shrink-0 font-semibold text-amber-600 dark:text-amber-400">
              + {formatRs(statutory.festivalBonusAmount)}
            </span>
          </div>
        )}

        {!readOnlyFinance && !isCollectionMode && onEditStaffAllowances && (
          <div className="flex items-center justify-between gap-2 py-1.5 sm:py-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {(() => {
                const parts: string[] = [];
                if (account.taEnabled && account.taMode === 'per_day') {
                  parts.push(
                    `TA: Per-Day${
                      (account.taAmount || 0) > 0
                        ? ` (₹${account.taAmount}/trip)`
                        : ''
                    }`
                  );
                } else if (account.taEnabled && (account.taAmount || 0) > 0) {
                  parts.push(`TA: ₹${account.taAmount}/mo`);
                }
                if (account.daEnabled && (account.daPercent || 0) > 0) {
                  parts.push(`DA: ${account.daPercent}%`);
                }
                if (account.commissionEnabled) {
                  parts.push(
                    (account.commissionRate || 0) > 0
                      ? `Comm: ${account.commissionRate}%`
                      : 'Comm: ON'
                  );
                }
                return parts.length > 0
                  ? parts.join(' · ')
                  : 'Staff TA / DA / Commission';
              })()}
            </span>
            <button
              type="button"
              onClick={onEditStaffAllowances}
              className="touch-manipulation shrink-0 text-xs font-bold text-[#ff2b7a] hover:underline"
            >
              {account.taEnabled || account.daEnabled || account.commissionEnabled
                ? 'Edit TA / DA / Comm'
                : '+ Add TA / Comm'}
            </button>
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

      {/* Salary Calculation Rule Picker Floating Frosted-Glass Popup */}
      {ruleModalOpen && canEditRule && (
        <FloatingPopupOverlay
          onClose={closeModal}
          ariaLabel="Choose salary calculation rule"
          maxWidthClass="max-w-[400px]"
        >
          {!customEditorOpen ? (
            <>
              <FloatingHeaderRow
                onBack={closeModal}
                title="Salary Calculation Rule"
                subtitle="चुनें कि 1 दिन की salary कैसे calculate होगी"
              />

              <div className="flex max-h-[68vh] w-full flex-col gap-2 overflow-y-auto px-0.5 py-0.5">
                {/* Save as Default Floating Pill Toggle */}
                <label className="flex w-full cursor-pointer items-center gap-2.5 rounded-full border border-white/90 bg-white/94 px-4 py-2.5 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                  <input
                    type="checkbox"
                    checked={saveAsDefault}
                    onChange={(e) => setSaveAsDefault(e.target.checked)}
                    className="h-4 w-4 shrink-0 rounded accent-[#ff2b7a]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-bold text-slate-900">
                      Set as Default Rule (सबके लिए Default)
                    </div>
                    <p className="truncate text-[10.5px] font-medium text-slate-500">
                      Current:{' '}
                      <span className="font-semibold text-[#ff2b7a]">
                        {formatSalaryRuleLabel(
                          effectiveDefaultRule,
                          totalWorkingDays,
                          daysInMonth
                        )}
                      </span>
                    </p>
                  </div>
                </label>

                {/* Sunday Paid vs Sunday Unpaid Toggle */}
                <div className="rounded-[22px] border border-white/90 bg-white/94 p-3 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                  <div className="text-[11px] font-bold text-slate-800">
                    रविवार (Sunday) का नियम:
                  </div>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCustomSundayPaid(false)}
                      className={`touch-manipulation flex items-center justify-center gap-1 rounded-full border py-1.5 text-[11px] font-bold transition-all ${
                        !customSundayPaid
                          ? 'border-transparent bg-[#ff2b7a] text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {!customSundayPaid && <Check className="h-3.5 w-3.5" />}
                      <span>Sunday Unpaid</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomSundayPaid(true)}
                      className={`touch-manipulation flex items-center justify-center gap-1 rounded-full border py-1.5 text-[11px] font-bold transition-all ${
                        customSundayPaid
                          ? 'border-transparent bg-emerald-600 text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {customSundayPaid && <Check className="h-3.5 w-3.5" />}
                      <span>Sunday Paid</span>
                    </button>
                  </div>
                  <p className="mt-1 text-[10px] leading-snug text-slate-500">
                    {customSundayPaid
                      ? 'रविवार की छुट्टी पर भी पैसा मिलेगा'
                      : 'रविवार छुट्टी का पैसा नहीं मिलेगा (काम करने पर ही जुड़ेगा)'}
                  </p>
                </div>

                {/* Option 1: Fixed 26 Days */}
                <button
                  type="button"
                  onClick={() =>
                    applyRule(buildFixedDaysSalaryRule(26, customSundayPaid))
                  }
                  className={`touch-manipulation flex w-full items-center justify-between gap-2.5 rounded-[24px] border px-4 py-3 text-left shadow-[0_12px_28px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-all active:scale-[0.98] ${
                    salaryBasis === 'custom_days' &&
                    salaryRule.customDays === 26 &&
                    !salaryRule.customDailyRate
                      ? 'border-transparent bg-[#ff2b7a] text-white shadow-[0_14px_30px_-10px_rgba(255,43,122,0.52)]'
                      : 'border-white/90 bg-white/94 text-slate-900 hover:bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[13px] font-bold">
                      <span>Fixed 26 Days (Salary ÷ 26)</span>
                      {areSalaryRulesEqual(
                        effectiveDefaultRule,
                        buildFixedDaysSalaryRule(26, customSundayPaid)
                      ) && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            salaryBasis === 'custom_days' &&
                            salaryRule.customDays === 26 &&
                            !salaryRule.customDailyRate
                              ? 'bg-white/20 text-white'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          Default
                        </span>
                      )}
                      {salaryBasis === 'custom_days' &&
                        salaryRule.customDays === 26 &&
                        !salaryRule.customDailyRate && (
                          <Check className="h-4 w-4 shrink-0" />
                        )}
                    </div>
                    <p
                      className={`mt-0.5 text-[11px] ${
                        salaryBasis === 'custom_days' &&
                        salaryRule.customDays === 26 &&
                        !salaryRule.customDailyRate
                          ? 'text-white/85'
                          : 'text-slate-500'
                      }`}
                    >
                      हर महीने 26 दिन · {customSundayPaid ? 'Sunday Paid' : 'Sunday Unpaid'} · सिर्फ Absent/Half-Day कटेगा
                    </p>
                  </div>
                  <span
                    className={`font-mono-num shrink-0 text-xs font-bold ${
                      salaryBasis === 'custom_days' &&
                      salaryRule.customDays === 26 &&
                      !salaryRule.customDailyRate
                        ? 'text-white'
                        : 'text-[#ff2b7a]'
                    }`}
                  >
                    {formatRs((salary > 0 ? salary : 10000) / 26)}/d
                  </span>
                </button>

                {/* Option 2: Calendar Month Days */}
                <button
                  type="button"
                  onClick={() =>
                    applyRule({
                      basis: 'calendar_days',
                      sundayPaid: customSundayPaid,
                    })
                  }
                  className={`touch-manipulation flex w-full items-center justify-between gap-2.5 rounded-[24px] border px-4 py-3 text-left shadow-[0_12px_28px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-all active:scale-[0.98] ${
                    salaryBasis === 'calendar_days'
                      ? 'border-transparent bg-[#ff2b7a] text-white shadow-[0_14px_30px_-10px_rgba(255,43,122,0.52)]'
                      : 'border-white/90 bg-white/94 text-slate-900 hover:bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[13px] font-bold">
                      <span>Calendar Month Days (28–31)</span>
                      {areSalaryRulesEqual(effectiveDefaultRule, {
                        basis: 'calendar_days',
                        sundayPaid: customSundayPaid,
                      }) && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            salaryBasis === 'calendar_days'
                              ? 'bg-white/20 text-white'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          Default
                        </span>
                      )}
                      {salaryBasis === 'calendar_days' && (
                        <Check className="h-4 w-4 shrink-0" />
                      )}
                    </div>
                    <p
                      className={`mt-0.5 text-[11px] ${
                        salaryBasis === 'calendar_days'
                          ? 'text-white/85'
                          : 'text-slate-500'
                      }`}
                    >
                      महीने के असली ÷ {daysInMonth} दिन · {customSundayPaid ? 'Sunday Paid' : 'Sunday Unpaid (काम करने पर ही पैसा)'}
                    </p>
                  </div>
                  <span
                    className={`font-mono-num shrink-0 text-xs font-bold ${
                      salaryBasis === 'calendar_days'
                        ? 'text-white'
                        : 'text-[#ff2b7a]'
                    }`}
                  >
                    {formatRs((salary > 0 ? salary : 10000) / daysInMonth)}/d
                  </span>
                </button>

                {/* Option 3: Working Days */}
                <button
                  type="button"
                  onClick={() => applyRule({ basis: 'working_days' })}
                  className={`touch-manipulation flex w-full items-center justify-between gap-2.5 rounded-[24px] border px-4 py-3 text-left shadow-[0_12px_28px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-all active:scale-[0.98] ${
                    salaryBasis === 'working_days'
                      ? 'border-transparent bg-[#ff2b7a] text-white shadow-[0_14px_30px_-10px_rgba(255,43,122,0.52)]'
                      : 'border-white/90 bg-white/94 text-slate-900 hover:bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[13px] font-bold">
                      <span>Working Days (रविवार छोड़कर)</span>
                      {areSalaryRulesEqual(effectiveDefaultRule, {
                        basis: 'working_days',
                      }) && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            salaryBasis === 'working_days'
                              ? 'bg-white/20 text-white'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          Default
                        </span>
                      )}
                      {salaryBasis === 'working_days' && (
                        <Check className="h-4 w-4 shrink-0" />
                      )}
                    </div>
                    <p
                      className={`mt-0.5 text-[11px] ${
                        salaryBasis === 'working_days'
                          ? 'text-white/85'
                          : 'text-slate-500'
                      }`}
                    >
                      ÷ {totalWorkingDays} काम के दिन · जितने दिन Present + छुट्टी, उतने दिन की salary
                    </p>
                  </div>
                  {totalWorkingDays > 0 && (
                    <span
                      className={`font-mono-num shrink-0 text-xs font-bold ${
                        salaryBasis === 'working_days'
                          ? 'text-white'
                          : 'text-[#ff2b7a]'
                      }`}
                    >
                      {formatRs((salary > 0 ? salary : 10000) / totalWorkingDays)}/d
                    </span>
                  )}
                </button>

                {/* Option 4: Quick Fixed Days Selector */}
                <div className="rounded-[24px] border border-white/90 bg-white/94 p-3.5 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-slate-900">
                      Custom Fixed Days (अपनी मर्ज़ी के दिन)
                    </span>
                    {effectiveDefaultRule.basis === 'custom_days' &&
                      effectiveDefaultRule.customDays &&
                      !effectiveDefaultRule.customDailyRate && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Default: {effectiveDefaultRule.customDays}d
                        </span>
                      )}
                  </div>
                  <p className="mt-0.5 text-[10.5px] text-slate-500">
                    कोई भी फिक्स दिन (जैसे 25, 27, 28, 30) चुनें — हर महीने उसी से salary भाग होगी
                  </p>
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
                          onClick={() =>
                            applyRule(buildFixedDaysSalaryRule(d, customSundayPaid))
                          }
                          className={`touch-manipulation flex min-h-[40px] flex-col items-center justify-center rounded-full border px-1 py-1 text-xs font-bold transition-all active:scale-95 ${
                            isSelected
                              ? 'border-transparent bg-[#ff2b7a] text-white shadow-[0_8px_18px_-6px_rgba(255,43,122,0.55)]'
                              : isThisDefault
                                ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-white'
                          }`}
                        >
                          <span className="font-mono-num">{d}</span>
                          <span
                            className={`text-[9px] font-semibold ${
                              isSelected
                                ? 'text-white/85'
                                : isThisDefault
                                  ? 'text-emerald-700'
                                  : 'text-slate-400'
                            }`}
                          >
                            {isThisDefault ? 'Def' : 'days'}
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
                      placeholder="Custom days (1–31)"
                      className="min-h-[38px] min-w-0 flex-1 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1 font-mono-num text-xs font-bold text-slate-900 focus:border-[#ff2b7a] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!parsedQuickFixedDays}
                      onClick={() => {
                        if (!parsedQuickFixedDays) return;
                        applyRule(
                          buildFixedDaysSalaryRule(
                            parsedQuickFixedDays,
                            customSundayPaid
                          )
                        );
                      }}
                      className="touch-manipulation min-h-[38px] shrink-0 rounded-full bg-[#ff2b7a] px-4 text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(255,43,122,0.55)] disabled:opacity-45"
                    >
                      Apply
                    </button>
                  </div>
                  {parsedQuickFixedDays && (
                    <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                      उदाहरण ({formatRs(salary > 0 ? salary : 10000)} ÷ {parsedQuickFixedDays} दिन):{' '}
                      <span className="font-mono-num font-bold text-[#ff2b7a]">
                        {formatRs((salary > 0 ? salary : 10000) / parsedQuickFixedDays)}/दिन
                      </span>
                    </p>
                  )}
                </div>

                {/* Option 5: Advanced Custom */}
                <button
                  type="button"
                  onClick={() => setCustomEditorOpen(true)}
                  className="touch-manipulation flex w-full items-center justify-between gap-3 rounded-[24px] border border-white/90 bg-white/94 px-4 py-3 text-left shadow-[0_12px_28px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-all active:scale-[0.98]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[13px] font-bold text-slate-900">
                      <span>Advanced Custom Rule (अपने हिसाब से)</span>
                      {effectiveDefaultRule.basis === 'custom_days' &&
                        (Boolean(effectiveDefaultRule.customDailyRate) ||
                          !areSalaryRulesEqual(
                            effectiveDefaultRule,
                            buildFixedDaysSalaryRule(
                              effectiveDefaultRule.customDays || 30
                            )
                          )) && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            Default
                          </span>
                        )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      सीधे रोज़ की दिहाड़ी (₹/दिन), Sunday Paid, Holiday और Absent कटौती खुद सेट करें
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#ff2b7a]" />
                </button>
              </div>

              <FloatingSecondaryPill onClick={closeModal}>Close</FloatingSecondaryPill>
            </>
          ) : (
            <>
              <FloatingHeaderRow
                onBack={() => setCustomEditorOpen(false)}
                title="Custom Salary Rule"
                subtitle="अपना रेट, दिन, Sunday और कटौती खुद तय करें"
              />

              {/* Rate Mode Segmented Pill */}
              <div className="grid w-full grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCustomRateMode('rate')}
                  className={floatingPillToggleClass(customRateMode === 'rate')}
                >
                  रोज़ का रेट (₹/दिन)
                </button>
                <button
                  type="button"
                  onClick={() => setCustomRateMode('days')}
                  className={floatingPillToggleClass(customRateMode === 'days')}
                >
                  महीने के दिन (1–31)
                </button>
              </div>

              {customRateMode === 'rate' ? (
                <FloatingFieldPill label="Direct Daily Rate (1 दिन की दिहाड़ी ₹)">
                  <input
                    type="number"
                    min="1"
                    inputMode="decimal"
                    value={customRateInput}
                    onChange={(e) => setCustomRateInput(e.target.value)}
                    placeholder="जैसे 350, 400 या 500 ₹"
                    className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                  />
                </FloatingFieldPill>
              ) : (
                <FloatingFieldPill label="Total Monthly Days (कितने दिन से भाग हो: 1–31)">
                  <input
                    type="number"
                    min="1"
                    max="31"
                    inputMode="numeric"
                    value={customDaysInput}
                    onChange={(e) => setCustomDaysInput(e.target.value)}
                    placeholder="जैसे 25, 26, 28 या 30"
                    className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                  />
                </FloatingFieldPill>
              )}

              {/* Custom Toggles in Floating Pills */}
              <div className="flex w-full flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setCustomSundayPaid((v) => !v)}
                  className={floatingPillToggleClass(customSundayPaid)}
                >
                  {customSundayPaid && <Check className="h-3.5 w-3.5" />}
                  <span>Sunday Paid: {customSundayPaid ? 'हाँ' : 'नहीं'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCustomHolidayPaid((v) => !v)}
                  className={floatingPillToggleClass(customHolidayPaid)}
                >
                  {customHolidayPaid && <Check className="h-3.5 w-3.5" />}
                  <span>Holiday Paid: {customHolidayPaid ? 'हाँ' : 'नहीं'}</span>
                </button>
              </div>

              <div className="grid w-full grid-cols-2 rounded-full border border-white/85 bg-white/88 p-1 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                <button
                  type="button"
                  onClick={() => setCustomDeductMode(false)}
                  className={`min-h-[36px] rounded-full px-3 text-xs font-bold transition-all ${
                    !customDeductMode
                      ? 'bg-[#ff2b7a] text-white shadow-[0_8px_18px_-6px_rgba(255,43,122,0.55)]'
                      : 'text-slate-700'
                  }`}
                >
                  सिर्फ Present गिनो
                </button>
                <button
                  type="button"
                  onClick={() => setCustomDeductMode(true)}
                  className={`min-h-[36px] rounded-full px-3 text-xs font-bold transition-all ${
                    customDeductMode
                      ? 'bg-[#ff2b7a] text-white shadow-[0_8px_18px_-6px_rgba(255,43,122,0.55)]'
                      : 'text-slate-700'
                  }`}
                >
                  सिर्फ Absent काटो
                </button>
              </div>

              {/* Live Formula Explanation & Example Box */}
              <div className="w-full rounded-[20px] border border-amber-200/90 bg-amber-50/95 px-3.5 py-2.5 text-left text-[11px] leading-relaxed text-amber-950 shadow-xs">
                <div className="font-bold">लाइव हिसाब समझें:</div>
                {customRateMode === 'rate' ? (
                  Number(customRateInput) > 0 ? (
                    <div className="mt-0.5">
                      <span className="font-mono-num font-bold">
                        {formatRs(Number(customRateInput))}/दिन × 20 दिन ={' '}
                        {formatRs(Number(customRateInput) * 20)}
                      </span>{' '}
                      · Sunday {customSundayPaid ? 'जुड़ेगा' : 'नहीं जुड़ेगा'} ·{' '}
                      {customDeductMode
                        ? 'सिर्फ Absent/Half-Day कटेगा'
                        : 'जितने दिन Present उतने दिन का पैसा'}
                    </div>
                  ) : (
                    <div className="mt-0.5 text-amber-800">
                      ऊपर 1 दिन का ₹ रेट डालें (जैसे 400)।
                    </div>
                  )
                ) : Number(customDaysInput) >= 1 && Number(customDaysInput) <= 31 ? (
                  <div className="mt-0.5">
                    <span className="font-mono-num font-bold">
                      {formatRs(salary > 0 ? salary : 10000)} ÷{' '}
                      {Math.round(Number(customDaysInput))} दिन ={' '}
                      {formatRs(
                        (salary > 0 ? salary : 10000) /
                          Math.round(Number(customDaysInput))
                      )}
                      /दिन
                    </span>{' '}
                    · Sunday {customSundayPaid ? 'Paid' : 'Unpaid'} · Holiday{' '}
                    {customHolidayPaid ? 'Paid' : 'Unpaid'} ·{' '}
                    {customDeductMode
                      ? 'पूरी salary से सिर्फ Absent/Half-Day कटेगा'
                      : 'जितने दिन Present (P) उतने दिन की salary'}
                  </div>
                ) : (
                  <div className="mt-0.5 text-amber-800">
                    ऊपर 1 से 31 के बीच दिन डालें (जैसे 26 या 30)।
                  </div>
                )}
              </div>

              <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-white/90 bg-white/92 px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur-2xl">
                <input
                  type="checkbox"
                  checked={saveAsDefault}
                  onChange={(e) => setSaveAsDefault(e.target.checked)}
                  className="h-4 w-4 shrink-0 rounded accent-[#ff2b7a]"
                />
                <span>इसे पूरे Shop का Default Rule बनाएं</span>
              </label>

              <FloatingPrimaryCta
                disabled={!canSaveCustom}
                onClick={handleSaveCustomRule}
                label={saveAsDefault ? 'Save & Set as Default' : 'Save Rule'}
              />

              <FloatingSecondaryPill onClick={() => setCustomEditorOpen(false)}>
                Back to Rules
              </FloatingSecondaryPill>
            </>
          )}
        </FloatingPopupOverlay>
      )}

      {/* Carry Forward Detailed Breakdown Floating Frosted-Glass Popup */}
      {carryForwardOpen && hasCarryForward && (
        <FloatingPopupOverlay
          onClose={() => setCarryForwardOpen(false)}
          ariaLabel="Opening Balance Breakdown"
          maxWidthClass="max-w-[400px]"
        >
          <FloatingHeaderRow
            onBack={() => setCarryForwardOpen(false)}
            title={
              openingBalance > 0
                ? 'Opening Balance Breakdown'
                : 'Previous Advance Balance'
            }
            subtitle={
              typeof monthIndex === 'number' && typeof year === 'number'
                ? `${carryForwardBreakdown.length} prior ${carryForwardBreakdown.length === 1 ? 'month' : 'months'} before ${MONTH_NAMES[monthIndex]} ${year}`
                : `Summary of ${carryForwardBreakdown.length} previous months`
            }
          />

          {/* Total Summary Floating Pill */}
          <div
            className={`flex w-full items-center justify-between gap-2 rounded-[26px] border px-4 py-3 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl ${
              openingBalance > 0
                ? 'border-emerald-200 bg-white/96'
                : 'border-rose-200 bg-white/96'
            }`}
          >
            <div>
              <div className="text-[11px] font-bold text-slate-600">
                {openingBalance > 0
                  ? 'Total Carry Forward Due'
                  : 'Total Previous Advance'}
              </div>
              <div className="text-[10.5px] font-medium text-slate-500">
                Tap any month below to open statement
              </div>
            </div>
            <div
              className={`font-mono-num shrink-0 text-lg font-extrabold ${
                openingBalance > 0 ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              {openingBalance > 0
                ? `+ ${formatRs(openingBalance)}`
                : `− ${formatRs(Math.abs(openingBalance))}`}
            </div>
          </div>

          {/* Month-by-Month Breakdown Floating Cards */}
          <div className="flex max-h-[54vh] w-full flex-col gap-2 overflow-y-auto px-0.5 py-0.5">
            {carryForwardBreakdown.length === 0 ? (
              <div className="rounded-[24px] border border-white/90 bg-white/92 py-6 text-center text-xs font-medium text-slate-500 backdrop-blur-2xl">
                No previous month history available.
              </div>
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
                    className={`rounded-[24px] border border-white/90 bg-white/94 p-3.5 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-all ${
                      onJumpToMonthYear
                        ? 'cursor-pointer hover:bg-white active:scale-[0.99]'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-bold text-slate-900">
                          {MONTH_NAMES[item.monthIndex]} {item.year}
                        </div>
                        <div className="mt-0.5 text-[11px] font-medium text-slate-500">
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
                          className="touch-manipulation inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-[#ff2b7a]"
                        >
                          <span>Open</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-dashed border-slate-200 pt-2 text-xs">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-slate-500">Earned</span>
                        <span className="font-mono-num font-semibold text-slate-800">
                          {formatRs(item.grossEarned)}
                        </span>
                      </div>
                      {item.totalAdvance > 0 && (
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-slate-500">Advance</span>
                          <span className="font-mono-num font-semibold text-rose-600">
                            − {formatRs(item.totalAdvance)}
                          </span>
                        </div>
                      )}
                      {item.totalPayment > 0 && (
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-slate-500">Payment</span>
                          <span className="font-mono-num font-semibold text-emerald-600">
                            − {formatRs(item.totalPayment)}
                          </span>
                        </div>
                      )}
                      {item.totalLoanEmi > 0 && (
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-amber-700">Big Advance EMI</span>
                          <span className="font-mono-num font-semibold text-amber-700">
                            − {formatRs(item.totalLoanEmi)}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-slate-500">Month Net</span>
                        <span
                          className={`font-mono-num font-bold ${
                            monthNetPositive ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {monthNetPositive
                            ? `+ ${formatRs(item.monthNet)}`
                            : `− ${formatRs(Math.abs(item.monthNet))}`}
                        </span>
                      </div>
                    </div>

                    {priorAdvWithReason.length > 0 && (
                      <div className="mt-2 space-y-0.5 rounded-2xl bg-rose-50/70 px-3 py-1.5 text-[11px]">
                        <div className="font-semibold text-rose-700">
                          Advance Notes:
                        </div>
                        {priorAdvWithReason.map((adv) => (
                          <div
                            key={adv.id}
                            className="flex items-baseline justify-between gap-2 text-slate-600"
                          >
                            <span className="min-w-0 break-words">
                              {adv.reason} ({formatDisplayDate(adv.date)})
                            </span>
                            <span className="font-mono-num shrink-0 font-semibold text-rose-600">
                              {formatRs(adv.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-200/80 pt-1.5 text-[11px]">
                      <span className="font-medium text-slate-600">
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
                          runningPositive ? 'text-[#ff2b7a]' : 'text-rose-600'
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

          {onJumpToMonthYear && carryForwardBreakdown.length > 0 && (
            <FloatingPrimaryCta
              showCheck={false}
              onClick={() => {
                const latest =
                  carryForwardBreakdown[carryForwardBreakdown.length - 1];
                setCarryForwardOpen(false);
                onJumpToMonthYear(latest.year, latest.monthIndex);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              label={`Open ${MONTH_NAMES[carryForwardBreakdown[carryForwardBreakdown.length - 1].monthIndex]} Statement →`}
            />
          )}

          <FloatingSecondaryPill onClick={() => setCarryForwardOpen(false)}>
            Close
          </FloatingSecondaryPill>
        </FloatingPopupOverlay>
      )}
    </section>
  );
};
