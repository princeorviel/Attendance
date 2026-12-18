import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Calculator,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Fuel,
  History,
  Plus,
  Smartphone,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  TransportGallaDay,
  TransportLedgerEntry,
  TransportWorkspaceData,
  todayIso,
} from '../../utils/workspaceStore';

interface TransportGallaSectionProps {
  data: TransportWorkspaceData;
  setData: React.Dispatch<React.SetStateAction<TransportWorkspaceData>>;
  isDark: boolean;
  showToast: (msg: string) => void;
  onOpenStaffTab?: () => void;
  onOpenBookingTab?: () => void;
}

type GallaEntryKind =
  | 'booking_cash'
  | 'to_pay_collected'
  | 'counter_cash_in'
  | 'counter_upi_in'
  | 'diesel_toll'
  | 'hub_expense'
  | 'owner_cash_out';

const DENOMS = [500, 200, 100, 50, 20, 10, 5, 2, 1] as const;
const QUICK_CHIPS = [100, 500, 1000, 2000, 5000] as const;

const ENTRY_TYPE_META: Record<
  TransportLedgerEntry['type'],
  { label: string; isInflow: boolean; badgeCls: string }
> = {
  booking_cash: {
    label: 'Booking Freight',
    isInflow: true,
    badgeCls:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  },
  to_pay_collected: {
    label: 'To-Pay / COD',
    isInflow: true,
    badgeCls:
      'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
  },
  counter_cash_in: {
    label: 'Counter Cash In',
    isInflow: true,
    badgeCls:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  },
  counter_upi_in: {
    label: 'UPI / Online In',
    isInflow: true,
    badgeCls:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
  },
  diesel_toll: {
    label: 'Diesel / Toll',
    isInflow: false,
    badgeCls:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  },
  hub_expense: {
    label: 'Hub Kharcha',
    isInflow: false,
    badgeCls:
      'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
  },
  trip_bhatta: {
    label: 'Staff Trip Bhatta',
    isInflow: false,
    badgeCls:
      'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800',
  },
  advance: {
    label: 'Staff Advance',
    isInflow: false,
    badgeCls:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  },
  salary_paid: {
    label: 'Staff Salary Paid',
    isInflow: false,
    badgeCls:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  },
  owner_cash_out: {
    label: 'Owner / Bank Out',
    isInflow: false,
    badgeCls:
      'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
};

function formatInr(n: number): string {
  const val = Math.round(n || 0);
  const abs = Math.abs(val).toLocaleString('en-IN');
  return val < 0 ? `-₹${abs}` : `₹${abs}`;
}

function shiftDateKey(dateKey: string, delta: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const next = new Date(y, m - 1, d + delta);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(
    next.getDate()
  ).padStart(2, '0')}`;
}

function formatDateLabel(dateKey: string, today: string): string {
  if (dateKey === today) return `Today (${dateKey.split('-').reverse().join('/')})`;
  if (dateKey === shiftDateKey(today, -1)) {
    return `Yesterday (${dateKey.split('-').reverse().join('/')})`;
  }
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function computeDayStats(
  dateKey: string,
  ledger: TransportLedgerEntry[],
  gallaDays: Record<string, TransportGallaDay>,
  resolvedOpeningCash: number
) {
  const dayEntries = ledger.filter((e) => e.date === dateKey);

  let bookingCashIn = 0;
  let toPayCashIn = 0;
  let otherCashIn = 0;
  let upiBankIn = 0;

  let dieselTollCash = 0;
  let hubExpenseCash = 0;
  let staffCashOut = 0;
  let ownerCashOut = 0;
  let digitalOut = 0;

  for (const e of dayEntries) {
    const amt = Math.max(0, Math.round(Number(e.amount) || 0));
    const meta = ENTRY_TYPE_META[e.type];
    const isCash = e.mode === 'Cash';

    if (meta.isInflow) {
      if (isCash && e.type !== 'counter_upi_in') {
        if (e.type === 'booking_cash') bookingCashIn += amt;
        else if (e.type === 'to_pay_collected') toPayCashIn += amt;
        else otherCashIn += amt;
      } else {
        upiBankIn += amt;
      }
    } else {
      if (isCash) {
        if (e.type === 'diesel_toll') dieselTollCash += amt;
        else if (e.type === 'hub_expense') hubExpenseCash += amt;
        else if (
          e.type === 'advance' ||
          e.type === 'salary_paid' ||
          e.type === 'trip_bhatta'
        ) {
          staffCashOut += amt;
        } else {
          ownerCashOut += amt;
        }
      } else {
        digitalOut += amt;
      }
    }
  }

  const totalCashIn = bookingCashIn + toPayCashIn + otherCashIn;
  const totalCashOut = dieselTollCash + hubExpenseCash + staffCashOut + ownerCashOut;
  const expectedClosingCash = resolvedOpeningCash + totalCashIn - totalCashOut;
  const dayRecord = gallaDays[dateKey];
  const actualCounted =
    typeof dayRecord?.actualCashCounted === 'number'
      ? dayRecord.actualCashCounted
      : undefined;
  const diff =
    actualCounted !== undefined ? actualCounted - expectedClosingCash : undefined;

  return {
    dayEntries,
    openingCash: resolvedOpeningCash,
    bookingCashIn,
    toPayCashIn,
    otherCashIn,
    totalCashIn,
    upiBankIn,
    dieselTollCash,
    hubExpenseCash,
    staffCashOut,
    ownerCashOut,
    totalCashOut,
    digitalOut,
    expectedClosingCash,
    actualCounted,
    diff,
    dayRecord,
  };
}

export const TransportGallaSection: React.FC<TransportGallaSectionProps> = ({
  data,
  setData,
  isDark,
  showToast,
  onOpenStaffTab,
  onOpenBookingTab,
}) => {
  const today = todayIso();
  const [activeDate, setActiveDate] = useState<string>(today);
  const [entryFilter, setEntryFilter] = useState<'all' | 'in' | 'out' | 'upi'>('all');

  // Opening Cash Modal
  const [openingModalOpen, setOpeningModalOpen] = useState(false);
  const [openingInput, setOpeningInput] = useState('');

  // Quick Entry Modal
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [entryKind, setEntryKind] = useState<GallaEntryKind>('booking_cash');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryMode, setEntryMode] = useState<'Cash' | 'UPI' | 'Bank'>('Cash');
  const [entryDocNo, setEntryDocNo] = useState('');
  const [entryNote, setEntryNote] = useState('');

  // Count Drawer / Close Galla Modal
  const [countModalOpen, setCountModalOpen] = useState(false);
  const [denomCounts, setDenomCounts] = useState<Record<string, string>>({});
  const [directCountInput, setDirectCountInput] = useState('');
  const [countNote, setCountNote] = useState('');

  const gallaDaysMap = useMemo(() => data.gallaDays || {}, [data.gallaDays]);

  // Compute cascading opening cash across sorted dates
  const resolvedStatsByDate = useMemo(() => {
    const allDates = new Set<string>([
      today,
      activeDate,
      ...Object.keys(gallaDaysMap),
      ...data.ledger.map((e) => e.date).filter(Boolean),
    ]);
    const sorted = Array.from(allDates).sort();
    const out = new Map<string, ReturnType<typeof computeDayStats>>();
    let prevClosing = 0;

    for (const dk of sorted) {
      const explicitOpening = gallaDaysMap[dk]?.openingCash;
      const opening =
        typeof explicitOpening === 'number' && Number.isFinite(explicitOpening)
          ? explicitOpening
          : prevClosing;
      const st = computeDayStats(dk, data.ledger, gallaDaysMap, opening);
      out.set(dk, st);
      prevClosing = st.actualCounted !== undefined ? st.actualCounted : st.expectedClosingCash;
    }
    return out;
  }, [data.ledger, gallaDaysMap, today, activeDate]);

  const activeStats = useMemo(() => {
    return (
      resolvedStatsByDate.get(activeDate) ||
      computeDayStats(activeDate, data.ledger, gallaDaysMap, 0)
    );
  }, [resolvedStatsByDate, activeDate, data.ledger, gallaDaysMap]);

  const filteredDayEntries = useMemo(() => {
    return activeStats.dayEntries.filter((e) => {
      const isIn = ENTRY_TYPE_META[e.type].isInflow;
      if (entryFilter === 'in') return isIn && e.mode === 'Cash' && e.type !== 'counter_upi_in';
      if (entryFilter === 'out') return !isIn;
      if (entryFilter === 'upi') return e.mode !== 'Cash' || e.type === 'counter_upi_in';
      return true;
    });
  }, [activeStats.dayEntries, entryFilter]);

  const staffNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of data.staff) m.set(s.id, s.name);
    return m;
  }, [data.staff]);

  const historyRows = useMemo(() => {
    return Array.from(resolvedStatsByDate.entries())
      .filter(
        ([dk, st]) =>
          dk === today ||
          st.dayEntries.length > 0 ||
          gallaDaysMap[dk] !== undefined
      )
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .slice(0, 15);
  }, [resolvedStatsByDate, gallaDaysMap, today]);

  // ---------------- HANDLERS ----------------
  const openOpeningModal = () => {
    setOpeningInput(String(activeStats.openingCash || 0));
    setOpeningModalOpen(true);
  };

  const handleSaveOpening = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.max(0, Math.round(Number(openingInput) || 0));
    setData((prev) => {
      const existing = prev.gallaDays?.[activeDate];
      return {
        ...prev,
        gallaDays: {
          ...(prev.gallaDays || {}),
          [activeDate]: {
            date: activeDate,
            openingCash: val,
            ...(existing?.actualCashCounted !== undefined
              ? { actualCashCounted: existing.actualCashCounted }
              : {}),
            ...(existing?.denominations ? { denominations: existing.denominations } : {}),
            ...(existing?.notes ? { notes: existing.notes } : {}),
            updatedAt: Date.now(),
          },
        },
      };
    });
    setOpeningModalOpen(false);
    showToast(`Opening Galla set to ${formatInr(val)}`);
  };

  const openQuickEntry = (kind: GallaEntryKind) => {
    setEntryKind(kind);
    setEntryAmount('');
    setEntryMode(kind === 'counter_upi_in' ? 'UPI' : 'Cash');
    setEntryDocNo('');
    setEntryNote('');
    setEntryModalOpen(true);
  };

  const handleSaveQuickEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(entryAmount) || 0);
    if (amt <= 0) {
      showToast('Enter a valid amount greater than ₹0');
      return;
    }
    const modeToUse: 'Cash' | 'UPI' | 'Bank' =
      entryKind === 'counter_upi_in' && entryMode === 'Cash' ? 'UPI' : entryMode;
    const defaultNote = ENTRY_TYPE_META[entryKind].label;
    const nextEntry: TransportLedgerEntry = {
      id: `galla_${Date.now()}`,
      type: entryKind,
      amount: amt,
      mode: modeToUse,
      date: activeDate,
      ...(entryDocNo.trim() ? { docNo: entryDocNo.trim().toUpperCase() } : {}),
      note: entryNote.trim() || defaultNote,
    };

    setData((prev) => ({
      ...prev,
      ledger: [nextEntry, ...prev.ledger],
    }));
    setEntryModalOpen(false);
    showToast(`${ENTRY_TYPE_META[entryKind].label} (${formatInr(amt)}) added to Galla`);
  };

  const handleDeleteLedgerEntry = (id: string) => {
    setData((prev) => ({
      ...prev,
      ledger: prev.ledger.filter((e) => e.id !== id),
    }));
    showToast('Galla entry removed');
  };

  const openCountDrawerModal = () => {
    const existing = gallaDaysMap[activeDate];
    const nextDenoms: Record<string, string> = {};
    if (existing?.denominations) {
      for (const d of DENOMS) {
        const cnt = existing.denominations[String(d)];
        if (cnt && cnt > 0) nextDenoms[String(d)] = String(cnt);
      }
    }
    setDenomCounts(nextDenoms);
    setDirectCountInput(
      existing?.actualCashCounted !== undefined
        ? String(existing.actualCashCounted)
        : String(Math.max(0, activeStats.expectedClosingCash))
    );
    setCountNote(existing?.notes || '');
    setCountModalOpen(true);
  };

  const denomComputedTotal = useMemo(() => {
    return DENOMS.reduce((sum, d) => {
      const cnt = Math.max(0, Math.round(Number(denomCounts[String(d)]) || 0));
      return sum + d * cnt;
    }, 0);
  }, [denomCounts]);

  const handleSaveDrawerCount = (e: React.FormEvent) => {
    e.preventDefault();
    const hasDenoms = Object.values(denomCounts).some((v) => Number(v) > 0);
    const counted = hasDenoms
      ? denomComputedTotal
      : Math.max(0, Math.round(Number(directCountInput) || 0));
    const cleanDenoms: Record<string, number> = {};
    for (const d of DENOMS) {
      const cnt = Math.max(0, Math.round(Number(denomCounts[String(d)]) || 0));
      if (cnt > 0) cleanDenoms[String(d)] = cnt;
    }

    setData((prev) => ({
      ...prev,
      gallaDays: {
        ...(prev.gallaDays || {}),
        [activeDate]: {
          date: activeDate,
          openingCash: activeStats.openingCash,
          actualCashCounted: counted,
          ...(Object.keys(cleanDenoms).length > 0 ? { denominations: cleanDenoms } : {}),
          ...(countNote.trim() ? { notes: countNote.trim() } : {}),
          updatedAt: Date.now(),
        },
      },
    }));
    setCountModalOpen(false);
    showToast(`Galla counted & closed at ${formatInr(counted)}`);
  };

  const handleCopyGallaSummary = () => {
    const lines = [
      `${data.companyName} — Daily Cash Galla`,
      `Date: ${formatDateLabel(activeDate, today)}`,
      `Opening Cash: ${formatInr(activeStats.openingCash)}`,
      `+ Booking Cash: ${formatInr(activeStats.bookingCashIn)}`,
      `+ To-Pay / COD: ${formatInr(activeStats.toPayCashIn)}`,
      `+ Other Cash In: ${formatInr(activeStats.otherCashIn)}`,
      `- Diesel & Toll: ${formatInr(activeStats.dieselTollCash)}`,
      `- Hub Kharcha: ${formatInr(activeStats.hubExpenseCash)}`,
      `- Staff (Adv/Sal/Bhatta): ${formatInr(activeStats.staffCashOut)}`,
      `- Owner / Bank Out: ${formatInr(activeStats.ownerCashOut)}`,
      `Expected Closing Cash: ${formatInr(activeStats.expectedClosingCash)}`,
      ...(activeStats.actualCounted !== undefined
        ? [`Actual Counted Drawer: ${formatInr(activeStats.actualCounted)}`]
        : []),
      `UPI / Bank Received Today: ${formatInr(activeStats.upiBankIn)}`,
    ];
    navigator.clipboard?.writeText(lines.join('\n'));
    showToast('Daily Cash Galla summary copied');
  };

  const cardCls = isDark
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200';
  const inputCls = isDark
    ? 'bg-slate-950 border-slate-700 text-slate-100'
    : 'bg-white border-slate-300 text-slate-900';

  return (
    <div className="space-y-5">
      {/* ==================== TOP DATE & QUICK ACTIONS BAR ==================== */}
      <div
        className={`p-4 rounded-lg border flex flex-col md:flex-row md:items-center justify-between gap-3 ${cardCls}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveDate((d) => shiftDateKey(d, -1))}
            aria-label="Previous day"
            className={`p-2 rounded border ${
              isDark
                ? 'border-slate-700 hover:bg-slate-800'
                : 'border-slate-300 hover:bg-slate-100'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-extrabold">
            <CalendarDays className="w-4 h-4 text-[#e6680c]" />
            <span>{formatDateLabel(activeDate, today)}</span>
            <input
              type="date"
              value={activeDate}
              onChange={(e) => {
                if (e.target.value) setActiveDate(e.target.value);
              }}
              aria-label="Select galla date"
              className="sr-only"
            />
          </label>

          <button
            type="button"
            onClick={() => setActiveDate((d) => shiftDateKey(d, 1))}
            aria-label="Next day"
            className={`p-2 rounded border ${
              isDark
                ? 'border-slate-700 hover:bg-slate-800'
                : 'border-slate-300 hover:bg-slate-100'
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {activeDate !== today && (
            <button
              type="button"
              onClick={() => setActiveDate(today)}
              className="px-2.5 py-1.5 rounded text-xs font-bold bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
            >
              Jump to Today
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openOpeningModal}
            className={`px-3 py-2 rounded border text-xs font-bold inline-flex items-center gap-1.5 ${
              isDark
                ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                : 'border-slate-300 hover:bg-slate-100 text-slate-800'
            }`}
          >
            <Wallet className="w-3.5 h-3.5 text-[#e6680c]" />
            <span>Opening: {formatInr(activeStats.openingCash)}</span>
          </button>

          <button
            type="button"
            onClick={openCountDrawerModal}
            className="px-3.5 py-2 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Count / Close Galla</span>
          </button>

          <button
            type="button"
            onClick={handleCopyGallaSummary}
            className={`px-3 py-2 rounded border text-xs font-bold inline-flex items-center gap-1.5 ${
              isDark
                ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                : 'border-slate-300 hover:bg-slate-100 text-slate-800'
            }`}
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy Report</span>
          </button>
        </div>
      </div>

      {/* ==================== HERO CASH GALLA SUMMARY ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4">
        <section className={`rounded-lg border p-5 space-y-4 ${cardCls}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Expected Cash In Galla (Drawer)
              </div>
              <div
                className={`mt-1 text-3xl sm:text-4xl font-extrabold font-mono tabular-nums tracking-tight ${
                  activeStats.expectedClosingCash < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {formatInr(activeStats.expectedClosingCash)}
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5" />
                <span>UPI / Bank Collection</span>
              </div>
              <div className="mt-0.5 text-xl font-extrabold font-mono tabular-nums text-indigo-700 dark:text-indigo-300">
                {formatInr(activeStats.upiBankIn)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
            <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">Opening Cash</div>
              <div className="mt-0.5 font-mono font-extrabold text-sm tabular-nums">
                {formatInr(activeStats.openingCash)}
              </div>
            </div>
            <div className="p-2.5 rounded border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20">
              <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                Cash In (+)
              </div>
              <div className="mt-0.5 font-mono font-extrabold text-sm tabular-nums text-emerald-700 dark:text-emerald-400">
                +{formatInr(activeStats.totalCashIn)}
              </div>
            </div>
            <div className="p-2.5 rounded border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20">
              <div className="text-[11px] text-rose-700 dark:text-rose-400 font-semibold">
                Cash Out (−)
              </div>
              <div className="mt-0.5 font-mono font-extrabold text-sm tabular-nums text-rose-700 dark:text-rose-400">
                −{formatInr(activeStats.totalCashOut)}
              </div>
            </div>
            <div className="p-2.5 rounded border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">Physical Count</div>
              <div className="mt-0.5 font-mono font-extrabold text-sm tabular-nums">
                {activeStats.actualCounted !== undefined
                  ? formatInr(activeStats.actualCounted)
                  : 'Not Counted'}
              </div>
              {activeStats.diff !== undefined && (
                <div
                  className={`text-[10px] font-bold ${
                    activeStats.diff === 0
                      ? 'text-emerald-600'
                      : activeStats.diff > 0
                        ? 'text-sky-600'
                        : 'text-rose-600'
                  }`}
                >
                  {activeStats.diff === 0
                    ? 'Exact Match'
                    : activeStats.diff > 0
                      ? `Excess +${formatInr(activeStats.diff)}`
                      : `Short ${formatInr(activeStats.diff)}`}
                </div>
              )}
            </div>
          </div>

          {/* 4 Quick Action Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <button
              type="button"
              onClick={() => openQuickEntry('booking_cash')}
              className="py-2 px-2.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Cash In / Booking</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickEntry('to_pay_collected')}
              className="py-2 px-2.5 rounded bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1 transition-colors"
            >
              <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
              <span>To-Pay / COD In</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickEntry('diesel_toll')}
              className="py-2 px-2.5 rounded bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1 transition-colors"
            >
              <Fuel className="w-3.5 h-3.5 shrink-0" />
              <span>Diesel / Kharcha</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickEntry('owner_cash_out')}
              className="py-2 px-2.5 rounded bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1 transition-colors"
            >
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
              <span>Owner / Bank Out</span>
            </button>
          </div>
        </section>

        {/* Auto-Synced Source Breakdown */}
        <section className={`rounded-lg border p-4 space-y-3 text-xs ${cardCls}`}>
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
            <h3 className="text-sm font-extrabold">Auto Cash Flow Breakdown</h3>
            <span className="text-[11px] text-slate-500">Auto-synced</span>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">
                1. Paid Booking Freight (Cash)
              </span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                +{formatInr(activeStats.bookingCashIn)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">
                2. To-Pay / COD Collected (Cash)
              </span>
              <span className="font-mono font-bold text-teal-600 dark:text-teal-400 tabular-nums">
                +{formatInr(activeStats.toPayCashIn)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">
                3. Counter Cash Added
              </span>
              <span className="font-mono font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                +{formatInr(activeStats.otherCashIn)}
              </span>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 my-1.5" />

            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">
                4. Diesel, Toll &amp; Route Expense
              </span>
              <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                −{formatInr(activeStats.dieselTollCash)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">
                5. Hub Office Kharcha
              </span>
              <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                −{formatInr(activeStats.hubExpenseCash)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">
                6. Staff Advance, Salary &amp; Trip Bhatta
              </span>
              <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                −{formatInr(activeStats.staffCashOut)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-300">
                7. Owner Drawing / Bank Deposit
              </span>
              <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                −{formatInr(activeStats.ownerCashOut)}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            {onOpenBookingTab && (
              <button
                type="button"
                onClick={onOpenBookingTab}
                className="font-bold text-[#e6680c] hover:underline"
              >
                + New AWB Booking
              </button>
            )}
            {onOpenStaffTab && (
              <button
                type="button"
                onClick={onOpenStaffTab}
                className="font-bold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
              >
                <Users className="w-3 h-3" />
                <span>Manage Staff Payouts</span>
              </button>
            )}
          </div>
        </section>
      </div>

      {/* ==================== DAY TRANSACTIONS & GALLA HISTORY ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4 items-start">
        {/* Today's Galla Register */}
        <section className={`rounded-lg border overflow-hidden ${cardCls}`}>
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold">
                Galla Register ({filteredDayEntries.length})
              </h3>
              <p className="text-[11px] text-slate-500">
                Every booking collection, staff payout &amp; hub expense on{' '}
                {activeDate.split('-').reverse().join('/')}
              </p>
            </div>
            <div className="flex items-center gap-1 text-[11px] font-bold">
              {(
                [
                  ['all', 'All'],
                  ['in', 'Cash In'],
                  ['out', 'Outflows'],
                  ['upi', 'UPI / Bank'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setEntryFilter(k)}
                  className={`px-2.5 py-1 rounded border transition-colors ${
                    entryFilter === k
                      ? 'bg-[#e6680c] text-white border-[#e6680c]'
                      : isDark
                        ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {filteredDayEntries.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <Banknote className="w-8 h-8 mx-auto text-slate-400" />
              <p className="text-sm font-bold">No Galla entries for this day</p>
              <p className="text-xs text-slate-500">
                Book a Paid AWB, collect To-Pay on delivery, pay staff, or add a quick
                counter entry above.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {filteredDayEntries.map((entry) => {
                const meta = ENTRY_TYPE_META[entry.type];
                const staffName = entry.staffId
                  ? staffNameById.get(entry.staffId)
                  : undefined;
                return (
                  <div
                    key={entry.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold ${meta.badgeCls}`}
                        >
                          {meta.label}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
                          {entry.mode}
                        </span>
                        {entry.docNo && (
                          <span className="font-mono font-bold text-[11px] text-[#e6680c] dark:text-amber-400">
                            {entry.docNo}
                          </span>
                        )}
                      </div>
                      <div className="text-slate-600 dark:text-slate-300 truncate">
                        {staffName ? `${staffName} · ` : ''}
                        {entry.note}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono font-extrabold text-sm tabular-nums ${
                          meta.isInflow
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {meta.isInflow ? '+' : '−'}
                        {formatInr(entry.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteLedgerEntry(entry.id)}
                        aria-label="Delete galla entry"
                        className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Past Days Galla History */}
        <section className={`rounded-lg border overflow-hidden ${cardCls}`}>
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-extrabold inline-flex items-center gap-1.5">
              <History className="w-4 h-4 text-[#e6680c]" />
              <span>Daily Galla History</span>
            </h3>
            <span className="text-[11px] text-slate-500">Tap row to open</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead
                className={`border-b ${
                  isDark
                    ? 'bg-slate-950 border-slate-800 text-slate-400'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <tr>
                  <th className="py-2 px-3 font-bold">Date</th>
                  <th className="py-2 px-2 font-bold text-right">In (+)</th>
                  <th className="py-2 px-2 font-bold text-right">Out (−)</th>
                  <th className="py-2 px-3 font-bold text-right">Closing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {historyRows.map(([dk, st]) => {
                  const isSel = dk === activeDate;
                  const closingShown =
                    st.actualCounted !== undefined
                      ? st.actualCounted
                      : st.expectedClosingCash;
                  return (
                    <tr
                      key={dk}
                      onClick={() => setActiveDate(dk)}
                      className={`cursor-pointer transition-colors ${
                        isSel
                          ? 'bg-amber-50 dark:bg-amber-950/30 font-bold'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-2.5 px-3 font-mono">
                        <div>{dk.split('-').reverse().join('/')}</div>
                        {st.actualCounted !== undefined && (
                          <div className="text-[10px] text-emerald-600 font-sans inline-flex items-center gap-0.5">
                            <CheckCircle2 className="w-2.5 h-2.5" /> Counted
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatInr(st.totalCashIn)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-rose-600 dark:text-rose-400 tabular-nums">
                        {formatInr(st.totalCashOut)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-extrabold tabular-nums">
                        {formatInr(closingShown)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* ==================== MODAL: SET OPENING CASH ==================== */}
      {openingModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Set Opening Galla"
        >
          <form
            onSubmit={handleSaveOpening}
            className={`w-full max-w-sm rounded-lg border shadow-2xl overflow-hidden ${cardCls}`}
          >
            <div className="bg-[#e6680c] text-white px-4 py-3 flex items-center justify-between">
              <span className="text-sm font-extrabold">
                Opening Cash · {activeDate.split('-').reverse().join('/')}
              </span>
              <button
                type="button"
                onClick={() => setOpeningModalOpen(false)}
                className="p-1 hover:bg-white/15 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-bold">Opening Cash in Galla (₹)</span>
                <input
                  type="number"
                  min="0"
                  value={openingInput}
                  onChange={(e) => setOpeningInput(e.target.value)}
                  className={`w-full px-3 py-2.5 rounded border text-base font-mono font-extrabold ${inputCls}`}
                  autoFocus
                />
              </label>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_CHIPS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setOpeningInput(String(amt))}
                    className={`px-2.5 py-1 rounded border text-[11px] font-mono font-bold ${
                      isDark
                        ? 'border-slate-700 hover:bg-slate-800'
                        : 'border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    ₹{amt.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpeningModalOpen(false)}
                  className="px-4 py-2 rounded border border-slate-300 dark:border-slate-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white font-extrabold"
                >
                  Save Opening Cash
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: QUICK GALLA ENTRY ==================== */}
      {entryModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add Cash Galla Entry"
        >
          <form
            onSubmit={handleSaveQuickEntry}
            className={`w-full max-w-md rounded-lg border shadow-2xl overflow-hidden ${cardCls}`}
          >
            <div className="bg-[#e6680c] text-white px-4 py-3 flex items-center justify-between">
              <span className="text-sm font-extrabold">
                Add Galla Entry · {activeDate.split('-').reverse().join('/')}
              </span>
              <button
                type="button"
                onClick={() => setEntryModalOpen(false)}
                className="p-1 hover:bg-white/15 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-bold">Entry Category</span>
                <select
                  value={entryKind}
                  onChange={(e) => {
                    const k = e.target.value as GallaEntryKind;
                    setEntryKind(k);
                    if (k === 'counter_upi_in') setEntryMode('UPI');
                  }}
                  className={`w-full px-3 py-2 rounded border text-sm ${inputCls}`}
                >
                  <optgroup label="Inflows (+ Galla)">
                    <option value="booking_cash">Booking Freight Cash In (+)</option>
                    <option value="to_pay_collected">To-Pay / COD Collected (+)</option>
                    <option value="counter_cash_in">Chhutta / Counter Cash Added (+)</option>
                    <option value="counter_upi_in">UPI / PhonePe / GPay Received (+)</option>
                  </optgroup>
                  <optgroup label="Outflows (− Galla)">
                    <option value="diesel_toll">Diesel / Toll / Route Expense (−)</option>
                    <option value="hub_expense">Hub Office / Chai / Misc Kharcha (−)</option>
                    <option value="owner_cash_out">Owner Drawing / Bank Cash Deposit (−)</option>
                  </optgroup>
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-bold">Amount (₹)*</span>
                  <input
                    type="number"
                    min="1"
                    value={entryAmount}
                    onChange={(e) => setEntryAmount(e.target.value)}
                    placeholder="e.g. 500"
                    required
                    className={`w-full px-3 py-2 rounded border text-sm font-mono font-bold ${inputCls}`}
                    autoFocus
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-bold">Payment Mode</span>
                  <select
                    value={entryMode}
                    onChange={(e) =>
                      setEntryMode(e.target.value as 'Cash' | 'UPI' | 'Bank')
                    }
                    className={`w-full px-3 py-2 rounded border text-sm ${inputCls}`}
                  >
                    <option value="Cash">Cash (Galla)</option>
                    <option value="UPI">UPI / QR</option>
                    <option value="Bank">Bank / Card</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_CHIPS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setEntryAmount(String(amt))}
                    className={`px-2.5 py-1 rounded border text-[11px] font-mono font-bold ${
                      isDark
                        ? 'border-slate-700 hover:bg-slate-800'
                        : 'border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    +₹{amt.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-bold">AWB / Vehicle No. (Optional)</span>
                  <input
                    type="text"
                    value={entryDocNo}
                    onChange={(e) => setEntryDocNo(e.target.value)}
                    placeholder="e.g. 410800... / GJ-01"
                    className={`w-full px-3 py-2 rounded border text-xs font-mono ${inputCls}`}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-bold">Remark / Details</span>
                  <input
                    type="text"
                    value={entryNote}
                    onChange={(e) => setEntryNote(e.target.value)}
                    placeholder="e.g. Highway toll, Petrol"
                    className={`w-full px-3 py-2 rounded border text-xs ${inputCls}`}
                  />
                </label>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEntryModalOpen(false)}
                  className="px-4 py-2 rounded border border-slate-300 dark:border-slate-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white font-extrabold"
                >
                  Save Entry
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: NOTE COUNTER & CLOSE GALLA ==================== */}
      {countModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Count Drawer Notes and Close Galla"
        >
          <form
            onSubmit={handleSaveDrawerCount}
            className={`w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border shadow-2xl ${cardCls}`}
          >
            <div className="bg-[#e6680c] text-white px-4 py-3 flex items-center justify-between sticky top-0">
              <span className="text-sm font-extrabold">
                Count Physical Cash · {activeDate.split('-').reverse().join('/')}
              </span>
              <button
                type="button"
                onClick={() => setCountModalOpen(false)}
                className="p-1 hover:bg-white/15 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="p-3 rounded border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span>Expected Galla Cash:</span>
                <span className="font-mono font-extrabold text-sm tabular-nums">
                  {formatInr(activeStats.expectedClosingCash)}
                </span>
              </div>

              <div>
                <div className="font-bold mb-2">Note / Coin Counter (Optional)</div>
                <div className="grid grid-cols-3 gap-2">
                  {DENOMS.map((d) => (
                    <label
                      key={d}
                      className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800"
                    >
                      <span className="font-mono font-bold">₹{d}</span>
                      <input
                        type="number"
                        min="0"
                        value={denomCounts[String(d)] || ''}
                        onChange={(e) =>
                          setDenomCounts((prev) => ({
                            ...prev,
                            [String(d)]: e.target.value,
                          }))
                        }
                        placeholder="0"
                        className={`w-14 px-1.5 py-1 rounded border text-right font-mono text-xs ${inputCls}`}
                      />
                    </label>
                  ))}
                </div>
              </div>

              {denomComputedTotal > 0 ? (
                <div className="p-3 rounded bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-center justify-between">
                  <span className="font-bold text-emerald-800 dark:text-emerald-300">
                    Note Total Counted:
                  </span>
                  <span className="font-mono font-extrabold text-base text-emerald-700 dark:text-emerald-300">
                    {formatInr(denomComputedTotal)}
                  </span>
                </div>
              ) : (
                <label className="block space-y-1">
                  <span className="font-bold">Or Enter Total Cash Counted (₹)</span>
                  <input
                    type="number"
                    min="0"
                    value={directCountInput}
                    onChange={(e) => setDirectCountInput(e.target.value)}
                    className={`w-full px-3 py-2 rounded border text-sm font-mono font-extrabold ${inputCls}`}
                  />
                </label>
              )}

              <label className="block space-y-1">
                <span className="font-bold">Closing Note (Optional)</span>
                <input
                  type="text"
                  value={countNote}
                  onChange={(e) => setCountNote(e.target.value)}
                  placeholder="e.g. Locked in safe, handed to manager"
                  className={`w-full px-3 py-2 rounded border text-xs ${inputCls}`}
                />
              </label>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCountModalOpen(false)}
                  className="px-4 py-2 rounded border border-slate-300 dark:border-slate-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white font-extrabold"
                >
                  Save &amp; Close Galla
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
