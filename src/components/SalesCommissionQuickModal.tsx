import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgePercent,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Account } from '../types';
import {
  MONTH_NAMES,
  formatDisplayDate,
  formatRs,
  getMonthCommissionSummary,
} from '../utils/hazri';
import { Avatar } from './Avatar';

export interface StaffCommissionSavePayload {
  commission: number;
  sales: number;
  rate?: number;
  note: string;
  saveDefaultRate?: number;
}

interface SalesCommissionQuickModalProps {
  open: boolean;
  accounts: Account[];
  initialStaffId?: string | null;
  initialMode?: 'monthly' | 'daily';
  year?: number;
  monthIndex?: number;
  todayKey: string;
  onClose: () => void;
  onSave: (
    staffId: string,
    dateKey: string,
    payload: StaffCommissionSavePayload
  ) => void;
  onSaveMonthly?: (
    staffId: string,
    ymKey: string,
    payload: StaffCommissionSavePayload
  ) => void;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

function shiftYmKey(ymKey: string, deltaMonths: number): string {
  const [y, m] = ymKey.split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1 + deltaMonths, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

function formatYmLabel(ymKey: string): string {
  const [y, m] = ymKey.split('-').map(Number);
  const mIdx = Math.max(0, Math.min(11, (m || 1) - 1));
  return `${MONTH_NAMES[mIdx]} ${y || 2026}`;
}

function parsePositiveNum(raw: string): number {
  const cleaned = raw
    .replace(/[\u0966-\u096F]/g, (ch) => String(ch.charCodeAt(0) - 0x0966))
    .replace(/[₹,%\s]/g, '')
    .trim();
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export const SalesCommissionQuickModal: React.FC<
  SalesCommissionQuickModalProps
> = ({
  open,
  accounts,
  initialStaffId,
  initialMode = 'monthly',
  year,
  monthIndex,
  todayKey,
  onClose,
  onSave,
  onSaveMonthly,
}) => {
  const staffList = useMemo(() => {
    const hasExplicitOwner = accounts.some((a) => a.roleLabel === 'owner');
    const nonOwners = accounts.filter((a) => a.roleLabel !== 'owner');
    if (hasExplicitOwner) return nonOwners;
    return nonOwners.length > 0 ? nonOwners : accounts;
  }, [accounts]);

  const defaultYmKey = useMemo(() => {
    if (typeof year === 'number' && typeof monthIndex === 'number') {
      return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    }
    return todayKey.slice(0, 7);
  }, [year, monthIndex, todayKey]);

  const supportsMonthly = Boolean(onSaveMonthly);
  const [entryMode, setEntryMode] = useState<'monthly' | 'daily'>(
    supportsMonthly ? initialMode : 'daily'
  );
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [ymKey, setYmKey] = useState<string>(defaultYmKey);
  const [dateKey, setDateKey] = useState<string>(todayKey);
  const [salesInput, setSalesInput] = useState('');
  const [rateInput, setRateInput] = useState('');
  const [commInput, setCommInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [saveRateAsDefault, setSaveRateAsDefault] = useState(false);

  const selectedStaff = useMemo(
    () =>
      staffList.find((s) => s.id === selectedStaffId) || staffList[0] || null,
    [staffList, selectedStaffId]
  );

  // Reset mode, month/date, and staff whenever modal opens
  useEffect(() => {
    if (!open) return;
    setEntryMode(supportsMonthly ? initialMode : 'daily');
    setYmKey(defaultYmKey);
    setDateKey(todayKey);
    const preferred =
      initialStaffId && staffList.some((s) => s.id === initialStaffId)
        ? initialStaffId
        : staffList[0]?.id || '';
    setSelectedStaffId(preferred);
  }, [
    open,
    initialStaffId,
    initialMode,
    supportsMonthly,
    defaultYmKey,
    todayKey,
    staffList,
  ]);

  // Hydrate existing monthly or daily commission entry whenever selection changes
  useEffect(() => {
    if (!open || !selectedStaff) return;
    const savedRate =
      selectedStaff.commissionEnabled &&
      (selectedStaff.commissionRate || 0) > 0
        ? Math.min(
            100,
            Math.round((selectedStaff.commissionRate || 0) * 100) / 100
          )
        : 0;

    if (entryMode === 'monthly') {
      const mRec = selectedStaff.monthlyCommissions?.[ymKey];
      const existingComm = Math.max(
        0,
        Math.round((Number(mRec?.commission) || 0) * 100) / 100
      );
      const existingSales = Math.max(
        0,
        Math.round((Number(mRec?.sales) || 0) * 100) / 100
      );
      const savedEntryRate =
        mRec?.rate && mRec.rate > 0
          ? Math.min(100, Math.round(Number(mRec.rate) * 100) / 100)
          : 0;

      setSalesInput(existingSales > 0 ? String(existingSales) : '');
      setCommInput(existingComm > 0 ? String(existingComm) : '');
      setNoteInput((mRec?.note || '').trim());

      if (savedEntryRate > 0) {
        setRateInput(String(savedEntryRate));
      } else if (existingSales > 0 && existingComm > 0) {
        const inferred =
          Math.round(((existingComm * 100) / existingSales) * 100) / 100;
        setRateInput(
          inferred > 0 && inferred <= 100
            ? String(inferred)
            : savedRate > 0
              ? String(savedRate)
              : ''
        );
      } else {
        setRateInput(savedRate > 0 ? String(savedRate) : '');
      }
      setSaveRateAsDefault(false);
      return;
    }

    const entry = selectedStaff.days?.[dateKey];
    const existingComm = Math.max(
      0,
      Math.round((Number(entry?.comm) || 0) * 100) / 100
    );
    const existingSales = Math.max(
      0,
      Math.round((Number(entry?.sales) || 0) * 100) / 100
    );

    setSalesInput(existingSales > 0 ? String(existingSales) : '');
    setCommInput(existingComm > 0 ? String(existingComm) : '');
    setNoteInput((entry?.commNote || '').trim());

    if (existingSales > 0 && existingComm > 0) {
      const inferred =
        Math.round(((existingComm * 100) / existingSales) * 100) / 100;
      setRateInput(
        inferred > 0 && inferred <= 100
          ? String(inferred)
          : savedRate > 0
            ? String(savedRate)
            : ''
      );
    } else {
      setRateInput(savedRate > 0 ? String(savedRate) : '');
    }
    setSaveRateAsDefault(false);
  }, [open, selectedStaff, entryMode, ymKey, dateKey]);

  const ownerMonthSummary = useMemo(() => {
    if (!selectedStaff) return null;
    return getMonthCommissionSummary(selectedStaff, ymKey);
  }, [selectedStaff, ymKey]);

  const staffSelfMonthSummary = useMemo(() => {
    if (!selectedStaff) return null;
    return getMonthCommissionSummary(selectedStaff, ymKey, undefined, true);
  }, [selectedStaff, ymKey]);

  if (!open || !selectedStaff) return null;

  const salesVal = Math.round(parsePositiveNum(salesInput) * 100) / 100;
  const rateVal = Math.min(
    100,
    Math.round(parsePositiveNum(rateInput) * 100) / 100
  );
  const commVal = Math.round(parsePositiveNum(commInput) * 100) / 100;
  const savedStaffRate =
    selectedStaff.commissionEnabled && (selectedStaff.commissionRate || 0) > 0
      ? Math.min(
          100,
          Math.round((selectedStaff.commissionRate || 0) * 100) / 100
        )
      : 0;
  const quickRates = Array.from(
    new Set([savedStaffRate, 1, 2, 2.5, 3, 5].filter((r) => r > 0))
  ).slice(0, 5);

  const hasExisting =
    entryMode === 'monthly'
      ? Boolean(
          (Number(selectedStaff.monthlyCommissions?.[ymKey]?.commission) || 0) >
            0 ||
            (Number(selectedStaff.monthlyCommissions?.[ymKey]?.sales) || 0) > 0
        )
      : (Number(selectedStaff.days?.[dateKey]?.comm) || 0) > 0 ||
        (Number(selectedStaff.days?.[dateKey]?.sales) || 0) > 0;

  const rateDiffersFromDefault = rateVal > 0 && rateVal !== savedStaffRate;

  const handleSalesChange = (raw: string) => {
    setSalesInput(raw);
    const s = Math.round(parsePositiveNum(raw) * 100) / 100;
    const r = Math.min(100, Math.round(parsePositiveNum(rateInput) * 100) / 100);
    if (s > 0 && r > 0) {
      const calc = Math.round(((s * r) / 100) * 100) / 100;
      setCommInput(calc > 0 ? String(calc) : '');
    } else if (s === 0 && r > 0) {
      setCommInput('');
    }
  };

  const handleRateChange = (raw: string) => {
    setRateInput(raw);
    const r = Math.min(100, Math.round(parsePositiveNum(raw) * 100) / 100);
    const s = Math.round(parsePositiveNum(salesInput) * 100) / 100;
    if (s > 0 && r > 0) {
      const calc = Math.round(((s * r) / 100) * 100) / 100;
      setCommInput(calc > 0 ? String(calc) : '');
    }
    if (r > 0 && r !== savedStaffRate) {
      setSaveRateAsDefault(true);
    }
  };

  const handleAdoptStaffDailyTotal = () => {
    if (!staffSelfMonthSummary) return;
    const s = staffSelfMonthSummary.totalSales;
    const c = staffSelfMonthSummary.total;
    if (s > 0) setSalesInput(String(s));
    if (c > 0) {
      setCommInput(String(c));
    } else if (s > 0 && rateVal > 0) {
      setCommInput(String(Math.round(((s * rateVal) / 100) * 100) / 100));
    }
    if (s > 0 && c > 0) {
      const inferred = Math.round(((c * 100) / s) * 100) / 100;
      if (inferred > 0 && inferred <= 100) setRateInput(String(inferred));
    }
    if (!noteInput.trim()) {
      setNoteInput(
        `Adopted from staff's ${staffSelfMonthSummary.daysCount}d log`
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: StaffCommissionSavePayload = {
      commission: commVal,
      sales: salesVal,
      ...(rateVal > 0 ? { rate: rateVal } : {}),
      note: noteInput.trim(),
      ...(saveRateAsDefault && rateVal > 0 ? { saveDefaultRate: rateVal } : {}),
    };
    if (entryMode === 'monthly' && onSaveMonthly) {
      onSaveMonthly(selectedStaff.id, ymKey, payload);
    } else {
      onSave(selectedStaff.id, dateKey, payload);
    }
    onClose();
  };

  const handleClear = () => {
    const emptyPayload: StaffCommissionSavePayload = {
      commission: 0,
      sales: 0,
      note: '',
    };
    if (entryMode === 'monthly' && onSaveMonthly) {
      onSaveMonthly(selectedStaff.id, ymKey, emptyPayload);
    } else {
      onSave(selectedStaff.id, dateKey, emptyPayload);
    }
    onClose();
  };

  const isToday = dateKey === todayKey;
  const canSubmit = commVal > 0 || salesVal > 0 || hasExisting;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sales Commission"
      onClick={onClose}
      className="fixed inset-0 z-[120] flex items-end justify-center bg-slate-950/50 p-3 backdrop-blur-xs sm:items-center pt-safe pb-safe"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
              <BadgePercent className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Staff Sales Commission
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {entryMode === 'monthly'
                  ? '1-time monthly entry · Auto-added to salary & target'
                  : 'Single-day bill entry · Adds to monthly total'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-3.5 overflow-y-auto px-4 py-3.5">
          {/* Monthly Total (Recommended for Owner) vs Daily Entry Toggle */}
          {supportsMonthly && (
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => setEntryMode('monthly')}
                className={`touch-manipulation flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  entryMode === 'monthly'
                    ? 'bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <CalendarRange className="h-3.5 w-3.5" />
                <span>Monthly Total</span>
              </button>
              <button
                type="button"
                onClick={() => setEntryMode('daily')}
                className={`touch-manipulation flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  entryMode === 'daily'
                    ? 'bg-white text-teal-800 shadow-xs dark:bg-slate-900 dark:text-teal-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5" />
                <span>Daily Entry</span>
              </button>
            </div>
          )}

          {/* Staff Selector Strip */}
          {staffList.length > 1 && (
            <div>
              <div className="mb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Select Staff
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {staffList.map((st, idx) => {
                  const active = st.id === selectedStaff.id;
                  const badgeAmt =
                    entryMode === 'monthly'
                      ? getMonthCommissionSummary(st, ymKey).total
                      : Math.round((Number(st.days?.[dateKey]?.comm) || 0) * 100) /
                        100;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSelectedStaffId(st.id)}
                      className={`touch-manipulation flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                        active
                          ? 'border-teal-600 bg-teal-600 text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <Avatar account={st} index={idx} size="sm" />
                      <span className="max-w-[100px] truncate">{st.name}</span>
                      {badgeAmt > 0 && (
                        <span
                          className={`font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            active
                              ? 'bg-white/20 text-white'
                              : 'bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300'
                          }`}
                        >
                          ₹{badgeAmt}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Month Switcher (Monthly Mode) OR Date Switcher (Daily Mode) */}
          {entryMode === 'monthly' ? (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-950/40">
              <button
                type="button"
                onClick={() => setYmKey((m) => shiftYmKey(m, -1))}
                aria-label="Previous month"
                className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="text-center">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {formatYmLabel(ymKey)}
                </div>
                <div className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                  {selectedStaff.name}
                  {savedStaffRate > 0 ? ` · Default ${savedStaffRate}%` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setYmKey((m) => shiftYmKey(m, 1))}
                aria-label="Next month"
                className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-950/40">
              <button
                type="button"
                onClick={() => setDateKey((d) => shiftDateKey(d, -1))}
                aria-label="Previous day"
                className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="text-center">
                <div className="font-mono-num text-xs font-bold text-slate-900 dark:text-white">
                  {isToday ? 'Today · ' : ''}
                  {formatDisplayDate(dateKey)}
                </div>
                <div className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                  {selectedStaff.name}
                  {savedStaffRate > 0 ? ` · Default ${savedStaffRate}%` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDateKey((d) => shiftDateKey(d, 1))}
                aria-label="Next day"
                className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Helpful Reference: Staff's Daily Self-Log (with 1-Tap Adopt) */}
          {entryMode === 'monthly' &&
            staffSelfMonthSummary &&
            (staffSelfMonthSummary.total > 0 ||
              staffSelfMonthSummary.totalSales > 0) && (
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-indigo-200/80 bg-indigo-50/60 px-3 py-2 dark:border-indigo-900/60 dark:bg-indigo-950/30">
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-[11px] font-bold text-indigo-800 dark:text-indigo-300">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Staff&apos;s Daily Log ({staffSelfMonthSummary.daysCount}{' '}
                      {staffSelfMonthSummary.daysCount === 1 ? 'day' : 'days'})
                    </span>
                  </div>
                  <div className="font-mono-num mt-0.5 text-[11px] font-semibold text-indigo-700/90 tabular-nums dark:text-indigo-300/90">
                    {staffSelfMonthSummary.totalSales > 0
                      ? `Sales ${formatRs(staffSelfMonthSummary.totalSales)} · `
                      : ''}
                    Comm {formatRs(staffSelfMonthSummary.total)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAdoptStaffDailyTotal}
                  className="touch-manipulation shrink-0 rounded-xl bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-2xs transition-colors hover:bg-indigo-700 active:scale-95"
                >
                  Use Total
                </button>
              </div>
            )}

          {/* Info Note if Owner already has daily entries in this month */}
          {entryMode === 'monthly' &&
            ownerMonthSummary &&
            ownerMonthSummary.dailyTotal > 0 && (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-1.5 text-[11px] font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                Daily entries already saved ({ownerMonthSummary.daysCount}d):{' '}
                <strong className="font-mono-num text-slate-900 dark:text-white">
                  {formatRs(ownerMonthSummary.dailyTotal)}
                </strong>
                . Monthly amount adds on top (Combined:{' '}
                <strong className="font-mono-num text-teal-700 dark:text-teal-300">
                  {formatRs(ownerMonthSummary.dailyTotal + commVal)}
                </strong>
                ).
              </div>
            )}

          {/* Sales Value + Rate (%) Auto-Calculator */}
          <div className="grid grid-cols-[1.45fr_1fr] gap-2">
            <label className="block rounded-2xl border border-slate-200 bg-white px-3.5 py-2 focus-within:border-teal-500 focus-within:ring-2 focus-within:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800/70">
              <span className="block text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                {entryMode === 'monthly'
                  ? 'Month Total Sales (₹ · Optional)'
                  : 'Day Sales Amount (₹ · Optional)'}
              </span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={salesInput}
                onChange={(e) => handleSalesChange(e.target.value)}
                placeholder={
                  entryMode === 'monthly' ? 'e.g. 250000' : 'e.g. 15000'
                }
                className="font-mono-num mt-0.5 w-full bg-transparent text-base font-bold text-slate-900 placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-slate-400 focus:outline-none dark:text-white"
              />
            </label>

            <label className="block rounded-2xl border border-slate-200 bg-white px-3.5 py-2 focus-within:border-teal-500 focus-within:ring-2 focus-within:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800/70">
              <span className="block text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                Rate (%)
              </span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={rateInput}
                onChange={(e) => handleRateChange(e.target.value)}
                placeholder="e.g. 2"
                className="font-mono-num mt-0.5 w-full bg-transparent text-base font-bold text-slate-900 placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:text-slate-400 focus:outline-none dark:text-white"
              />
            </label>
          </div>

          {/* Quick Rate Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {quickRates.map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => handleRateChange(String(rate))}
                className={`touch-manipulation rounded-full border px-3 py-1 font-mono-num text-xs font-bold transition-all active:scale-95 ${
                  rateVal === rate
                    ? 'border-teal-600 bg-teal-600 text-white'
                    : 'border-teal-200 bg-teal-50/70 text-teal-800 hover:bg-teal-100 dark:border-teal-900/70 dark:bg-teal-950/40 dark:text-teal-300'
                }`}
              >
                {rate}%
                {savedStaffRate > 0 && rate === savedStaffRate
                  ? ' · Default'
                  : ''}
              </button>
            ))}
          </div>

          {/* Direct Commission Amount (Editable Always) */}
          <label className="block rounded-2xl border-2 border-teal-200 bg-teal-50/40 px-4 py-2.5 focus-within:border-teal-600 dark:border-teal-900/70 dark:bg-teal-950/25">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-teal-800 dark:text-teal-300">
                {entryMode === 'monthly'
                  ? 'Monthly Commission Amount (₹)'
                  : 'Day Commission Amount (₹)'}
              </span>
              {salesVal > 0 && rateVal > 0 && (
                <span className="font-mono-num text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                  {formatRs(salesVal)} × {rateVal}%
                </span>
              )}
            </div>
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={commInput}
              onChange={(e) => setCommInput(e.target.value)}
              placeholder={
                entryMode === 'monthly'
                  ? 'Enter monthly commission (e.g. 5000)'
                  : 'Enter commission in ₹ (e.g. 300)'
              }
              className="font-mono-num mt-0.5 w-full bg-transparent text-2xl font-extrabold text-teal-900 placeholder:font-sans placeholder:text-sm placeholder:font-medium placeholder:text-teal-700/50 focus:outline-none dark:text-teal-200"
            />
          </label>

          {/* Save Rate as Staff Default Option */}
          {rateDiffersFromDefault && (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200">
              <input
                type="checkbox"
                checked={saveRateAsDefault}
                onChange={(e) => setSaveRateAsDefault(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-teal-600"
              />
              <span>
                Set <strong>{rateVal}%</strong> as default rate for{' '}
                {selectedStaff.name}
              </span>
            </label>
          )}

          {/* Optional Note */}
          <label className="block rounded-2xl border border-slate-200 bg-white px-3.5 py-2 focus-within:border-teal-500 dark:border-slate-700 dark:bg-slate-800/70">
            <span className="block text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
              {entryMode === 'monthly'
                ? 'Month Summary Note (Optional)'
                : 'Sale / Item Note (Optional)'}
            </span>
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={
                entryMode === 'monthly'
                  ? 'e.g. Dec full month counter sale'
                  : 'e.g. 3 sarees, 2 mobiles, counter sale'
              }
              className="mt-0.5 w-full bg-transparent text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none dark:text-white"
            />
          </label>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
          {hasExisting && (
            <button
              type="button"
              onClick={handleClear}
              className="touch-manipulation flex h-11 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <Trash2 className="h-4 w-4" />
              <span>Clear</span>
            </button>
          )}
          <button
            type="submit"
            disabled={!canSubmit}
            className="touch-manipulation flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 text-sm font-bold text-white shadow-sm transition-all hover:bg-teal-700 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Check className="h-4 w-4" />
            <span>
              {commVal > 0
                ? entryMode === 'monthly'
                  ? `Save Monthly ${formatRs(commVal)}`
                  : `Save Day ${formatRs(commVal)}`
                : salesVal > 0
                  ? `Save Sales ${formatRs(salesVal)}`
                  : 'Save Commission'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
