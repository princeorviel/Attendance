import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  IndianRupee,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { Account, MoneyEntry } from '../types';
import {
  MONTH_NAMES_HI,
  MonthCalculation,
  calculateLoanSummary,
  formatDisplayDate,
  formatRs,
  getAccountDefaultLoanEmi,
  makeDateKey,
  makeYearMonthKey,
} from '../utils/hazri';

export interface LoanEmiSectionProps {
  account: Account;
  year: number;
  monthIndex: number;
  todayKey: string;
  upToDate: string;
  calculation: MonthCalculation;
  readOnlyFinance?: boolean;
  readOnlyHint?: string;
  onAddEntry: (entry: Omit<MoneyEntry, 'id'>) => void;
  onDeleteEntry: (id: number) => void;
  onSaveDefaultEmi?: (amount: number) => void;
  onPrevMonth?: () => void;
  onNextMonth?: () => void;
  onNotify?: (msg: string) => void;
}

export const LoanEmiSection: React.FC<LoanEmiSectionProps> = ({
  account,
  year,
  monthIndex,
  todayKey,
  upToDate,
  calculation,
  readOnlyFinance,
  readOnlyHint,
  onAddEntry,
  onDeleteEntry,
  onSaveDefaultEmi,
  onPrevMonth,
  onNextMonth,
  onNotify,
}) => {
  const ymKey = makeYearMonthKey(year, monthIndex);
  const currentMonthLabel = `${MONTH_NAMES_HI[monthIndex]} ${year}`;

  const loanSummary = useMemo(
    () => calculateLoanSummary(account, ymKey),
    [account, ymKey]
  );

  const savedDefaultEmi = getAccountDefaultLoanEmi(account);
  const [emiAmount, setEmiAmount] = useState<number>(savedDefaultEmi);
  const [emiInput, setEmiInput] = useState<string>(String(savedDefaultEmi));

  useEffect(() => {
    setEmiAmount(savedDefaultEmi);
    setEmiInput(String(savedDefaultEmi));
  }, [account.id, savedDefaultEmi]);

  // Add Big Advance / Loan Form (New with date OR Old without remembered date)
  const [showAddLoan, setShowAddLoan] = useState(false);
  const [loanTiming, setLoanTiming] = useState<'new' | 'old_no_date'>('new');
  const [newLoanAmount, setNewLoanAmount] = useState('');
  const [newLoanDate, setNewLoanDate] = useState(todayKey);
  const [newLoanNote, setNewLoanNote] = useState('');

  // Extra Cash Repay Form
  const [showCashRepay, setShowCashRepay] = useState(false);
  const [cashRepayAmount, setCashRepayAmount] = useState('');
  const [cashRepayNote, setCashRepayNote] = useState('');

  // Confirm delete state (2-tap safe delete)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [localToast, setLocalToast] = useState<string>('');

  useEffect(() => {
    setNewLoanDate(todayKey);
  }, [todayKey]);

  useEffect(() => {
    if (confirmDeleteId === null) return;
    const t = window.setTimeout(() => setConfirmDeleteId(null), 3000);
    return () => window.clearTimeout(t);
  }, [confirmDeleteId]);

  const notify = (msg: string) => {
    if (onNotify) {
      onNotify(msg);
    } else {
      setLocalToast(msg);
      window.setTimeout(() => {
        setLocalToast((curr) => (curr === msg ? '' : curr));
      }, 3200);
    }
  };

  const effectiveEmi =
    loanSummary.remaining > 0
      ? Math.min(loanSummary.remaining, Math.max(0, emiAmount))
      : 0;
  const inHandAfterCut = calculation.netBalance - effectiveEmi;
  const remainingAfterCut = Math.max(0, loanSummary.remaining - effectiveEmi);
  const estimatedMonthsLeft =
    effectiveEmi > 0 && remainingAfterCut > 0
      ? Math.ceil(remainingAfterCut / effectiveEmi)
      : 0;

  const handleSelectEmi = (val: number) => {
    const capped =
      loanSummary.remaining > 0
        ? Math.min(loanSummary.remaining, Math.max(0, Math.round(val)))
        : Math.max(0, Math.round(val));
    setEmiAmount(capped);
    setEmiInput(String(capped));
    if (onSaveDefaultEmi && capped > 0) {
      onSaveDefaultEmi(capped);
    }
  };

  const handleAddLoan = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnlyFinance) return;
    const amt = parseFloat(newLoanAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const isOldUnknown = loanTiming === 'old_no_date';
    const cleanDate = isOldUnknown ? '' : newLoanDate || todayKey;
    const cleanNote =
      newLoanNote.trim() ||
      (isOldUnknown ? 'पुराना Advance / बकाया' : 'बड़ा Advance / Loan');

    onAddEntry({
      t: 'loan_add',
      a: amt,
      d: cleanDate,
      noDate: isOldUnknown || undefined,
      n: cleanNote,
    });
    setNewLoanAmount('');
    setNewLoanNote('');
    setShowAddLoan(false);
    notify(
      `✓ ${formatRs(amt)} बड़ा Advance / Loan खाते में जुड़ गया (मासिक सैलरी माइनस नहीं हुई)`
    );
  };

  const handleAddCashRepay = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnlyFinance) return;
    const rawAmt = parseFloat(cashRepayAmount);
    if (!Number.isFinite(rawAmt) || rawAmt <= 0) return;
    const amt = Math.min(loanSummary.remaining, rawAmt);
    if (amt <= 0) return;

    onAddEntry({
      t: 'loan_repay',
      a: amt,
      d: todayKey,
      n: cashRepayNote.trim() || 'नकद वापसी जमा',
    });
    setCashRepayAmount('');
    setCashRepayNote('');
    setShowCashRepay(false);
    notify(`✓ ${formatRs(amt)} नकद वापसी दर्ज — बड़ा Advance बकाया घट गया`);
  };

  const handleCutMonthEmi = () => {
    if (readOnlyFinance) return;
    if (loanSummary.remaining <= 0) {
      notify('बड़ा Advance / Loan पूरा चुकता हो चुका है ✓');
      return;
    }
    if (effectiveEmi <= 0) {
      notify(
        `${currentMonthLabel} में किश्त छूट (₹0) रखी गई — सैलरी से कुछ नहीं कटा`
      );
      return;
    }

    const emiDate =
      upToDate && upToDate.slice(0, 7) === ymKey
        ? upToDate
        : todayKey.slice(0, 7) === ymKey
          ? todayKey
          : makeDateKey(year, monthIndex, 1);

    if (onSaveDefaultEmi && effectiveEmi !== savedDefaultEmi) {
      onSaveDefaultEmi(effectiveEmi);
    }

    onAddEntry({
      t: 'loan_emi',
      a: effectiveEmi,
      d: emiDate,
      ym: ymKey,
      n: `${currentMonthLabel} की सैलरी से किश्त (EMI)`,
    });

    const nextRem = Math.max(0, loanSummary.remaining - effectiveEmi);
    notify(
      nextRem === 0
        ? `🎉 ${currentMonthLabel} की ${formatRs(effectiveEmi)} किश्त कटी — पूरा बड़ा Advance चुकता हो गया!`
        : `✓ ${currentMonthLabel} से ${formatRs(effectiveEmi)} किश्त कटी · बाकी बकाया ${formatRs(nextRem)}`
    );
  };

  const regularDeductions = calculation.totalAdvance + calculation.totalPayment;

  return (
    <div className="space-y-3">
      {localToast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
          {localToast}
        </div>
      )}

      {/* CARD 1: Big Advance / Loan Balance Hero */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
              <Wallet className="h-3.5 w-3.5 shrink-0" />
              <span>बड़ा Advance / Loan बकाया</span>
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono-num text-[28px] leading-tight font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
                {formatRs(loanSummary.remaining)}
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {loanSummary.totalLoanAdded === 0
                  ? 'कोई बकाया नहीं'
                  : loanSummary.remaining === 0
                    ? 'पूरा चुकता ✓'
                    : 'बाकी है'}
              </span>
            </div>
          </div>

          <div className="shrink-0 text-right font-mono-num text-xs text-slate-500 dark:text-slate-400">
            <div>कुल लिया: {formatRs(loanSummary.totalLoanAdded)}</div>
            <div className="mt-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
              चुकाया: {formatRs(loanSummary.totalRepaid)} ({loanSummary.pct}%)
            </div>
          </div>
        </div>

        {/* Sleek Repayment Progress Bar */}
        <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{
              width: `${loanSummary.totalLoanAdded > 0 ? loanSummary.pct : 0}%`,
            }}
          />
        </div>

        {/* 2 Primary Action Buttons */}
        {!readOnlyFinance ? (
          <div className="mt-3.5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setShowAddLoan((v) => !v);
                setShowCashRepay(false);
              }}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:text-[13px] ${
                showAddLoan
                  ? 'border border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-700 dark:bg-amber-900/50 dark:text-amber-100'
                  : 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-900/80 dark:bg-amber-950/50 dark:text-amber-200'
              }`}
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>{showAddLoan ? 'फॉर्म बंद करें' : 'बड़ा Advance जोड़ें'}</span>
            </button>

            <button
              type="button"
              disabled={loanSummary.remaining <= 0}
              onClick={() => {
                setShowCashRepay((v) => !v);
                setShowAddLoan(false);
              }}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition-colors disabled:opacity-45 sm:text-[13px] ${
                showCashRepay
                  ? 'border border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-100'
                  : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/80 dark:bg-emerald-950/50 dark:text-emerald-300'
              }`}
            >
              <Coins className="h-4 w-4 shrink-0" />
              <span>नकद वापसी जमा</span>
            </button>
          </div>
        ) : (
          readOnlyHint && (
            <p className="mt-3 text-xs font-medium text-slate-400">
              {readOnlyHint}
            </p>
          )
        )}

        {/* Inline Form: Add Big Advance / Loan (New with Date OR Old without Date) */}
        {!readOnlyFinance && showAddLoan && (
          <form
            onSubmit={handleAddLoan}
            className="mt-4 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800"
          >
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              बड़ा Advance / Loan जोड़ें (नया या पुराना बकाया)
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setLoanTiming('new')}
                className={`min-h-[36px] rounded-lg px-2 py-1.5 text-xs font-bold transition-colors ${
                  loanTiming === 'new'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                नया (तारीख़ सहित)
              </button>
              <button
                type="button"
                onClick={() => setLoanTiming('old_no_date')}
                className={`min-h-[36px] rounded-lg px-2 py-1.5 text-xs font-bold transition-colors ${
                  loanTiming === 'old_no_date'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                पुराना (तारीख़ याद नहीं)
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                inputMode="decimal"
                required
                min={1}
                value={newLoanAmount}
                onChange={(e) => setNewLoanAmount(e.target.value)}
                placeholder="रकम ₹ (जैसे 30000)"
                className="min-h-[44px] w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono-num text-sm font-bold text-slate-900 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                value={newLoanNote}
                onChange={(e) => setNewLoanNote(e.target.value)}
                placeholder="कारण (शादी, घर, इलाज…)"
                className="min-h-[44px] w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            {loanTiming === 'new' && (
              <div className="flex items-center gap-2.5">
                <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  तारीख़:
                </span>
                <input
                  type="date"
                  value={newLoanDate}
                  onChange={(e) => setNewLoanDate(e.target.value)}
                  className="min-h-[40px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono-num text-xs text-slate-900 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            )}

            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              यह रकम अलग Loan खाते में जुड़ेगी — इस महीने की सैलरी माइनस नहीं होगी।
            </p>

            <button
              type="submit"
              className="min-h-[44px] w-full rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-amber-700"
            >
              बड़ा Advance / Loan खाते में सेव करें
            </button>
          </form>
        )}

        {/* Inline Form: Extra Cash Repay */}
        {!readOnlyFinance && showCashRepay && loanSummary.remaining > 0 && (
          <form
            onSubmit={handleAddCashRepay}
            className="mt-4 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800"
          >
            <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
              अलग से नकद वापसी जमा करें (सैलरी से नहीं कटेगा)
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                inputMode="decimal"
                required
                min={1}
                max={loanSummary.remaining}
                value={cashRepayAmount}
                onChange={(e) => setCashRepayAmount(e.target.value)}
                placeholder={`रकम ₹ (अधिकतम ${loanSummary.remaining})`}
                className="min-h-[44px] w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono-num text-sm font-bold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <input
                type="text"
                value={cashRepayNote}
                onChange={(e) => setCashRepayNote(e.target.value)}
                placeholder="नोट (optional)"
                className="min-h-[44px] w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-emerald-700"
            >
              नकद वापसी जमा करें
            </button>
          </form>
        )}
      </section>

      {/* CARD 2: Monthly Salary & EMI Deduction Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 sm:text-base dark:text-white">
              <IndianRupee className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span className="truncate">मासिक सैलरी व किश्त (EMI)</span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {currentMonthLabel}
              {loanSummary.monthEmiTotal > 0
                ? ` · इस माह कटी ${formatRs(loanSummary.monthEmiTotal)}`
                : ' · हर महीने अपनी मर्ज़ी से किश्त काटें'}
            </p>
          </div>

          {onPrevMonth && onNextMonth && (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                aria-label="पिछला महीना"
                onClick={onPrevMonth}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="अगला महीना"
                onClick={onNextMonth}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* EMI Preset Selector */}
        {!readOnlyFinance && (
          <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                इस महीने सैलरी से किश्त (EMI)
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-400">₹</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={loanSummary.remaining > 0 ? loanSummary.remaining : undefined}
                  value={emiInput}
                  onChange={(e) => {
                    setEmiInput(e.target.value);
                    const n = Number(e.target.value);
                    if (Number.isFinite(n) && n >= 0) {
                      setEmiAmount(
                        loanSummary.remaining > 0
                          ? Math.min(loanSummary.remaining, n)
                          : n
                      );
                    }
                  }}
                  className="min-h-[36px] w-24 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-right font-mono-num text-sm font-bold text-indigo-700 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-indigo-300"
                />
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {[0, 1000, 2000, 3000, 5000].map((preset) => {
                const disabled =
                  loanSummary.remaining > 0 &&
                  preset > loanSummary.remaining &&
                  preset !== 0;
                const active =
                  loanSummary.remaining > 0
                    ? effectiveEmi === preset
                    : emiAmount === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleSelectEmi(preset)}
                    className={`min-h-[34px] whitespace-nowrap rounded-lg px-2.5 py-1 font-mono-num text-xs font-bold transition-colors disabled:opacity-35 ${
                      active
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {preset === 0 ? '₹0 (छूट)' : formatRs(preset)}
                  </button>
                );
              })}
              {loanSummary.remaining > 0 &&
                ![1000, 2000, 3000, 5000].includes(loanSummary.remaining) && (
                  <button
                    type="button"
                    onClick={() => handleSelectEmi(loanSummary.remaining)}
                    className={`min-h-[34px] whitespace-nowrap rounded-lg px-2.5 py-1 font-mono-num text-xs font-bold transition-colors ${
                      effectiveEmi === loanSummary.remaining
                        ? 'bg-indigo-600 text-white'
                        : 'bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-200'
                    }`}
                  >
                    पूरा ({formatRs(loanSummary.remaining)})
                  </button>
                )}
            </div>
          </div>
        )}

        {/* Clean Hairline Salary Equation */}
        <div className="mt-4 space-y-2 border-t border-slate-100 pt-3.5 text-xs sm:text-sm dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-300">
              {currentMonthLabel} की कमाई
            </span>
            <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
              {formatRs(calculation.grossEarned)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-300">
              रोज़ाना Advance / Payment
            </span>
            <span className="font-mono-num font-semibold text-red-600 dark:text-red-400">
              − {formatRs(regularDeductions)}
            </span>
          </div>

          {calculation.totalLoanEmi > 0 && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-300">
                इस माह पहले से कटी किश्त (EMI)
              </span>
              <span className="font-mono-num font-semibold text-amber-700 dark:text-amber-400">
                − {formatRs(calculation.totalLoanEmi)}
              </span>
            </div>
          )}

          {loanSummary.remaining > 0 && (
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-amber-800 dark:text-amber-300">
                अभी कटने वाली किश्त (EMI)
              </span>
              <span className="font-mono-num font-bold text-amber-700 dark:text-amber-300">
                − {formatRs(effectiveEmi)}
              </span>
            </div>
          )}
        </div>

        {/* Highlighted In-Hand Salary Summary Strip */}
        <div className="mt-3.5 flex items-center justify-between gap-3 rounded-xl bg-emerald-50/90 px-3.5 py-3 dark:bg-emerald-950/40">
          <div className="min-w-0">
            <div className="text-xs font-bold text-emerald-900 sm:text-sm dark:text-emerald-200">
              हाथ में देय सैलरी (In-Hand)
            </div>
            <div className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-300">
              {loanSummary.remaining > 0 ? (
                <>
                  किश्त के बाद Loan बाकी:{' '}
                  <strong className="font-mono-num">
                    {formatRs(remainingAfterCut)}
                  </strong>
                  {estimatedMonthsLeft > 0 && ` (~${estimatedMonthsLeft} माह और)`}
                </>
              ) : (
                'कोई Loan बाकी नहीं — पूरी बकाया सैलरी हाथ में मिलेगी'
              )}
            </div>
          </div>
          <span
            className={`shrink-0 font-mono-num text-lg font-extrabold sm:text-xl ${
              inHandAfterCut < 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {formatRs(inHandAfterCut)}
          </span>
        </div>

        {/* Primary Action CTA */}
        {!readOnlyFinance &&
          (loanSummary.remaining > 0 ? (
            <button
              type="button"
              onClick={handleCutMonthEmi}
              className="mt-3.5 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-indigo-700 sm:text-sm"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {effectiveEmi > 0
                  ? `${currentMonthLabel} की ${formatRs(effectiveEmi)} किश्त सैलरी से काटें`
                  : `${currentMonthLabel} में किश्त छूट (₹0) रखें`}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setShowAddLoan(true);
                setShowCashRepay(false);
              }}
              className="mt-3.5 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-100 sm:text-sm dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>नया या पुराना बड़ा Advance जोड़ें</span>
            </button>
          ))}
      </section>

      {/* CARD 3: Passbook History */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
            बड़ा Advance / Loan पासबुक
          </h3>
          <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
            {loanSummary.entries.length} एंट्री
          </span>
        </div>

        {loanSummary.entries.length === 0 ? (
          <p className="py-5 text-center text-xs text-slate-500 dark:text-slate-400">
            अभी कोई बड़ा Advance, Loan या किश्त दर्ज नहीं है
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {[...loanSummary.entries]
              .sort((a, b) => b.id - a.id)
              .map((entry) => {
                const isAdd = entry.t === 'loan_add';
                const isConfirm = confirmDeleteId === entry.id;
                const dateText =
                  entry.noDate || !entry.d
                    ? 'तारीख़ याद नहीं · पुराना बकाया'
                    : entry.t === 'loan_emi'
                      ? `${formatDisplayDate(entry.d)} · सैलरी से किश्त`
                      : entry.t === 'loan_repay'
                        ? `${formatDisplayDate(entry.d)} · नकद वापसी`
                        : formatDisplayDate(entry.d);

                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          isAdd
                            ? 'bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                        }`}
                      >
                        {isAdd ? (
                          <ArrowUpRight className="h-4 w-4" />
                        ) : (
                          <ArrowDownRight className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {entry.n ||
                            (isAdd
                              ? 'बड़ा Advance / Loan'
                              : entry.t === 'loan_emi'
                                ? 'मासिक किश्त (EMI)'
                                : 'नकद वापसी')}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          {dateText}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`font-mono-num text-sm font-bold ${
                          isAdd
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {isAdd ? '+' : '−'} {formatRs(entry.a)}
                      </span>
                      {!readOnlyFinance && (
                        <button
                          type="button"
                          onClick={() => {
                            if (isConfirm) {
                              onDeleteEntry(entry.id);
                              setConfirmDeleteId(null);
                              notify('एंट्री हटा दी गई');
                            } else {
                              setConfirmDeleteId(entry.id);
                            }
                          }}
                          aria-label="एंट्री हटाएं"
                          className={`flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg px-2 text-xs font-semibold transition-colors ${
                            isConfirm
                              ? 'bg-red-600 text-white'
                              : 'text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800 dark:hover:text-red-400'
                          }`}
                        >
                          {isConfirm ? (
                            'हटाएं?'
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </section>
    </div>
  );
};

interface LoanEmiModalProps extends LoanEmiSectionProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LoanEmiModal: React.FC<LoanEmiModalProps> = ({
  isOpen,
  onClose,
  ...sectionProps
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="बड़ा Advance / Loan किश्त (EMI) खाता"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[94vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-slate-50 p-4 pb-safe shadow-2xl sm:rounded-2xl sm:p-5 dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900 sm:text-lg dark:text-white">
              {sectionProps.account.name} — बड़ा Advance / Loan (EMI)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              पुराना या नया बड़ा Advance अलग खाते में रखें और हर महीने तय किश्त काटें
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="बंद करें"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <LoanEmiSection {...sectionProps} />
      </div>
    </div>
  );
};
