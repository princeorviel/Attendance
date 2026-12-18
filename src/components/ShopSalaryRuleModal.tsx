import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  SlidersHorizontal,
} from 'lucide-react';
import { SalaryRule } from '../types';
import {
  MONTH_NAMES,
  buildFixedDaysSalaryRule,
  formatRs,
  formatSalaryRuleLabel,
} from '../utils/hazri';

interface ShopSalaryRuleModalProps {
  open: boolean;
  shopName?: string;
  year: number;
  monthIndex: number;
  daysInMonth: number;
  totalWorkingDays: number;
  sampleSalary: number;
  activeRule: SalaryRule;
  confirmLabel?: string;
  zIndexClass?: string;
  onClose: () => void;
  onApplyRule: (rule: SalaryRule, label: string) => void;
  onToast?: (msg: string) => void;
}

type RuleOptionKey =
  | 'fixed_26'
  | 'fixed_30'
  | 'calendar_days'
  | 'working_days'
  | 'custom_days'
  | 'daily_wage';

function detectOptionKey(rule: SalaryRule): RuleOptionKey {
  if (rule.basis === 'working_days') return 'working_days';
  if (rule.basis === 'calendar_days') return 'calendar_days';
  if (rule.customDailyRate && rule.customDailyRate > 0) return 'daily_wage';
  if (
    rule.customDays === 26 &&
    Boolean(rule.deductAbsentOnly) &&
    rule.holidayPaid !== false
  ) {
    return 'fixed_26';
  }
  if (
    rule.customDays === 30 &&
    Boolean(rule.deductAbsentOnly) &&
    rule.holidayPaid !== false
  ) {
    return 'fixed_30';
  }
  return 'custom_days';
}

export const ShopSalaryRuleModal: React.FC<ShopSalaryRuleModalProps> = ({
  open,
  shopName,
  year,
  monthIndex,
  daysInMonth,
  totalWorkingDays,
  sampleSalary,
  activeRule,
  confirmLabel = 'Save & Apply to All Staff',
  zIndexClass = 'z-[120]',
  onClose,
  onApplyRule,
  onToast,
}) => {
  const [selectedOption, setSelectedOption] = useState<RuleOptionKey>('fixed_26');
  const [sundayPaid, setSundayPaid] = useState(false);
  const [holidayPaid, setHolidayPaid] = useState(true);
  const [deductAbsentOnly, setDeductAbsentOnly] = useState(true);
  const [customDaysInput, setCustomDaysInput] = useState('28');
  const [dailyRateInput, setDailyRateInput] = useState('');
  const [customOpen, setCustomOpen] = useState(false);
  const [dailyOpen, setDailyOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const key = detectOptionKey(activeRule);
    setSelectedOption(key);
    setSundayPaid(
      activeRule.basis === 'calendar_days'
        ? activeRule.sundayPaid !== false
        : activeRule.basis === 'custom_days'
          ? Boolean(activeRule.sundayPaid)
          : false
    );
    setHolidayPaid(
      activeRule.basis === 'custom_days'
        ? activeRule.holidayPaid !== false
        : true
    );
    setDeductAbsentOnly(
      activeRule.basis === 'custom_days'
        ? Boolean(activeRule.deductAbsentOnly)
        : activeRule.basis === 'calendar_days'
    );
    setCustomDaysInput(
      activeRule.customDays ? String(activeRule.customDays) : '28'
    );
    setDailyRateInput(
      activeRule.customDailyRate ? String(activeRule.customDailyRate) : ''
    );
    setCustomOpen(key === 'custom_days');
    setDailyOpen(key === 'daily_wage');
  }, [open, activeRule]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const parsedCustomDays = Math.round(Number(customDaysInput));
  const validCustomDays =
    Number.isFinite(parsedCustomDays) &&
    parsedCustomDays >= 1 &&
    parsedCustomDays <= 31
      ? parsedCustomDays
      : 0;

  const parsedDailyRate = Math.round(Number(dailyRateInput));
  const validDailyRate =
    Number.isFinite(parsedDailyRate) && parsedDailyRate > 0
      ? parsedDailyRate
      : 0;

  const draftRule: SalaryRule | null = useMemo(() => {
    switch (selectedOption) {
      case 'fixed_26':
        return buildFixedDaysSalaryRule(26, sundayPaid);
      case 'fixed_30':
        return buildFixedDaysSalaryRule(30, sundayPaid);
      case 'calendar_days':
        return { basis: 'calendar_days', sundayPaid };
      case 'working_days':
        return { basis: 'working_days' };
      case 'custom_days':
        if (!validCustomDays) return null;
        return {
          basis: 'custom_days',
          customDays: validCustomDays,
          sundayPaid,
          holidayPaid,
          deductAbsentOnly,
        };
      case 'daily_wage':
        if (!validDailyRate) return null;
        return {
          basis: 'custom_days',
          customDailyRate: validDailyRate,
          sundayPaid: false,
          holidayPaid: false,
          deductAbsentOnly: false,
        };
    }
  }, [
    selectedOption,
    sundayPaid,
    holidayPaid,
    deductAbsentOnly,
    validCustomDays,
    validDailyRate,
  ]);

  const draftSummary = useMemo(() => {
    if (!draftRule) return null;
    const label = formatSalaryRuleLabel(draftRule, totalWorkingDays, daysInMonth);
    if (selectedOption === 'daily_wage' && validDailyRate > 0) {
      return {
        label,
        perDay: `${formatRs(validDailyRate)}/दिन`,
        formula: `20 दिन Present = ${formatRs(validDailyRate * 20)} · Half-Day = ${formatRs(validDailyRate / 2)}`,
      };
    }
    const divisor =
      selectedOption === 'fixed_26'
        ? 26
        : selectedOption === 'fixed_30'
          ? 30
          : selectedOption === 'calendar_days'
            ? daysInMonth
            : selectedOption === 'working_days'
              ? totalWorkingDays
              : validCustomDays;
    const perDayVal = divisor > 0 ? sampleSalary / divisor : 0;
    return {
      label,
      perDay: `${formatRs(perDayVal)}/दिन`,
      formula: `${formatRs(sampleSalary)} ÷ ${divisor} दिन = ${formatRs(perDayVal)}/दिन`,
    };
  }, [
    draftRule,
    selectedOption,
    validDailyRate,
    validCustomDays,
    daysInMonth,
    totalWorkingDays,
    sampleSalary,
  ]);

  if (!open || typeof document === 'undefined') return null;

  const monthShort = MONTH_NAMES[monthIndex].slice(0, 3);

  const handleConfirm = () => {
    if (!draftRule) {
      if (selectedOption === 'custom_days') {
        onToast?.('1 से 31 के बीच दिन डालें');
      } else if (selectedOption === 'daily_wage') {
        onToast?.('1 दिन की सही दिहाड़ी (₹) डालें');
      }
      return;
    }
    const label = formatSalaryRuleLabel(draftRule, totalWorkingDays, daysInMonth);
    onApplyRule(draftRule, label);
    onClose();
  };

  const monthlyOptions: Array<{
    key: RuleOptionKey;
    title: string;
    meta?: string;
    desc: string;
    formula: string;
    rateText: string;
  }> = [
    {
      key: 'calendar_days',
      title: `Month Days (${daysInMonth} दिन)`,
      meta: '28 / 30 / 31 असली दिन',
      desc: sundayPaid
        ? 'महीने के असली दिनों से भाग · Sunday Paid · सिर्फ Absent कटेगा'
        : 'महीने के असली दिनों से भाग · Sunday Unpaid (काम करने पर ही पैसा)',
      formula: `${monthShort}: ${formatRs(sampleSalary)} ÷ ${daysInMonth} = ${formatRs(sampleSalary / daysInMonth)}/दिन`,
      rateText: `${formatRs(sampleSalary / daysInMonth)}/दिन`,
    },
    {
      key: 'working_days',
      title: `Working Days (${totalWorkingDays} दिन)`,
      meta: 'रविवार छोड़कर',
      desc: 'सिर्फ काम के दिन — जितने दिन Present (P) व छुट्टी होगी, उतने दिन की salary',
      formula: `${monthShort}: ${formatRs(sampleSalary)} ÷ ${totalWorkingDays} = ${formatRs(totalWorkingDays > 0 ? sampleSalary / totalWorkingDays : 0)}/दिन`,
      rateText: `${formatRs(totalWorkingDays > 0 ? sampleSalary / totalWorkingDays : 0)}/दिन`,
    },
    {
      key: 'fixed_30',
      title: '30 Days Fixed',
      meta: 'हर महीने 30',
      desc: sundayPaid
        ? 'Feb हो या 31 का महीना, हमेशा ÷ 30 · Sunday Paid रहेगा'
        : 'Feb हो या 31 का महीना, हमेशा ÷ 30 · Sunday Unpaid (काम करने पर ही पैसा)',
      formula: `${formatRs(sampleSalary)} ÷ 30 = ${formatRs(sampleSalary / 30)}/दिन`,
      rateText: `${formatRs(sampleSalary / 30)}/दिन`,
    },
    {
      key: 'fixed_26',
      title: '26 Days Fixed',
      meta: 'दुकान के लिए आम',
      desc: sundayPaid
        ? 'हर महीने 26 दिन का हिसाब · Sunday Paid · सिर्फ Absent/Half-Day कटेगा'
        : 'रविवार छोड़कर 26 दिन का हिसाब · Sunday Unpaid · सिर्फ Absent/Half-Day कटेगा',
      formula: `${formatRs(sampleSalary)} ÷ 26 = ${formatRs(sampleSalary / 26)}/दिन`,
      rateText: `${formatRs(sampleSalary / 26)}/दिन`,
    },
  ];

  const isMonthlySelected = selectedOption !== 'daily_wage';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Salary Calculation Rule"
      className={`fixed inset-0 ${zIndexClass} flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100`}
    >
      {/* Top App Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-md sm:px-5 dark:border-slate-800 dark:bg-slate-900/95">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="touch-manipulation flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-bold tracking-tight text-slate-900 dark:text-white">
              Salary Calculation Rule
            </h1>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {shopName ? `${shopName} · ` : ''}
              {MONTH_NAMES[monthIndex]} {year}
            </p>
          </div>
        </div>

        <SlidersHorizontal className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 overflow-y-auto px-4 pt-4 pb-28 sm:px-6">
        <div className="mx-auto max-w-xl space-y-6">
          {/* Live Calculation Summary Bar */}
          {draftSummary && (
            <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-baseline justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    चुना गया नियम (Live Preview)
                  </div>
                  <div className="mt-0.5 truncate text-sm font-bold text-slate-900 dark:text-white">
                    {draftSummary.label}
                  </div>
                </div>
                <div className="font-mono-num shrink-0 text-right text-base font-extrabold text-indigo-600 tabular-nums dark:text-indigo-400">
                  {draftSummary.perDay}
                </div>
              </div>
              <div className="mt-2 border-t border-slate-100 pt-2 font-mono-num text-[11.5px] text-slate-600 tabular-nums dark:border-slate-800 dark:text-slate-300">
                उदाहरण: {draftSummary.formula}
              </div>
            </section>
          )}

          {/* Step 1: Sunday Rule Toggle */}
          {isMonthlySelected && selectedOption !== 'working_days' && (
            <section>
              <div className="mb-2 flex items-baseline justify-between gap-2 px-0.5">
                <h2 className="text-[13px] font-bold text-slate-900 dark:text-white">
                  1. रविवार (Sunday) का नियम
                </h2>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {sundayPaid ? 'Paid Weekly Off' : 'Unpaid Weekly Off'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-100/90 p-1 dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setSundayPaid(false)}
                  className={`touch-manipulation flex min-h-[44px] flex-col items-center justify-center rounded-lg px-3 py-1.5 text-center transition-colors ${
                    !sundayPaid
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <span className="text-xs font-bold">Sunday Unpaid</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    रविवार छुट्टी पर पैसा नहीं
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSundayPaid(true)}
                  className={`touch-manipulation flex min-h-[44px] flex-col items-center justify-center rounded-lg px-3 py-1.5 text-center transition-colors ${
                    sundayPaid
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <span className="text-xs font-bold">Sunday Paid</span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    रविवार छुट्टी पर भी पैसा
                  </span>
                </button>
              </div>

              <p className="mt-2 px-0.5 text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">
                {sundayPaid
                  ? 'रविवार की साप्ताहिक छुट्टी पर भी staff की पूरी salary बनेगी।'
                  : 'रविवार छुट्टी का पैसा नहीं बनेगा — अगर staff रविवार को काम (Present) करे तो उस दिन का पैसा अपने आप जुड़ेगा।'}
              </p>
            </section>
          )}

          {/* Step 2: Monthly Salary Calculation Presets */}
          <section>
            <div className="mb-2 px-0.5">
              <h2 className="text-[13px] font-bold text-slate-900 dark:text-white">
                {isMonthlySelected && selectedOption !== 'working_days'
                  ? '2. महीने के दिन चुनें (Monthly Salary)'
                  : 'महीने के दिन चुनें (Monthly Salary)'}
              </h2>
              <p className="mt-0.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                तय करें कि महीने की salary कितने दिन से भाग होकर 1 दिन का रेट बनेगा
              </p>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800">
              {monthlyOptions.map((opt) => {
                const isSelected = selectedOption === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      setSelectedOption(opt.key);
                      setCustomOpen(false);
                      setDailyOpen(false);
                    }}
                    className={`touch-manipulation flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-indigo-50/70 dark:bg-indigo-950/35'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="min-w-0 truncate text-[13.5px] font-bold text-slate-900 dark:text-white">
                          <span>{opt.title}</span>
                          {opt.meta && (
                            <span className="ml-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              · {opt.meta}
                            </span>
                          )}
                        </div>
                        <span
                          className={`font-mono-num shrink-0 text-xs font-bold tabular-nums ${
                            isSelected
                              ? 'text-indigo-700 dark:text-indigo-300'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {opt.rateText}
                        </span>
                      </div>
                      <p className="mt-1 text-[11.5px] leading-snug text-slate-600 dark:text-slate-400">
                        {opt.desc}
                      </p>
                      <p className="mt-1 font-mono-num text-[10.5px] text-slate-500 tabular-nums dark:text-slate-500">
                        {opt.formula}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 3: Custom Salary Rule (Days, Holiday, Absent/Present) */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => {
                setCustomOpen((prev) => {
                  const next = !prev;
                  if (next) {
                    setSelectedOption('custom_days');
                    setDailyOpen(false);
                  }
                  return next;
                });
              }}
              className={`touch-manipulation flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                selectedOption === 'custom_days'
                  ? 'bg-indigo-50/70 dark:bg-indigo-950/35'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    selectedOption === 'custom_days'
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900'
                  }`}
                >
                  {selectedOption === 'custom_days' && (
                    <Check className="h-3 w-3 stroke-[3]" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-slate-900 dark:text-white">
                    Custom Salary Rule (अपने हिसाब से)
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    अपनी मर्ज़ी के दिन (1–31), Holiday व Absent/Present नियम चुनें
                  </div>
                </div>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                  customOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {customOpen && (
              <div className="space-y-4 border-t border-slate-100 px-4 py-4 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    महीने के दिन (1 से 31)
                  </label>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {[24, 25, 27, 28, 29, 31].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setSelectedOption('custom_days');
                          setCustomDaysInput(String(d));
                        }}
                        className={`touch-manipulation min-h-[34px] rounded-lg border px-3 font-mono-num text-xs font-bold transition-colors ${
                          validCustomDays === d && selectedOption === 'custom_days'
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {d} दिन
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    inputMode="numeric"
                    value={customDaysInput}
                    onChange={(e) => {
                      setSelectedOption('custom_days');
                      setCustomDaysInput(e.target.value);
                    }}
                    placeholder="जैसे 25, 27 या 28"
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono-num text-sm font-bold text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                {/* Holiday Paid toggle */}
                <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div>
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      त्योहार / छुट्टी (Holiday) Paid
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {holidayPaid
                        ? 'त्योहार की छुट्टी का पैसा मिलेगा'
                        : 'त्योहार की छुट्टी कटेगी'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOption('custom_days');
                      setHolidayPaid((v) => !v);
                    }}
                    className={`touch-manipulation min-h-[36px] shrink-0 rounded-lg border px-3.5 text-xs font-bold transition-colors ${
                      holidayPaid
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {holidayPaid ? 'Paid (हाँ)' : 'Unpaid (नहीं)'}
                  </button>
                </div>

                {/* Deduction Method */}
                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="mb-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                    हिसाब का तरीका
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedOption('custom_days');
                        setDeductAbsentOnly(true);
                      }}
                      className={`touch-manipulation min-h-[40px] rounded-lg px-2 py-1.5 text-center transition-colors ${
                        deductAbsentOnly
                          ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <div className="text-[11.5px] font-bold">सिर्फ Absent काटो</div>
                      <div className="text-[9.5px] text-slate-500 dark:text-slate-400">
                        Absent / Half-Day कटेगा
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedOption('custom_days');
                        setDeductAbsentOnly(false);
                      }}
                      className={`touch-manipulation min-h-[40px] rounded-lg px-2 py-1.5 text-center transition-colors ${
                        !deductAbsentOnly
                          ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <div className="text-[11.5px] font-bold">सिर्फ Present गिनो</div>
                      <div className="text-[9.5px] text-slate-500 dark:text-slate-400">
                        Present दिन के हिसाब से
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Compact Daily Wages Option at the Very Bottom */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => {
                setDailyOpen((prev) => {
                  const next = !prev;
                  if (next) {
                    setSelectedOption('daily_wage');
                    setCustomOpen(false);
                  }
                  return next;
                });
              }}
              className={`touch-manipulation flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                selectedOption === 'daily_wage'
                  ? 'bg-slate-100/80 dark:bg-slate-800/70'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    selectedOption === 'daily_wage'
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {selectedOption === 'daily_wage' && (
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  )}
                </span>
                <div className="min-w-0 truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Daily Wages / दिहाड़ी (₹/दिन)
                  <span className="ml-1.5 font-normal text-slate-400">
                    · रोज़ काम के हिसाब से
                  </span>
                </div>
              </div>
              <ChevronRight
                className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                  dailyOpen ? 'rotate-90' : ''
                }`}
              />
            </button>

            {dailyOpen && (
              <div className="space-y-2.5 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    inputMode="decimal"
                    value={dailyRateInput}
                    onChange={(e) => {
                      setSelectedOption('daily_wage');
                      setDailyRateInput(e.target.value);
                    }}
                    placeholder="1 दिन की दिहाड़ी ₹ (जैसे 400, 500)"
                    className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono-num text-sm font-bold text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  जितने दिन Present (P), उतने दिन × रोज़ का रेट (Half-Day = आधी दिहाड़ी)। अगर सिर्फ किसी एक staff की दिहाड़ी रखनी हो, तो उस staff के Salary टैब में{' '}
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Monthly → दिहाड़ी
                  </span>{' '}
                  बदलें।
                </p>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Sticky Bottom Apply CTA */}
      <footer className="fixed right-0 bottom-0 left-0 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-xl items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="touch-manipulation h-11 shrink-0 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!draftRule}
            className="touch-manipulation h-11 min-w-0 flex-1 rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white shadow-sm transition-all hover:bg-indigo-700 active:scale-[0.99] disabled:opacity-45"
          >
            {confirmLabel}
          </button>
        </div>
      </footer>
    </div>,
    document.body
  );
};
