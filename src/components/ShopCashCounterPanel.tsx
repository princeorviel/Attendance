import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  History,
  Minus,
  Moon,
  Plus,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  Account,
  CashCounterQuickEntry,
  CashCounterQuickEntryType,
  CashDenominationMap,
  ShopCashCounterDay,
  ShopExpenseAccount,
} from '../types';
import { MONTH_NAMES, formatRs } from '../utils/hazri';
import {
  INDIAN_CASH_DENOMINATIONS,
  computeAutoDailyCashOutflows,
  computeCashCounterSummary,
  computeDenominationsTotal,
  formatDenominationsSummary,
  sanitizeDenominations,
} from '../utils/cashCounterService';

interface ShopCashCounterPanelProps {
  records: Record<string, ShopCashCounterDay>;
  shopExpenses: ShopExpenseAccount[];
  staffAccounts: Account[];
  activeShopName?: string;
  tradeTypeLabel?: string;
  isRetailShop?: boolean;
  todayKey: string;
  activeDate: string;
  onChangeActiveDate: (dateKey: string) => void;
  readOnly?: boolean;
  onSaveDay: (day: ShopCashCounterDay) => void;
  onToast: (msg: string) => void;
}

type ActiveSheet =
  | null
  | 'opening'
  | 'closing'
  | 'adjust'
  | 'auto'
  | 'history';

const QUICK_AMOUNT_CHIPS = [100, 500, 1000, 2000, 5000] as const;

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return dateKey;
  }
  const d = new Date(parts[0], parts[1] - 1, parts[2] + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateShort(dateKey: string, todayKey: string): string {
  if (!dateKey) return 'Undated';
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const d = Number(parts[2]);
  const m = Number(parts[1]) - 1;
  const y = Number(parts[0]);
  const mon = MONTH_NAMES[m]?.slice(0, 3) || parts[1];
  if (dateKey === todayKey) return `Today, ${d} ${mon}`;
  if (dateKey === shiftDateKey(todayKey, -1)) return `Yesterday, ${d} ${mon}`;
  return `${d} ${mon} ${y}`;
}

function formatEntryTime(ts?: number): string {
  if (!ts || !Number.isFinite(ts)) return '';
  try {
    return new Date(ts).toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
}

function getEntryTypeMeta(type: CashCounterQuickEntryType): {
  label: string;
  sign: string;
  colorClass: string;
  ctaClass: string;
  placeholder: string;
  presets: string[];
} {
  switch (type) {
    case 'cash_sale':
      return {
        label: 'Cash Sale',
        sign: '+',
        colorClass: 'text-emerald-700 dark:text-emerald-400',
        ctaClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
        placeholder: 'e.g. Counter sale, Customer bill',
        presets: ['Counter Sale', 'Morning Batch', 'Evening Batch', 'Bill Payment'],
      };
    case 'upi_sale':
      return {
        label: 'UPI / Online',
        sign: '+',
        colorClass: 'text-indigo-700 dark:text-indigo-400',
        ctaClass: 'bg-indigo-600 hover:bg-indigo-700 text-white',
        placeholder: 'e.g. PhonePe, GPay, Paytm QR',
        presets: ['PhonePe / GPay', 'Paytm QR', 'Card Swipe', 'Online Transfer'],
      };
    case 'cash_in':
      return {
        label: 'Cash In',
        sign: '+',
        colorClass: 'text-teal-700 dark:text-teal-400',
        ctaClass: 'bg-teal-600 hover:bg-teal-700 text-white',
        placeholder: 'e.g. Change / Chhutta from home',
        presets: ['Chhutta / Change', 'Owner Cash Added', 'Udhar Received'],
      };
    case 'cash_out':
      return {
        label: 'Cash Out',
        sign: '−',
        colorClass: 'text-amber-700 dark:text-amber-400',
        ctaClass: 'bg-amber-600 hover:bg-amber-700 text-white',
        placeholder: 'e.g. Owner drawing, Bank deposit',
        presets: ['Owner Drawing', 'Bank Deposit', 'Supplier Cash', 'Tea / Misc'],
      };
  }
}

interface BottomSheetModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

const BottomSheetModal: React.FC<BottomSheetModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-[120] flex items-end justify-center bg-slate-950/50 backdrop-blur-[3px] sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-slate-200/80 bg-white shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Drag Handle Affordance (Mobile) */}
        <div className="flex justify-center pt-2.5 sm:hidden">
          <span className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 pt-3.5 pb-3 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="font-display truncate text-base font-extrabold text-slate-900 dark:text-white">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="touch-manipulation flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 active:scale-95 dark:bg-slate-800 dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {/* Pinned Footer */}
        {footer && (
          <div className="border-t border-slate-100 bg-white/95 px-5 py-3.5 pb-safe dark:border-slate-800 dark:bg-slate-900/95">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

export const ShopCashCounterPanel: React.FC<ShopCashCounterPanelProps> = ({
  records,
  shopExpenses,
  staffAccounts,
  activeShopName,
  isRetailShop = false,
  todayKey,
  activeDate,
  onChangeActiveDate,
  readOnly,
  onSaveDay,
  onToast,
}) => {
  const existingRecord = records[activeDate] || null;

  // Most recent prior day's closing cash for 1-tap carry-forward into Morning Opening
  const prevClosingSuggestion = useMemo(() => {
    const priorKeys = Object.keys(records)
      .filter((k) => k < activeDate)
      .sort((a, b) => b.localeCompare(a));
    if (priorKeys.length === 0) return null;
    const prevKey = priorKeys[0];
    const prevRec = records[prevKey];
    if (!prevRec) return null;
    const prevAuto = computeAutoDailyCashOutflows(
      prevKey,
      shopExpenses,
      staffAccounts
    );
    const prevCalc = computeCashCounterSummary(prevRec, prevAuto);
    const closing =
      prevRec.countedCash !== undefined
        ? prevRec.countedCash
        : Math.max(0, prevCalc.expectedClosing);
    const prevClosingNotes = sanitizeDenominations(
      prevRec.closingDenominations
    );
    return {
      dateKey: prevKey,
      amount: Math.max(0, Math.round(closing * 100) / 100),
      denominations:
        Object.keys(prevClosingNotes).length > 0 ? prevClosingNotes : undefined,
    };
  }, [records, activeDate, shopExpenses, staffAccounts]);

  // Core daily fields
  const [openingStr, setOpeningStr] = useState<string>('');
  const [cashSalesStr, setCashSalesStr] = useState<string>('');
  const [upiSalesStr, setUpiSalesStr] = useState<string>('');
  const [cashInStr, setCashInStr] = useState<string>('');
  const [cashOutStr, setCashOutStr] = useState<string>('');
  const [countedStr, setCountedStr] = useState<string>('');
  const [noteStr, setNoteStr] = useState<string>('');
  const [includeShopExpenses, setIncludeShopExpenses] = useState<boolean>(true);
  const [includeStaffPayouts, setIncludeStaffPayouts] = useState<boolean>(true);
  const [openingDenoms, setOpeningDenoms] = useState<CashDenominationMap>({});
  const [closingDenoms, setClosingDenoms] = useState<CashDenominationMap>({});

  // Pop-up sheet states
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [quickType, setQuickType] = useState<CashCounterQuickEntryType | null>(
    null
  );
  const [quickAmt, setQuickAmt] = useState<string>('');
  const [quickNote, setQuickNote] = useState<string>('');
  const [quickErr, setQuickErr] = useState<string>('');

  // Sync draft state when date or record changes
  useEffect(() => {
    if (existingRecord) {
      setOpeningStr(
        existingRecord.openingCash > 0 ? String(existingRecord.openingCash) : ''
      );
      setCashSalesStr(
        existingRecord.cashSales > 0 ? String(existingRecord.cashSales) : ''
      );
      setUpiSalesStr(
        existingRecord.upiSales > 0 ? String(existingRecord.upiSales) : ''
      );
      setCashInStr(
        existingRecord.cashIn > 0 ? String(existingRecord.cashIn) : ''
      );
      setCashOutStr(
        existingRecord.cashOut > 0 ? String(existingRecord.cashOut) : ''
      );
      setCountedStr(
        existingRecord.countedCash !== undefined
          ? String(existingRecord.countedCash)
          : ''
      );
      setNoteStr(existingRecord.note || '');
      setIncludeShopExpenses(existingRecord.includeShopExpenses);
      setIncludeStaffPayouts(existingRecord.includeStaffPayouts);
      setOpeningDenoms(
        sanitizeDenominations(existingRecord.openingDenominations)
      );
      setClosingDenoms(
        sanitizeDenominations(existingRecord.closingDenominations)
      );
    } else {
      setOpeningStr(
        prevClosingSuggestion && prevClosingSuggestion.amount > 0
          ? String(prevClosingSuggestion.amount)
          : ''
      );
      setCashSalesStr('');
      setUpiSalesStr('');
      setCashInStr('');
      setCashOutStr('');
      setCountedStr('');
      setNoteStr('');
      setIncludeShopExpenses(true);
      setIncludeStaffPayouts(true);
      setOpeningDenoms(
        prevClosingSuggestion?.denominations
          ? { ...prevClosingSuggestion.denominations }
          : {}
      );
      setClosingDenoms({});
    }
    setActiveSheet(null);
    setQuickType(null);
  }, [activeDate, existingRecord, prevClosingSuggestion?.dateKey]);

  const autoOutflows = useMemo(
    () =>
      computeAutoDailyCashOutflows(activeDate, shopExpenses, staffAccounts),
    [activeDate, shopExpenses, staffAccounts]
  );

  const parseNum = (s: string) => {
    const n = Number(s);
    return Number.isFinite(n) && n > 0
      ? Math.min(100000000, Math.round(n * 100) / 100)
      : 0;
  };

  const openingDenomStats = useMemo(
    () => computeDenominationsTotal(openingDenoms),
    [openingDenoms]
  );
  const closingDenomStats = useMemo(
    () => computeDenominationsTotal(closingDenoms),
    [closingDenoms]
  );
  const openingDenomSummary = useMemo(
    () => formatDenominationsSummary(openingDenoms),
    [openingDenoms]
  );
  const closingDenomSummary = useMemo(
    () => formatDenominationsSummary(closingDenoms),
    [closingDenoms]
  );

  const handleDenomCountChange = (
    target: 'opening' | 'closing',
    denom: number,
    rawCount: number
  ) => {
    const count = Math.max(0, Math.min(100000, Math.floor(rawCount || 0)));
    const key = String(denom);
    if (target === 'opening') {
      setOpeningDenoms((prev) => {
        const next = { ...prev };
        if (count > 0) next[key] = count;
        else delete next[key];
        const { total } = computeDenominationsTotal(next);
        setOpeningStr(total > 0 ? String(total) : '');
        return next;
      });
    } else {
      setClosingDenoms((prev) => {
        const next = { ...prev };
        if (count > 0) next[key] = count;
        else delete next[key];
        const { total } = computeDenominationsTotal(next);
        setCountedStr(total > 0 ? String(total) : '');
        return next;
      });
    }
  };

  const handleClearDenoms = (target: 'opening' | 'closing') => {
    if (target === 'opening') {
      setOpeningDenoms({});
      setOpeningStr('');
    } else {
      setClosingDenoms({});
      setCountedStr('');
    }
  };

  const draftDay: ShopCashCounterDay = useMemo(() => {
    const hasCounted =
      countedStr.trim() !== '' &&
      Number.isFinite(Number(countedStr)) &&
      Number(countedStr) >= 0;
    const now = Date.now();
    const cleanOpeningDenoms = sanitizeDenominations(openingDenoms);
    const cleanClosingDenoms = sanitizeDenominations(closingDenoms);
    return {
      dateKey: activeDate,
      openingCash: parseNum(openingStr),
      cashSales: parseNum(cashSalesStr),
      upiSales: parseNum(upiSalesStr),
      cashIn: parseNum(cashInStr),
      cashOut: parseNum(cashOutStr),
      includeShopExpenses,
      includeStaffPayouts,
      ...(hasCounted
        ? {
            countedCash: Math.min(
              100000000,
              Math.max(0, Math.round(Number(countedStr) * 100) / 100)
            ),
          }
        : {}),
      ...(Object.keys(cleanOpeningDenoms).length > 0
        ? { openingDenominations: cleanOpeningDenoms }
        : {}),
      ...(Object.keys(cleanClosingDenoms).length > 0
        ? { closingDenominations: cleanClosingDenoms }
        : {}),
      entries: existingRecord?.entries || [],
      ...(noteStr.trim() ? { note: noteStr.trim().slice(0, 250) } : {}),
      createdAt: existingRecord?.createdAt || now,
      updatedAt: now,
    };
  }, [
    activeDate,
    openingStr,
    cashSalesStr,
    upiSalesStr,
    cashInStr,
    cashOutStr,
    includeShopExpenses,
    includeStaffPayouts,
    countedStr,
    openingDenoms,
    closingDenoms,
    noteStr,
    existingRecord,
  ]);

  const computed = useMemo(
    () => computeCashCounterSummary(draftDay, autoOutflows),
    [draftDay, autoOutflows]
  );

  const persistDraftDay = (toastText: string) => {
    if (readOnly) return;
    onSaveDay({
      ...draftDay,
      updatedAt: Date.now(),
    });
    setActiveSheet(null);
    onToast(toastText);
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !quickType) return;
    const amt = parseNum(quickAmt);
    if (amt <= 0) {
      setQuickErr('Enter an amount greater than ₹0.');
      return;
    }

    const newEntry: CashCounterQuickEntry = {
      id: Date.now(),
      type: quickType,
      amount: amt,
      ...(quickNote.trim() ? { note: quickNote.trim().slice(0, 120) } : {}),
      ts: Date.now(),
    };

    const nextEntries = [newEntry, ...(draftDay.entries || [])].slice(0, 200);
    const nextDay: ShopCashCounterDay = {
      ...draftDay,
      cashSales:
        quickType === 'cash_sale'
          ? Math.round((draftDay.cashSales + amt) * 100) / 100
          : draftDay.cashSales,
      upiSales:
        quickType === 'upi_sale'
          ? Math.round((draftDay.upiSales + amt) * 100) / 100
          : draftDay.upiSales,
      cashIn:
        quickType === 'cash_in'
          ? Math.round((draftDay.cashIn + amt) * 100) / 100
          : draftDay.cashIn,
      cashOut:
        quickType === 'cash_out'
          ? Math.round((draftDay.cashOut + amt) * 100) / 100
          : draftDay.cashOut,
      entries: nextEntries,
      updatedAt: Date.now(),
    };

    onSaveDay(nextDay);
    const meta = getEntryTypeMeta(quickType);
    setQuickType(null);
    setQuickAmt('');
    setQuickNote('');
    setQuickErr('');
    onToast(`${meta.label} ${formatRs(amt)} added`);
  };

  const handleDeleteQuickEntry = (entry: CashCounterQuickEntry) => {
    if (readOnly) return;
    const nextEntries = (draftDay.entries || []).filter(
      (x) => x.id !== entry.id
    );
    const nextDay: ShopCashCounterDay = {
      ...draftDay,
      cashSales:
        entry.type === 'cash_sale'
          ? Math.max(0, Math.round((draftDay.cashSales - entry.amount) * 100) / 100)
          : draftDay.cashSales,
      upiSales:
        entry.type === 'upi_sale'
          ? Math.max(0, Math.round((draftDay.upiSales - entry.amount) * 100) / 100)
          : draftDay.upiSales,
      cashIn:
        entry.type === 'cash_in'
          ? Math.max(0, Math.round((draftDay.cashIn - entry.amount) * 100) / 100)
          : draftDay.cashIn,
      cashOut:
        entry.type === 'cash_out'
          ? Math.max(0, Math.round((draftDay.cashOut - entry.amount) * 100) / 100)
          : draftDay.cashOut,
      entries: nextEntries,
      updatedAt: Date.now(),
    };
    onSaveDay(nextDay);
    onToast('Entry removed');
  };

  const handleCopySummary = async () => {
    const title = activeShopName
      ? `${activeShopName} — Daily Galla Closing`
      : 'Daily Galla Closing';
    const lines = [
      `${title} (${formatDateShort(activeDate, todayKey)})`,
      `Opening Cash: ${formatRs(draftDay.openingCash)}`,
      ...(openingDenomSummary ? [`  Notes: ${openingDenomSummary}`] : []),
      `Cash Sales: +${formatRs(draftDay.cashSales)}`,
      ...(draftDay.upiSales > 0
        ? [`UPI / Online Sales: ${formatRs(draftDay.upiSales)}`]
        : []),
      `Total Day Sales: ${formatRs(computed.totalSales)}`,
      ...(draftDay.cashIn > 0
        ? [`Extra Cash In: +${formatRs(draftDay.cashIn)}`]
        : []),
      ...(computed.effectiveShopOut > 0
        ? [`Shop & Transport Cash Out: -${formatRs(computed.effectiveShopOut)}`]
        : []),
      ...(computed.effectiveStaffOut > 0
        ? [`Staff Advance/Pay/TA Out: -${formatRs(computed.effectiveStaffOut)}`]
        : []),
      ...(draftDay.cashOut > 0
        ? [`Drawing / Bank / Cash Out: -${formatRs(draftDay.cashOut)}`]
        : []),
      `Expected Closing Cash: ${formatRs(computed.expectedClosing)}`,
      ...(computed.countedCash !== undefined
        ? [
            `Actual Counted Cash: ${formatRs(computed.countedCash)} (${
              computed.difference === 0
                ? 'Matched'
                : (computed.difference || 0) > 0
                  ? `Excess +${formatRs(computed.difference || 0)}`
                  : `Short -${formatRs(Math.abs(computed.difference || 0))}`
            })`,
            ...(closingDenomSummary ? [`  Notes: ${closingDenomSummary}`] : []),
          ]
        : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onToast('Galla summary copied');
    } catch {
      onToast('Could not copy summary');
    }
  };

  const recentHistory = useMemo(() => {
    return Object.values(records)
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
      .slice(0, 30)
      .map((rec) => {
        const auto = computeAutoDailyCashOutflows(
          rec.dateKey,
          shopExpenses,
          staffAccounts
        );
        const calc = computeCashCounterSummary(rec, auto);
        return { rec, calc };
      });
  }, [records, shopExpenses, staffAccounts]);

  const historyTotals = useMemo(() => {
    return recentHistory.reduce(
      (acc, item) => ({
        cashSales: acc.cashSales + item.rec.cashSales,
        upiSales: acc.upiSales + item.rec.upiSales,
      }),
      { cashSales: 0, upiSales: 0 }
    );
  }, [recentHistory]);

  const quickEntries = draftDay.entries || [];
  const totalAutoOutflow =
    (includeShopExpenses ? autoOutflows.shopTotal : 0) +
    (includeStaffPayouts ? autoOutflows.staffTotal : 0);
  const autoItemsCount =
    autoOutflows.shopItems.length + autoOutflows.staffItems.length;

  const openQuickSheet = (type: CashCounterQuickEntryType) => {
    setQuickType(type);
    setQuickAmt('');
    setQuickNote('');
    setQuickErr('');
  };

  const renderDenominationCounter = (target: 'opening' | 'closing') => {
    const activeMap = target === 'opening' ? openingDenoms : closingDenoms;
    const stats = target === 'opening' ? openingDenomStats : closingDenomStats;
    return (
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
            Notes &amp; Coins Breakdown
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono-num text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
              {stats.totalNotes} pcs · {formatRs(stats.total)}
            </span>
            {!readOnly && stats.totalNotes > 0 && (
              <button
                type="button"
                onClick={() => handleClearDenoms(target)}
                className="text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/90 bg-slate-50/70 px-3 py-1 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/50">
          {INDIAN_CASH_DENOMINATIONS.map((denom) => {
            const count = activeMap[String(denom)] || 0;
            const rowTotal = denom * count;
            const isCoin = denom <= 5;
            return (
              <div
                key={denom}
                className="flex items-center justify-between gap-2 py-2"
              >
                <div className="flex min-w-[78px] items-center gap-1.5">
                  <span
                    className={`font-mono-num inline-flex min-w-[52px] items-center justify-center rounded-lg px-2 py-1 text-xs font-extrabold tabular-nums ${
                      count > 0
                        ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200'
                        : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    ₹{denom}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">
                    {isCoin ? 'coin' : '×'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={readOnly || count <= 0}
                    aria-label={`Decrease ₹${denom}`}
                    onClick={() =>
                      handleDenomCountChange(target, denom, count - 1)
                    }
                    className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 active:scale-95 disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    max="100000"
                    disabled={readOnly}
                    placeholder="0"
                    value={count > 0 ? String(count) : ''}
                    onChange={(e) =>
                      handleDenomCountChange(
                        target,
                        denom,
                        Number(e.target.value)
                      )
                    }
                    aria-label={`Count of ₹${denom}`}
                    className="font-mono-num h-9 w-16 rounded-xl border border-slate-200 bg-white px-2 text-center text-sm font-extrabold text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={readOnly}
                    aria-label={`Increase ₹${denom}`}
                    onClick={() =>
                      handleDenomCountChange(target, denom, count + 1)
                    }
                    className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 active:scale-95 disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div
                  className={`font-mono-num min-w-[74px] text-right text-xs font-extrabold tabular-nums ${
                    rowTotal > 0
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-300 dark:text-slate-600'
                  }`}
                >
                  {rowTotal > 0 ? formatRs(rowTotal) : '₹0'}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3.5 pb-6">
      {/* 1. Minimalist Date Navigator & Share Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeActiveDate(shiftDateKey(activeDate, -1))}
            aria-label="Previous day"
            className="touch-manipulation flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200/90 bg-white text-slate-700 transition-colors hover:bg-slate-50 active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <label className="relative touch-manipulation inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white px-3.5 text-sm font-bold text-slate-900 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-white">
            <CalendarDays className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="whitespace-nowrap">
              {formatDateShort(activeDate, todayKey)}
            </span>
            <input
              type="date"
              value={activeDate}
              onChange={(e) => {
                if (e.target.value) onChangeActiveDate(e.target.value);
              }}
              aria-label="Select galla date"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0"
            />
          </label>

          <button
            type="button"
            onClick={() => onChangeActiveDate(shiftDateKey(activeDate, 1))}
            aria-label="Next day"
            className="touch-manipulation flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200/90 bg-white text-slate-700 transition-colors hover:bg-slate-50 active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {activeDate !== todayKey && (
            <button
              type="button"
              onClick={() => onChangeActiveDate(todayKey)}
              className="touch-manipulation inline-flex min-h-[44px] items-center rounded-2xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold whitespace-nowrap text-emerald-700 transition-colors hover:bg-emerald-100 active:scale-95 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              Today
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopySummary()}
            aria-label="Share galla summary"
            className="touch-manipulation inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white px-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 active:scale-95 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Share</span>
          </button>
        </div>
      </div>

      {/* 2. Signature Cash Galla Hero Card (Single Focal Anchor) */}
      <section
        className={
          isRetailShop
            ? 'rounded-3xl border border-emerald-200/90 bg-gradient-to-b from-emerald-50/80 via-white to-white p-5 shadow-xs dark:border-emerald-800/70 dark:from-emerald-950/35 dark:via-slate-900 dark:to-slate-900'
            : 'rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900'
        }
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="font-bold text-emerald-700 dark:text-emerald-400">
                Cash Galla
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">Expected in Drawer</span>
            </div>
            <div
              className={`font-mono-num mt-1.5 text-[36px] leading-none font-extrabold tracking-tight tabular-nums ${
                computed.expectedClosing < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {formatRs(computed.expectedClosing)}
            </div>
          </div>

          <div className="shrink-0 text-right">
            {computed.difference !== null ? (
              <button
                type="button"
                onClick={() => setActiveSheet('closing')}
                className={`touch-manipulation inline-flex items-center gap-1 text-xs font-extrabold ${
                  computed.difference === 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : computed.difference < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {computed.difference === 0 ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Matched</span>
                  </>
                ) : computed.difference < 0 ? (
                  <>
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span className="font-mono-num tabular-nums">
                      Short {formatRs(Math.abs(computed.difference))}
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span className="font-mono-num tabular-nums">
                      Excess +{formatRs(computed.difference)}
                    </span>
                  </>
                )}
              </button>
            ) : (
              <div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Day Sale
                </div>
                <div className="font-mono-num mt-0.5 text-base font-extrabold text-indigo-700 tabular-nums dark:text-indigo-300">
                  {formatRs(computed.totalSales)}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Hairline-Divided 4-Metric Cash Strip */}
        <div className="mt-5 grid grid-cols-4 divide-x divide-slate-200/80 border-t border-slate-200/80 pt-3.5 text-center dark:divide-slate-800 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveSheet('opening')}
            className="touch-manipulation px-1 text-center transition-opacity hover:opacity-80"
          >
            <div className="font-mono-num truncate text-[13.5px] font-extrabold text-slate-900 tabular-nums dark:text-white">
              {formatRs(draftDay.openingCash)}
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Opening
            </div>
          </button>
          <div className="px-1">
            <div className="font-mono-num truncate text-[13.5px] font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
              +{formatRs(computed.totalCashIn)}
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Cash In
            </div>
          </div>
          <div className="px-1">
            <div className="font-mono-num truncate text-[13.5px] font-extrabold text-rose-600 tabular-nums dark:text-rose-400">
              −{formatRs(computed.totalCashOut)}
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Cash Out
            </div>
          </div>
          <div className="px-1">
            <div className="font-mono-num truncate text-[13.5px] font-extrabold text-indigo-600 tabular-nums dark:text-indigo-400">
              {formatRs(draftDay.upiSales)}
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              UPI Sale
            </div>
          </div>
        </div>

        {/* 1-Tap Quick Entry Actions (Open Smooth Bottom-Sheet Pop-up) */}
        {!readOnly && (
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => openQuickSheet('cash_sale')}
              className="touch-manipulation flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-3 text-xs font-bold whitespace-nowrap text-white shadow-xs transition-all hover:bg-emerald-700 active:scale-[0.98]"
            >
              <Banknote className="h-4 w-4 shrink-0" />
              <span>+ Cash Sale</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickSheet('upi_sale')}
              className="touch-manipulation flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-indigo-600 px-3 text-xs font-bold whitespace-nowrap text-white shadow-xs transition-all hover:bg-indigo-700 active:scale-[0.98]"
            >
              <Smartphone className="h-4 w-4 shrink-0" />
              <span>+ UPI Sale</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickSheet('cash_in')}
              className="touch-manipulation flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 text-xs font-bold whitespace-nowrap text-teal-700 transition-colors hover:bg-teal-50 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-teal-300"
            >
              <ArrowDownLeft className="h-4 w-4 shrink-0" />
              <span>+ Cash In</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickSheet('cash_out')}
              className="touch-manipulation flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 text-xs font-bold whitespace-nowrap text-amber-800 transition-colors hover:bg-amber-50 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300"
            >
              <ArrowUpRight className="h-4 w-4 shrink-0" />
              <span>− Cash Out</span>
            </button>
          </div>
        )}
      </section>

      {/* 3. Morning Opening & Night Tally — Clean 2-Card Pop-up Triggers */}
      <div className="grid grid-cols-2 gap-2.5">
        {/* Morning Opening Card */}
        <button
          type="button"
          onClick={() => setActiveSheet('opening')}
          className="touch-manipulation flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-all hover:border-emerald-300 active:scale-[0.985] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-700"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
              <Sun className="h-4.5 w-4.5" />
            </span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-3">
            <div className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">
              Morning Opening
            </div>
            <div className="font-mono-num mt-0.5 truncate text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
              {draftDay.openingCash > 0
                ? formatRs(draftDay.openingCash)
                : 'Set Cash'}
            </div>
            <div className="mt-0.5 truncate text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              {openingDenomStats.totalNotes > 0
                ? `${openingDenomStats.totalNotes} notes saved`
                : prevClosingSuggestion &&
                    prevClosingSuggestion.amount > 0 &&
                    draftDay.openingCash === 0
                  ? `Prev ${formatRs(prevClosingSuggestion.amount)}`
                  : 'Add cash & notes'}
            </div>
          </div>
        </button>

        {/* Night Closing & Tally Card */}
        <button
          type="button"
          onClick={() => setActiveSheet('closing')}
          className="touch-manipulation flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-all hover:border-indigo-300 active:scale-[0.985] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
              <Moon className="h-4.5 w-4.5" />
            </span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-3">
            <div className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">
              Night Tally
            </div>
            <div className="font-mono-num mt-0.5 truncate text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
              {computed.countedCash !== undefined
                ? formatRs(computed.countedCash)
                : 'Count Cash'}
            </div>
            <div
              className={`mt-0.5 truncate text-[11px] font-semibold ${
                computed.difference === null
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : computed.difference === 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : computed.difference < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {computed.difference === null
                ? 'Match drawer & notes'
                : computed.difference === 0
                  ? 'Drawer matched'
                  : computed.difference < 0
                    ? `Short ${formatRs(Math.abs(computed.difference))}`
                    : `Excess +${formatRs(computed.difference)}`}
            </div>
          </div>
        </button>
      </div>

      {/* 4. Today's Cash Activity Feed */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <div className="text-xs font-bold text-slate-900 dark:text-white">
            Today&apos;s Entries
            {quickEntries.length > 0 && (
              <span className="ml-1.5 font-mono-num font-semibold text-slate-400 tabular-nums">
                ({quickEntries.length})
              </span>
            )}
          </div>
          {!readOnly && (
            <button
              type="button"
              onClick={() => setActiveSheet('adjust')}
              className="touch-manipulation inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Edit Totals</span>
            </button>
          )}
        </div>

        {quickEntries.length === 0 ? (
          <div className="border-t border-slate-100 px-4 py-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            No counter entries yet · Tap <span className="font-semibold text-slate-700 dark:text-slate-200">+ Cash Sale</span> or{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">+ UPI Sale</span> above
          </div>
        ) : (
          <div className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
            {quickEntries.map((entry) => {
              const meta = getEntryTypeMeta(entry.type);
              const timeStr = formatEntryTime(entry.ts);
              return (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className={`font-bold ${meta.colorClass}`}>
                        {meta.label}
                      </span>
                      {entry.note && (
                        <>
                          <span
                            aria-hidden="true"
                            className="text-slate-300 dark:text-slate-600"
                          >
                            ·
                          </span>
                          <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                            {entry.note}
                          </span>
                        </>
                      )}
                    </div>
                    {timeStr && (
                      <div className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
                        {timeStr}
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`font-mono-num text-sm font-extrabold tabular-nums ${meta.colorClass}`}
                    >
                      {meta.sign}
                      {formatRs(entry.amount)}
                    </span>
                    {!readOnly && (
                      <button
                        type="button"
                        aria-label="Delete entry"
                        onClick={() => handleDeleteQuickEntry(entry)}
                        className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Clean Grouped Utility Rows (Auto Cash Outflows + Galla History) */}
      <section className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/90 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setActiveSheet('auto')}
          className="touch-manipulation flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50/80 active:bg-slate-100/60 dark:hover:bg-slate-800/50"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
              <Wallet className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                Auto Cash Outflows
              </div>
              <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {autoItemsCount === 0
                  ? 'Shop expenses & staff payouts · None today'
                  : `${autoItemsCount} synced payout${autoItemsCount > 1 ? 's' : ''} today`}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span
              className={`font-mono-num text-xs font-extrabold tabular-nums ${
                totalAutoOutflow > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-400'
              }`}
            >
              −{formatRs(totalAutoOutflow)}
            </span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveSheet('history')}
          className="touch-manipulation flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50/80 active:bg-slate-100/60 dark:hover:bg-slate-800/50"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              <History className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                Galla History
              </div>
              <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {recentHistory.length === 0
                  ? 'Past daily closing records appear here'
                  : `${recentHistory.length} saved day${recentHistory.length > 1 ? 's' : ''} · View & jump to date`}
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
        </button>
      </section>

      {/* ==================== POP-UP A: QUICK ENTRY BOTTOM SHEET ==================== */}
      {quickType && (
        <BottomSheetModal
          open={Boolean(quickType)}
          onClose={() => setQuickType(null)}
          title={`Add ${getEntryTypeMeta(quickType).label}`}
          subtitle={formatDateShort(activeDate, todayKey)}
          footer={
            <button
              type="button"
              onClick={handleQuickAddSubmit}
              className={`touch-manipulation flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-2xl text-sm font-extrabold shadow-sm transition-transform active:scale-[0.98] ${getEntryTypeMeta(quickType).ctaClass}`}
            >
              <Plus className="h-4 w-4" />
              <span>Save {getEntryTypeMeta(quickType).label}</span>
            </button>
          }
        >
          <form onSubmit={handleQuickAddSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Amount (₹)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="1"
                autoFocus
                placeholder="₹ 0"
                value={quickAmt}
                onChange={(e) => {
                  setQuickAmt(e.target.value);
                  setQuickErr('');
                }}
                className="font-mono-num min-h-[54px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-2xl font-extrabold text-slate-900 tabular-nums focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              {/* Quick-Add Amount Chips */}
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {QUICK_AMOUNT_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      const next = parseNum(quickAmt) + chip;
                      setQuickAmt(String(next));
                      setQuickErr('');
                    }}
                    className="touch-manipulation rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-mono-num text-xs font-bold text-slate-700 tabular-nums transition-colors hover:bg-slate-50 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    +₹{chip.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Note (Optional)
              </label>
              <input
                type="text"
                maxLength={120}
                placeholder={getEntryTypeMeta(quickType).placeholder}
                value={quickNote}
                onChange={(e) => setQuickNote(e.target.value)}
                className="min-h-[46px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {getEntryTypeMeta(quickType).presets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setQuickNote(preset)}
                    className={`touch-manipulation rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      quickNote === preset
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {quickErr && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {quickErr}
              </p>
            )}
          </form>
        </BottomSheetModal>
      )}

      {/* ==================== POP-UP B: MORNING OPENING & NOTES ==================== */}
      <BottomSheetModal
        open={activeSheet === 'opening'}
        onClose={() => setActiveSheet(null)}
        title="Morning Opening Cash"
        subtitle={formatDateShort(activeDate, todayKey)}
        footer={
          !readOnly ? (
            <button
              type="button"
              onClick={() =>
                persistDraftDay(
                  `Morning Opening ${formatRs(draftDay.openingCash)} saved`
                )
              }
              className="touch-manipulation flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-emerald-700 active:scale-[0.98]"
            >
              <Check className="h-4 w-4" />
              <span>Save Morning Opening</span>
            </button>
          ) : undefined
        }
      >
        {prevClosingSuggestion &&
          prevClosingSuggestion.amount > 0 &&
          !readOnly && (
            <button
              type="button"
              onClick={() => {
                setOpeningStr(String(prevClosingSuggestion.amount));
                if (prevClosingSuggestion.denominations) {
                  setOpeningDenoms({ ...prevClosingSuggestion.denominations });
                }
              }}
              className="touch-manipulation mb-4 flex w-full items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-left transition-colors hover:bg-emerald-100/80 dark:border-emerald-900 dark:bg-emerald-950/40"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  Carry Forward Yesterday&apos;s Closing
                </div>
                <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80">
                  Tap to fill {formatRs(prevClosingSuggestion.amount)}
                  {prevClosingSuggestion.denominations ? ' + note counts' : ''}
                </div>
              </div>
              <span className="font-mono-num shrink-0 text-sm font-extrabold text-emerald-700 tabular-nums dark:text-emerald-300">
                {formatRs(prevClosingSuggestion.amount)}
              </span>
            </button>
          )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
            Total Opening Cash (₹)
          </label>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            disabled={readOnly}
            placeholder="₹ 0"
            value={openingStr}
            onChange={(e) => setOpeningStr(e.target.value)}
            className="font-mono-num min-h-[52px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-2xl font-extrabold text-slate-900 tabular-nums focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>

        {renderDenominationCounter('opening')}
      </BottomSheetModal>

      {/* ==================== POP-UP C: NIGHT TALLY & CLOSING ==================== */}
      <BottomSheetModal
        open={activeSheet === 'closing'}
        onClose={() => setActiveSheet(null)}
        title="Night Cash Tally & Closing"
        subtitle={formatDateShort(activeDate, todayKey)}
        footer={
          !readOnly ? (
            <button
              type="button"
              onClick={() =>
                persistDraftDay(
                  `Night Closing saved for ${formatDateShort(activeDate, todayKey)}`
                )
              }
              className="touch-manipulation flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-2xl bg-indigo-600 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-indigo-700 active:scale-[0.98]"
            >
              <Check className="h-4 w-4" />
              <span>Save Night Closing</span>
            </button>
          ) : undefined
        }
      >
        {/* Live Expected vs Counted Reconciliation Strip */}
        <div className="mb-4 grid grid-cols-3 divide-x divide-slate-200/80 rounded-2xl border border-slate-200/80 bg-slate-50/80 py-3 text-center dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="px-2">
            <div className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
              Expected
            </div>
            <div className="font-mono-num mt-0.5 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
              {formatRs(computed.expectedClosing)}
            </div>
          </div>
          <div className="px-2">
            <div className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
              Counted
            </div>
            <div className="font-mono-num mt-0.5 text-sm font-extrabold text-indigo-700 tabular-nums dark:text-indigo-300">
              {computed.countedCash !== undefined
                ? formatRs(computed.countedCash)
                : '—'}
            </div>
          </div>
          <div className="px-2">
            <div className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
              Status
            </div>
            <div
              className={`font-mono-num mt-0.5 text-xs font-extrabold tabular-nums ${
                computed.difference === null
                  ? 'text-slate-400'
                  : computed.difference === 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : computed.difference < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {computed.difference === null
                ? 'Pending'
                : computed.difference === 0
                  ? 'Matched'
                  : computed.difference < 0
                    ? `-${formatRs(Math.abs(computed.difference))}`
                    : `+${formatRs(computed.difference)}`}
            </div>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Physical Cash Counted (₹)
            </label>
            {!readOnly && computed.expectedClosing > 0 && (
              <button
                type="button"
                onClick={() =>
                  setCountedStr(String(Math.max(0, computed.expectedClosing)))
                }
                className="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Match Exact ({formatRs(computed.expectedClosing)})
              </button>
            )}
          </div>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            disabled={readOnly}
            placeholder="₹ 0"
            value={countedStr}
            onChange={(e) => setCountedStr(e.target.value)}
            className="font-mono-num min-h-[52px] w-full rounded-2xl border border-indigo-200 bg-indigo-50/35 px-4 text-2xl font-extrabold text-slate-900 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-indigo-800 dark:bg-indigo-950/35 dark:text-white"
          />
        </div>

        {renderDenominationCounter('closing')}

        <div className="mt-4">
          <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
            Closing Note (Optional)
          </label>
          <input
            type="text"
            maxLength={250}
            disabled={readOnly}
            placeholder="e.g. ₹5,000 taken home / deposited to bank"
            value={noteStr}
            onChange={(e) => setNoteStr(e.target.value)}
            className="min-h-[44px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
      </BottomSheetModal>

      {/* ==================== POP-UP D: DIRECT TOTALS EDITOR ==================== */}
      <BottomSheetModal
        open={activeSheet === 'adjust'}
        onClose={() => setActiveSheet(null)}
        title="Edit Day Totals"
        subtitle={`Direct lump-sum amounts · ${formatDateShort(activeDate, todayKey)}`}
        footer={
          !readOnly ? (
            <button
              type="button"
              onClick={() => persistDraftDay('Day totals updated')}
              className="touch-manipulation flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-2xl bg-slate-900 text-sm font-extrabold text-white transition-colors hover:bg-slate-800 active:scale-[0.98] dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Check className="h-4 w-4" />
              <span>Save Totals</span>
            </button>
          ) : undefined
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Cash Sales (₹)
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              disabled={readOnly}
              placeholder="₹ 0"
              value={cashSalesStr}
              onChange={(e) => setCashSalesStr(e.target.value)}
              className="font-mono-num min-h-[46px] w-full rounded-2xl border border-emerald-200 bg-emerald-50/35 px-3.5 text-base font-extrabold text-emerald-800 tabular-nums focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              UPI / Online (₹)
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              disabled={readOnly}
              placeholder="₹ 0"
              value={upiSalesStr}
              onChange={(e) => setUpiSalesStr(e.target.value)}
              className="font-mono-num min-h-[46px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-base font-extrabold text-indigo-700 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-indigo-300"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Extra Cash In (₹)
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              disabled={readOnly}
              placeholder="₹ 0"
              value={cashInStr}
              onChange={(e) => setCashInStr(e.target.value)}
              className="font-mono-num min-h-[46px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-base font-extrabold text-slate-900 tabular-nums focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Drawing / Bank (₹)
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              disabled={readOnly}
              placeholder="₹ 0"
              value={cashOutStr}
              onChange={(e) => setCashOutStr(e.target.value)}
              className="font-mono-num min-h-[46px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-base font-extrabold text-amber-700 tabular-nums focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300"
            />
          </div>
        </div>

        <div className="mt-3.5">
          <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
            Day Note (Optional)
          </label>
          <input
            type="text"
            maxLength={250}
            disabled={readOnly}
            placeholder="Optional note for this day"
            value={noteStr}
            onChange={(e) => setNoteStr(e.target.value)}
            className="min-h-[44px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
        </div>
      </BottomSheetModal>

      {/* ==================== POP-UP E: AUTO CASH OUTFLOWS ==================== */}
      <BottomSheetModal
        open={activeSheet === 'auto'}
        onClose={() => setActiveSheet(null)}
        title="Auto Cash Outflows"
        subtitle={`Synced automatically · ${formatDateShort(activeDate, todayKey)}`}
      >
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/90 dark:divide-slate-800 dark:border-slate-800">
          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={includeShopExpenses}
                disabled={readOnly}
                onChange={(e) => {
                  const nextVal = e.target.checked;
                  setIncludeShopExpenses(nextVal);
                  onSaveDay({
                    ...draftDay,
                    includeShopExpenses: nextVal,
                    updatedAt: Date.now(),
                  });
                }}
                className="h-4.5 w-4.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  Shop Vendors &amp; Transport Cash
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {autoOutflows.shopItems.length === 0
                    ? 'No vendor cash paid today'
                    : `${autoOutflows.shopItems.length} cash payout${autoOutflows.shopItems.length > 1 ? 's' : ''}`}
                </div>
              </div>
            </label>
            <span
              className={`font-mono-num shrink-0 text-sm font-extrabold tabular-nums ${
                includeShopExpenses && autoOutflows.shopTotal > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-400 line-through'
              }`}
            >
              −{formatRs(autoOutflows.shopTotal)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={includeStaffPayouts}
                disabled={readOnly}
                onChange={(e) => {
                  const nextVal = e.target.checked;
                  setIncludeStaffPayouts(nextVal);
                  onSaveDay({
                    ...draftDay,
                    includeStaffPayouts: nextVal,
                    updatedAt: Date.now(),
                  });
                }}
                className="h-4.5 w-4.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  Staff Advance, Salary Paid &amp; Trip TA
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {autoOutflows.staffItems.length === 0
                    ? 'No staff cash payouts today'
                    : `${autoOutflows.staffItems.length} staff payout${autoOutflows.staffItems.length > 1 ? 's' : ''}`}
                </div>
              </div>
            </label>
            <span
              className={`font-mono-num shrink-0 text-sm font-extrabold tabular-nums ${
                includeStaffPayouts && autoOutflows.staffTotal > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-400 line-through'
              }`}
            >
              −{formatRs(autoOutflows.staffTotal)}
            </span>
          </div>
        </div>

        {autoItemsCount > 0 && (
          <div className="mt-4">
            <div className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-300">
              Itemized Payouts
            </div>
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-3.5 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/50">
              {[...autoOutflows.shopItems, ...autoOutflows.staffItems].map(
                (item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="min-w-0 truncate text-slate-700 dark:text-slate-300">
                      <span className="font-semibold">{item.label}</span>
                      {item.subLabel && (
                        <span className="ml-1 text-slate-400">
                          · {item.subLabel}
                        </span>
                      )}
                    </div>
                    <span className="font-mono-num shrink-0 font-bold text-rose-600 tabular-nums dark:text-rose-400">
                      −{formatRs(item.amount)}
                    </span>
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </BottomSheetModal>

      {/* ==================== POP-UP F: RECENT GALLA HISTORY ==================== */}
      <BottomSheetModal
        open={activeSheet === 'history'}
        onClose={() => setActiveSheet(null)}
        title="Galla History"
        subtitle={
          recentHistory.length > 0
            ? `Last ${recentHistory.length} recorded days`
            : 'No records saved yet'
        }
      >
        {recentHistory.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            Save your first Morning Opening or Daily Closing to view history here.
          </div>
        ) : (
          <>
            {/* Recorded Period Totals */}
            <div className="mb-4 grid grid-cols-2 divide-x divide-slate-200/80 rounded-2xl border border-slate-200/80 bg-slate-50/80 py-3 text-center dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="px-3">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Total Cash Sales
                </div>
                <div className="font-mono-num mt-0.5 text-sm font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {formatRs(historyTotals.cashSales)}
                </div>
              </div>
              <div className="px-3">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Total UPI Sales
                </div>
                <div className="font-mono-num mt-0.5 text-sm font-extrabold text-indigo-700 tabular-nums dark:text-indigo-400">
                  {formatRs(historyTotals.upiSales)}
                </div>
              </div>
            </div>

            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 dark:divide-slate-800 dark:border-slate-800">
              {recentHistory.map(({ rec, calc }) => {
                const isSelected = rec.dateKey === activeDate;
                return (
                  <button
                    key={rec.dateKey}
                    type="button"
                    onClick={() => {
                      onChangeActiveDate(rec.dateKey);
                      setActiveSheet(null);
                    }}
                    className={`touch-manipulation flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                      isSelected ? 'bg-emerald-50/60 dark:bg-emerald-950/30' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatDateShort(rec.dateKey, todayKey)}
                        </span>
                        {calc.difference !== null && (
                          <>
                            <span
                              aria-hidden="true"
                              className="text-slate-300 dark:text-slate-600"
                            >
                              ·
                            </span>
                            <span
                              className={`font-bold ${
                                calc.difference === 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : calc.difference < 0
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {calc.difference === 0
                                ? 'Matched'
                                : calc.difference < 0
                                  ? `Short ${formatRs(Math.abs(calc.difference))}`
                                  : `Excess +${formatRs(calc.difference)}`}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="font-mono-num mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        Sale {formatRs(calc.totalSales)} · Out{' '}
                        {formatRs(calc.totalCashOut)}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono-num text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {formatRs(
                          rec.countedCash !== undefined
                            ? rec.countedCash
                            : calc.expectedClosing
                        )}
                      </div>
                      <div className="text-[10.5px] text-slate-400">Closing</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </BottomSheetModal>
    </div>
  );
};
