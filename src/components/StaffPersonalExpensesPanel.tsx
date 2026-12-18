import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Bus,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flame,
  Handshake,
  HeartPulse,
  Home,
  Lock,
  Plus,
  Receipt,
  ShoppingBasket,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { PersonalExpenseEntry, PersonalExpenseKind } from '../types';
import { MONTH_NAMES, formatRs } from '../utils/hazri';
import {
  PERSONAL_EXPENSE_CATEGORIES,
  calculatePersonalExpenseOverview,
  createPersonalExpenseInCloud,
  deletePersonalExpenseInCloud,
  getKindLabel,
  getPersonalCategoryLabel,
  isUdharKind,
  loadLocalPersonalExpenses,
  makePersonalExpenseId,
  normalizePersonalCategoryKey,
  sanitizePersonalExpenseEntry,
  saveLocalPersonalExpenses,
  sortPersonalExpensesDesc,
  subscribePersonalExpenses,
} from '../utils/personalExpenseService';

interface StaffPersonalExpensesPanelProps {
  scopeKey: string;
  cloudUid?: string | null;
  staffName?: string;
  todayKey: string;
  ymKey: string;
  resetSignal?: number;
  onToast: (msg: string) => void;
}

type MainSection = 'expenses' | 'udhar' | 'history';
type HistoryFilter = 'all' | 'expenses' | 'udhar';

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

function getCategoryVisual(categoryKey: string): {
  Icon: React.ComponentType<{ className?: string }>;
  boxClass: string;
} {
  switch (categoryKey.toLowerCase()) {
    case 'grocery':
      return {
        Icon: ShoppingBasket,
        boxClass:
          'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400',
      };
    case 'rent':
      return {
        Icon: Home,
        boxClass:
          'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400',
      };
    case 'gas':
      return {
        Icon: Flame,
        boxClass:
          'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400',
      };
    case 'bills':
      return {
        Icon: Zap,
        boxClass:
          'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400',
      };
    case 'travel':
      return {
        Icon: Bus,
        boxClass:
          'bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400',
      };
    case 'medical':
      return {
        Icon: HeartPulse,
        boxClass:
          'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400',
      };
    default:
      return {
        Icon: Receipt,
        boxClass:
          'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
      };
  }
}

export const StaffPersonalExpensesPanel: React.FC<
  StaffPersonalExpensesPanelProps
> = ({
  scopeKey,
  cloudUid,
  staffName,
  todayKey,
  ymKey,
  resetSignal = 0,
  onToast,
}) => {
  const [entries, setEntries] = useState<PersonalExpenseEntry[]>(() =>
    loadLocalPersonalExpenses(scopeKey)
  );
  const [activeDate, setActiveDate] = useState<string>(todayKey);
  const [section, setSection] = useState<MainSection>('expenses');
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');

  // Detail drill-down states (null = clean Home Screen)
  const [openedCategoryKey, setOpenedCategoryKey] = useState<string | null>(
    null
  );
  const [openedPersonKey, setOpenedPersonKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add / Settle Sheet state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [formKind, setFormKind] = useState<PersonalExpenseKind>('expense');
  const [formCategory, setFormCategory] = useState<string>('grocery');
  const [customCategory, setCustomCategory] = useState<string>('');
  const [useCustomCat, setUseCustomCat] = useState<boolean>(false);
  const [formPerson, setFormPerson] = useState<string>('');
  const [formAmount, setFormAmount] = useState<string>('');
  const [formDate, setFormDate] = useState<string>(todayKey);
  const [formNote, setFormNote] = useState<string>('');
  const [formError, setFormError] = useState<string>('');
  const [settleHelper, setSettleHelper] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  // Reload local cache when switching staff scope
  useEffect(() => {
    setEntries(loadLocalPersonalExpenses(scopeKey));
  }, [scopeKey]);

  // Real-time cloud sync when signed in as verified staff user
  useEffect(() => {
    if (!cloudUid) return;
    const unsub = subscribePersonalExpenses(
      cloudUid,
      (cloudList) => {
        setEntries(cloudList);
        saveLocalPersonalExpenses(scopeKey, cloudList);
      },
      () => {
        // Offline or unreachable: keep local cache silently
      }
    );
    return () => unsub();
  }, [cloudUid, scopeKey]);

  // Sync activeDate if today changes
  useEffect(() => {
    setActiveDate(todayKey);
  }, [todayKey]);

  // Return cleanly to Home Screen on pull-to-refresh or re-tapping Expenses tab
  useEffect(() => {
    if (resetSignal <= 0) return;
    setOpenedCategoryKey(null);
    setOpenedPersonKey(null);
    setSheetOpen(false);
    setSection('expenses');
    setActiveDate(todayKey);
    setConfirmDeleteId(null);
  }, [resetSignal, todayKey]);

  const overview = useMemo(
    () => calculatePersonalExpenseOverview(entries, activeDate, ymKey),
    [entries, activeDate, ymKey]
  );

  const activeCategorySet = useMemo(
    () => new Set(overview.categoryRows.map((r) => r.categoryKey)),
    [overview.categoryRows]
  );

  const unusedPresets = useMemo(
    () =>
      PERSONAL_EXPENSE_CATEGORIES.filter((c) => !activeCategorySet.has(c.id)),
    [activeCategorySet]
  );

  const openedCategory = useMemo(
    () =>
      openedCategoryKey
        ? overview.categoryRows.find(
            (r) => r.categoryKey === openedCategoryKey
          ) || null
        : null,
    [overview.categoryRows, openedCategoryKey]
  );

  const openedPerson = useMemo(
    () =>
      openedPersonKey
        ? overview.udharPeople.find((p) => p.personKey === openedPersonKey) ||
          null
        : null,
    [overview.udharPeople, openedPersonKey]
  );

  // If last entry in an opened category/person was deleted, return cleanly to Home
  useEffect(() => {
    if (openedCategoryKey && !openedCategory) {
      setOpenedCategoryKey(null);
    }
  }, [openedCategoryKey, openedCategory]);

  useEffect(() => {
    if (openedPersonKey && !openedPerson) {
      setOpenedPersonKey(null);
    }
  }, [openedPersonKey, openedPerson]);

  const filteredDateGroups = useMemo(() => {
    if (historyFilter === 'all') return overview.dateGroups;
    return overview.dateGroups
      .map((g) => {
        const nextEntries = g.entries.filter((e) =>
          historyFilter === 'expenses'
            ? e.kind === 'expense'
            : isUdharKind(e.kind)
        );
        return {
          ...g,
          entries: nextEntries,
        };
      })
      .filter((g) => g.entries.length > 0);
  }, [overview.dateGroups, historyFilter]);

  const monthHeading = useMemo(() => {
    const [yStr, mStr] = ymKey.split('-');
    const mIdx = Number(mStr) - 1;
    const mon = MONTH_NAMES[mIdx] || mStr;
    return `${mon} ${yStr}`;
  }, [ymKey]);

  const openAddSheet = (opts?: {
    kind?: PersonalExpenseKind;
    categoryKey?: string;
    personName?: string;
    prefillAmount?: number;
    helperText?: string;
    dateKey?: string;
  }) => {
    const nextKind = opts?.kind || 'expense';
    setFormKind(nextKind);
    if (opts?.categoryKey) {
      const isPreset = PERSONAL_EXPENSE_CATEGORIES.some(
        (c) => c.id === opts.categoryKey
      );
      if (isPreset) {
        setUseCustomCat(false);
        setFormCategory(opts.categoryKey);
        setCustomCategory('');
      } else {
        setUseCustomCat(true);
        setCustomCategory(getPersonalCategoryLabel(opts.categoryKey));
      }
    } else {
      setUseCustomCat(false);
      setFormCategory('grocery');
      setCustomCategory('');
    }
    setFormPerson(opts?.personName || '');
    setFormAmount(
      opts?.prefillAmount && opts.prefillAmount > 0
        ? String(opts.prefillAmount)
        : ''
    );
    setFormDate(opts?.dateKey || activeDate || todayKey);
    setFormNote('');
    setFormError('');
    setSettleHelper(opts?.helperText || '');
    setSheetOpen(true);
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const amt = Number(formAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setFormError('Enter a valid amount greater than ₹0.');
      return;
    }
    if (amt > 100000000) {
      setFormError('Amount is too large.');
      return;
    }

    const udhar = isUdharKind(formKind);
    const trimmedPerson = formPerson.trim();
    if (udhar && !trimmedPerson) {
      setFormError('Enter the person name for Udhar / Lending.');
      return;
    }

    let finalCategory = 'udhar';
    if (!udhar) {
      if (useCustomCat) {
        const c = customCategory.trim();
        if (!c) {
          setFormError('Enter a category name.');
          return;
        }
        finalCategory = normalizePersonalCategoryKey(c).slice(0, 48);
      } else {
        finalCategory = formCategory || 'other';
      }
    }

    const now = Date.now();
    const newEntry = sanitizePersonalExpenseEntry({
      id: makePersonalExpenseId(),
      uid: cloudUid || undefined,
      kind: formKind,
      category: finalCategory,
      personName: udhar ? trimmedPerson : undefined,
      amount: amt,
      date: formDate || todayKey,
      note: formNote.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    });

    if (!newEntry) {
      setFormError('Please check the entered details.');
      return;
    }

    setSaving(true);
    const optimistic = sortPersonalExpensesDesc([newEntry, ...entries]);
    setEntries(optimistic);
    saveLocalPersonalExpenses(scopeKey, optimistic);
    setSheetOpen(false);
    setSaving(false);

    if (udhar) {
      onToast(`${getKindLabel(newEntry.kind)} · ${formatRs(newEntry.amount)}`);
    } else {
      onToast(
        `${getPersonalCategoryLabel(newEntry.category)} · ${formatRs(newEntry.amount)} saved`
      );
    }

    if (cloudUid) {
      try {
        await createPersonalExpenseInCloud(cloudUid, newEntry);
      } catch {
        onToast('Saved locally; will sync when online');
      }
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    const next = entries.filter((item) => item.id !== entryId);
    setEntries(next);
    saveLocalPersonalExpenses(scopeKey, next);
    setConfirmDeleteId(null);
    onToast('Entry deleted');

    if (cloudUid) {
      try {
        await deletePersonalExpenseInCloud(cloudUid, entryId);
      } catch {
        // local state updated
      }
    }
  };

  const handleCopySummary = async () => {
    const lines: string[] = [
      `${staffName ? `${staffName} — ` : ''}Personal Expenses (${monthHeading})`,
      `Month Spent: ${formatRs(overview.monthSpent)}`,
      `To Receive (Udhar): ${formatRs(overview.totalToReceive)}`,
      `To Pay (Udhar): ${formatRs(overview.totalToPay)}`,
    ];
    if (overview.categoryRows.length > 0) {
      lines.push('', 'Categories (This Month):');
      for (const row of overview.categoryRows) {
        if (row.monthAmount > 0) {
          lines.push(`• ${row.label}: ${formatRs(row.monthAmount)}`);
        }
      }
    }
    const openUdhar = overview.udharPeople.filter((p) => p.netBalance !== 0);
    if (openUdhar.length > 0) {
      lines.push('', 'Pending Udhar:');
      for (const p of openUdhar) {
        const tag = p.netBalance > 0 ? 'To Receive' : 'To Pay';
        lines.push(`• ${p.personName}: ${formatRs(Math.abs(p.netBalance))} (${tag})`);
      }
    }
    const text = lines.join('\n');
    try {
      await navigator.clipboard.writeText(text);
      onToast('Summary copied');
    } catch {
      onToast('Could not copy summary');
    }
  };

  // =========================================================================
  // 1) CATEGORY DETAIL VIEW (when tapping a category row)
  // =========================================================================
  if (openedCategory) {
    const { Icon, boxClass } = getCategoryVisual(openedCategory.categoryKey);
    return (
      <div className="space-y-3 pb-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setOpenedCategoryKey(null);
              setConfirmDeleteId(null);
            }}
            className="touch-manipulation inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>My Expenses</span>
          </button>
          <button
            type="button"
            onClick={() =>
              openAddSheet({
                kind: 'expense',
                categoryKey: openedCategory.categoryKey,
                dateKey: activeDate,
              })
            }
            className="touch-manipulation inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            <span>Add Entry</span>
          </button>
        </div>

        {/* Category Header Summary Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${boxClass}`}
            >
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-base font-extrabold text-slate-900 dark:text-white">
                {openedCategory.label}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {openedCategory.entries.length}{' '}
                {openedCategory.entries.length === 1 ? 'entry' : 'entries'} total
              </p>
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-3 divide-x divide-slate-100 rounded-xl bg-slate-50 py-2.5 text-center dark:divide-slate-800 dark:bg-slate-800/60">
            <div className="px-2">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Selected Day
              </div>
              <div className="font-mono-num mt-0.5 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                {formatRs(openedCategory.dayAmount)}
              </div>
            </div>
            <div className="px-2">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                This Month
              </div>
              <div className="font-mono-num mt-0.5 text-sm font-extrabold text-indigo-600 tabular-nums dark:text-indigo-400">
                {formatRs(openedCategory.monthAmount)}
              </div>
            </div>
            <div className="px-2">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                All Time
              </div>
              <div className="font-mono-num mt-0.5 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                {formatRs(openedCategory.totalAmount)}
              </div>
            </div>
          </div>
        </div>

        {/* Entries List */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 px-4 py-2.5 text-xs font-bold text-slate-600 dark:border-slate-800 dark:text-slate-300">
            Expense Log
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {openedCategory.entries.map((item) => {
              const isConfirming = confirmDeleteId === item.id;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {formatDateShort(item.date, todayKey)}
                    </div>
                    {item.note && (
                      <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {item.note}
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="font-mono-num text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                      {formatRs(item.amount)}
                    </span>
                    {isConfirming ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDeleteEntry(item.id)}
                          className="touch-manipulation rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="touch-manipulation rounded-lg bg-slate-100 px-2 py-1.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label="Delete entry"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {sheetOpen && renderAddSheet()}
      </div>
    );
  }

  // =========================================================================
  // 2) PERSON UDHAR DETAIL VIEW (when tapping a person row in Udhar tab)
  // =========================================================================
  if (openedPerson) {
    const net = openedPerson.netBalance;
    const isReceive = net > 0;
    const isPay = net < 0;
    return (
      <div className="space-y-3 pb-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setOpenedPersonKey(null);
              setConfirmDeleteId(null);
            }}
            className="touch-manipulation inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Udhar List</span>
          </button>

          {net !== 0 && (
            <button
              type="button"
              onClick={() =>
                openAddSheet({
                  kind: isReceive ? 'repaid_in' : 'repaid_out',
                  personName: openedPerson.personName,
                  prefillAmount: Math.abs(net),
                  helperText: isReceive
                    ? `${openedPerson.personName} owes you ${formatRs(net)}. Enter full or partial amount received.`
                    : `You owe ${openedPerson.personName} ${formatRs(Math.abs(net))}. Enter full or partial amount paid back.`,
                })
              }
              className="touch-manipulation inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <Check className="h-4 w-4" />
              <span>{isReceive ? 'Receive Back' : 'Pay Back'}</span>
            </button>
          )}
        </div>

        {/* Person Balance Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-extrabold ${
                  isReceive
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : isPay
                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {openedPerson.personName.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-base font-extrabold text-slate-900 dark:text-white">
                  {openedPerson.personName}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isReceive
                    ? 'To Receive from them'
                    : isPay
                      ? 'To Pay back to them'
                      : 'All settled up'}
                </p>
              </div>
            </div>
            <div className="text-right">
              <div
                className={`font-mono-num text-lg font-extrabold tabular-nums ${
                  isReceive
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : isPay
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {formatRs(Math.abs(net))}
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {isReceive ? 'To Receive' : isPay ? 'To Pay' : 'Settled'}
              </div>
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                openAddSheet({
                  kind: 'lent',
                  personName: openedPerson.personName,
                })
              }
              className="touch-manipulation flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100/70 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300"
            >
              <ArrowUpRight className="h-4 w-4" />
              <span>Lent More</span>
            </button>
            <button
              type="button"
              onClick={() =>
                openAddSheet({
                  kind: 'borrowed',
                  personName: openedPerson.personName,
                })
              }
              className="touch-manipulation flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100/70 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
            >
              <ArrowDownLeft className="h-4 w-4" />
              <span>Borrowed</span>
            </button>
          </div>
        </div>

        {/* Person Transaction Timeline */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 px-4 py-2.5 text-xs font-bold text-slate-600 dark:border-slate-800 dark:text-slate-300">
            Udhar Timeline ({openedPerson.entries.length})
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {openedPerson.entries.map((item) => {
              const isConfirming = confirmDeleteId === item.id;
              const isOut = item.kind === 'lent' || item.kind === 'repaid_out';
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-extrabold ${
                          item.kind === 'lent'
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : item.kind === 'borrowed'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {getKindLabel(item.kind)}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {formatDateShort(item.date, todayKey)}
                      </span>
                    </div>
                    {item.note && (
                      <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {item.note}
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`font-mono-num text-sm font-extrabold tabular-nums ${
                        isOut
                          ? 'text-slate-900 dark:text-white'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {formatRs(item.amount)}
                    </span>
                    {isConfirming ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDeleteEntry(item.id)}
                          className="touch-manipulation rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="touch-manipulation rounded-lg bg-slate-100 px-2 py-1.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label="Delete entry"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {sheetOpen && renderAddSheet()}
      </div>
    );
  }

  // =========================================================================
  // HELPER: Slide-up Add / Settle Sheet (portaled to body for clean z-index)
  // =========================================================================
  function renderAddSheet() {
    const udharMode = isUdharKind(formKind);
    const kindOptions: Array<{ id: PersonalExpenseKind; label: string }> = [
      { id: 'expense', label: 'Expense' },
      { id: 'lent', label: 'Lent' },
      { id: 'borrowed', label: 'Borrowed' },
      { id: 'repaid_in', label: 'Recd Back' },
      { id: 'repaid_out', label: 'Paid Back' },
    ];

    if (typeof document === 'undefined') return null;

    return createPortal(
      <div
        role="dialog"
        aria-modal="true"
        aria-label={udharMode ? getKindLabel(formKind) : 'Add Personal Expense'}
        className="fixed inset-0 z-[120] flex items-end justify-center bg-slate-950/50 backdrop-blur-[2px] sm:items-center sm:p-4"
        onClick={() => setSheetOpen(false)}
      >
        <div
          className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 pb-7 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-3xl"
          onClick={(ev) => ev.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {udharMode ? getKindLabel(formKind) : 'Add Personal Expense'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                100% private — only visible to you
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              aria-label="Close"
              className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSaveEntry} className="mt-4 space-y-4">
            {/* Transaction Type Selector */}
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
              {kindOptions.map((opt) => {
                const active = formKind === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setFormKind(opt.id);
                      setFormError('');
                      setSettleHelper('');
                    }}
                    className={`touch-manipulation min-h-[38px] rounded-xl border px-2 py-1.5 text-[11px] font-bold transition-colors ${
                      active
                        ? opt.id === 'lent'
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : opt.id === 'borrowed'
                            ? 'border-amber-600 bg-amber-600 text-white'
                            : opt.id === 'repaid_in' || opt.id === 'repaid_out'
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-900 bg-slate-900 text-white dark:border-indigo-500 dark:bg-indigo-600'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {settleHelper && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                {settleHelper}
              </div>
            )}

            {/* Category selector (for Expense) OR Person Name (for Udhar) */}
            {!udharMode ? (
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Category
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {PERSONAL_EXPENSE_CATEGORIES.map((cat) => {
                    const active = !useCustomCat && formCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setUseCustomCat(false);
                          setFormCategory(cat.id);
                        }}
                        className={`touch-manipulation flex min-h-[40px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors ${
                          active
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/50 dark:text-indigo-300'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200'
                        }`}
                      >
                        <span className="truncate">{cat.label}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setUseCustomCat(true)}
                    className={`touch-manipulation flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors ${
                      useCustomCat
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/50 dark:text-indigo-300'
                        : 'border-dashed border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-300'
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Custom</span>
                  </button>
                </div>

                {useCustomCat && (
                  <input
                    type="text"
                    value={customCategory}
                    onChange={(ev) => setCustomCategory(ev.target.value)}
                    maxLength={48}
                    placeholder="e.g. Milk & Dairy, School Fees, Clothing"
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                )}
              </div>
            ) : (
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Person Name
                </label>
                <input
                  type="text"
                  value={formPerson}
                  onChange={(ev) => {
                    setFormPerson(ev.target.value);
                    setFormError('');
                  }}
                  maxLength={80}
                  placeholder="e.g. Rahul, Amit, Landlord, Shop Friend"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                {overview.personSuggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {overview.personSuggestions.slice(0, 6).map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setFormPerson(name)}
                        className={`touch-manipulation rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                          formPerson.trim().toLowerCase() === name.toLowerCase()
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Amount & Date Row */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="1"
                  value={formAmount}
                  onChange={(ev) => {
                    setFormAmount(ev.target.value);
                    setFormError('');
                  }}
                  placeholder="0"
                  className="font-mono-num h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base font-extrabold text-slate-900 tabular-nums outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Date
                </label>
                <label className="relative flex h-11 w-full cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                  <span className="truncate">
                    {formatDateShort(formDate, todayKey)}
                  </span>
                  <CalendarDays className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                  <input
                    type="date"
                    value={formDate}
                    onChange={(ev) => {
                      if (ev.target.value) setFormDate(ev.target.value);
                    }}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </label>
              </div>
            </div>

            {/* Optional Note */}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                Note (Optional)
              </label>
              <input
                type="text"
                value={formNote}
                onChange={(ev) => setFormNote(ev.target.value)}
                maxLength={200}
                placeholder={
                  udharMode
                    ? 'e.g. Cash / UPI / Promise date'
                    : 'e.g. Vegetables, LPG cylinder, Room rent'
                }
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            {formError && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="touch-manipulation flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-4 text-sm font-extrabold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              <span>Save {udharMode ? getKindLabel(formKind) : 'Expense'}</span>
            </button>
          </form>
        </div>
      </div>,
      document.body
    );
  }

  // =========================================================================
  // 3) HOME SCREEN (Horizontal Daily Summary + Udhar + History)
  // =========================================================================
  return (
    <div className="space-y-3 pb-4">
      {/* Top Title + Primary Add CTA (matches Shop Expenses Home rhythm) */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h1 className="truncate text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              My Expenses
            </h1>
            <Lock
              className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500"
              aria-label="Private to you"
            />
          </div>
          <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">
            Private · {monthHeading} spent{' '}
            <span className="font-mono-num font-bold text-slate-700 tabular-nums dark:text-slate-200">
              {formatRs(overview.monthSpent)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            openAddSheet({
              kind: section === 'udhar' ? 'lent' : 'expense',
              dateKey: activeDate,
            })
          }
          className="touch-manipulation inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          <span>Add</span>
        </button>
      </div>

      {/* Compact 3-Stat KPI Strip (Month Spent · To Receive · To Pay) */}
      <div className="grid grid-cols-3 divide-x divide-slate-100 rounded-2xl border border-slate-200/80 bg-white py-3 shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setSection('expenses')}
          className="touch-manipulation px-2 text-center"
        >
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Month Spent
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white sm:text-base">
            {formatRs(overview.monthSpent)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('udhar')}
          className="touch-manipulation px-2 text-center"
        >
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            To Receive
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400 sm:text-base">
            {formatRs(overview.totalToReceive)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSection('udhar')}
          className="touch-manipulation px-2 text-center"
        >
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            To Pay
          </div>
          <div className="font-mono-num mt-0.5 text-sm font-extrabold text-amber-600 tabular-nums dark:text-amber-400 sm:text-base">
            {formatRs(overview.totalToPay)}
          </div>
        </button>
      </div>

      {/* Daily Date Navigator + Day Total (identical clean cadence to Shop Expenses) */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-3 py-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous day"
            onClick={() => setActiveDate((d) => shiftDateKey(d, -1))}
            className="touch-manipulation flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <label className="relative inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-extrabold text-slate-900 hover:bg-slate-50 dark:text-white dark:hover:bg-slate-800">
            <span>{formatDateShort(activeDate, todayKey)}</span>
            <CalendarDays className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <input
              type="date"
              value={activeDate}
              onChange={(ev) => {
                if (ev.target.value) setActiveDate(ev.target.value);
              }}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>

          <button
            type="button"
            aria-label="Next day"
            onClick={() => setActiveDate((d) => shiftDateKey(d, 1))}
            className="touch-manipulation flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="text-right">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Day Total
          </div>
          <div className="font-mono-num text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
            {formatRs(overview.daySpent)}
          </div>
        </div>
      </div>

      {/* Section Switcher: Expenses | Udhar | History */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800/80">
        {(
          [
            ['expenses', 'Daily Spend'],
            [
              'udhar',
              overview.unsettledPeopleCount > 0
                ? `Udhar (${overview.unsettledPeopleCount})`
                : 'Udhar',
            ],
            ['history', 'History'],
          ] as Array<[MainSection, string]>
        ).map(([key, label]) => {
          const active = section === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`touch-manipulation min-h-[38px] rounded-xl px-2 text-xs font-bold transition-all ${
                active
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* VIEW A: DAILY SPEND — Horizontal Category Summary Rows            */}
      {/* ================================================================= */}
      {section === 'expenses' && (
        <div className="space-y-3">
          {overview.categoryRows.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {overview.categoryRows.map((row) => {
                  const { Icon, boxClass } = getCategoryVisual(row.categoryKey);
                  const subtitle =
                    row.dayAmount > 0
                      ? `${row.dayCount} ${row.dayCount === 1 ? 'entry' : 'entries'} · ${formatRs(row.dayAmount)} today`
                      : row.monthAmount > 0
                        ? `No spend today · ${formatRs(row.monthAmount)} this month`
                        : `${row.entries.length} ${row.entries.length === 1 ? 'entry' : 'entries'} · ${formatRs(row.totalAmount)} total`;

                  return (
                    <div
                      key={row.categoryKey}
                      className="flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenedCategoryKey(row.categoryKey)}
                        className="touch-manipulation flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${boxClass}`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[15px] font-extrabold text-slate-900 dark:text-white">
                            {row.label}
                          </div>
                          <div className="mt-0.5 truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                            {subtitle}
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <div
                            className={`font-mono-num text-[15px] font-extrabold tabular-nums ${
                              row.dayAmount > 0
                                ? 'text-indigo-600 dark:text-indigo-400'
                                : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {formatRs(
                              row.dayAmount > 0
                                ? row.dayAmount
                                : row.monthAmount
                            )}
                          </div>
                          <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                            {row.dayAmount > 0 ? 'Today' : 'Month'}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        aria-label={`Add ${row.label} expense`}
                        onClick={() =>
                          openAddSheet({
                            kind: 'expense',
                            categoryKey: row.categoryKey,
                            dateKey: activeDate,
                          })
                        }
                        className="touch-manipulation flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition-colors hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
                      >
                        <Plus className="h-5 w-5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick Add Categories (always handy for first entry or new categories) */}
          {unusedPresets.length > 0 && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {overview.categoryRows.length === 0
                    ? 'Quick Add Daily Expense'
                    : 'Add Another Category'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    openAddSheet({ kind: 'lent', dateKey: activeDate })
                  }
                  className="touch-manipulation text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  + Lent / Borrowed
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {unusedPresets.map((preset) => {
                  const { Icon, boxClass } = getCategoryVisual(preset.id);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        openAddSheet({
                          kind: 'expense',
                          categoryKey: preset.id,
                          dateKey: activeDate,
                        })
                      }
                      className="touch-manipulation flex min-h-[46px] items-center gap-2.5 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3 py-2 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-indigo-700"
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${boxClass}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                        {preset.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW B: UDHAR / LENDING & BORROWING TRACKER                       */}
      {/* ================================================================= */}
      {section === 'udhar' && (
        <div className="space-y-3">
          {/* Quick 1-Tap Lent / Borrowed Action Bar */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() =>
                openAddSheet({ kind: 'lent', dateKey: activeDate })
              }
              className="touch-manipulation flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/80 px-3 py-2.5 text-xs font-extrabold text-indigo-700 transition-colors hover:bg-indigo-100/80 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300"
            >
              <ArrowUpRight className="h-4 w-4 shrink-0" />
              <span>Lent Money</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openAddSheet({ kind: 'borrowed', dateKey: activeDate })
              }
              className="touch-manipulation flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 px-3 py-2.5 text-xs font-extrabold text-amber-700 transition-colors hover:bg-amber-100/80 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
            >
              <ArrowDownLeft className="h-4 w-4 shrink-0" />
              <span>Borrowed</span>
            </button>
          </div>

          {/* People Balance List */}
          {overview.udharPeople.length > 0 ? (
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {overview.udharPeople.map((person) => {
                  const net = person.netBalance;
                  const isReceive = net > 0;
                  const isPay = net < 0;
                  const subtitleBits: string[] = [];
                  if (person.totalLent > 0) {
                    subtitleBits.push(`Lent ${formatRs(person.totalLent)}`);
                  }
                  if (person.totalBorrowed > 0) {
                    subtitleBits.push(
                      `Borrowed ${formatRs(person.totalBorrowed)}`
                    );
                  }
                  const settledAmt =
                    person.totalRepaidIn + person.totalRepaidOut;
                  if (settledAmt > 0) {
                    subtitleBits.push(`Settled ${formatRs(settledAmt)}`);
                  }

                  return (
                    <div
                      key={person.personKey}
                      className="flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenedPersonKey(person.personKey)}
                        className="touch-manipulation flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold ${
                            isReceive
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : isPay
                                ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {person.personName.slice(0, 1).toUpperCase()}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[15px] font-extrabold text-slate-900 dark:text-white">
                            {person.personName}
                          </div>
                          <div className="mt-0.5 truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                            {subtitleBits.join(' · ') || 'Settled'}
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <div
                            className={`font-mono-num text-[15px] font-extrabold tabular-nums ${
                              isReceive
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : isPay
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {net === 0 ? '₹0' : formatRs(Math.abs(net))}
                          </div>
                          <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                            {isReceive
                              ? 'To Receive'
                              : isPay
                                ? 'To Pay'
                                : 'Settled'}
                          </div>
                        </div>
                      </button>

                      {net !== 0 ? (
                        <button
                          type="button"
                          onClick={() =>
                            openAddSheet({
                              kind: isReceive ? 'repaid_in' : 'repaid_out',
                              personName: person.personName,
                              prefillAmount: Math.abs(net),
                              dateKey: activeDate,
                              helperText: isReceive
                                ? `${person.personName} owes you ${formatRs(net)}. Enter full or partial amount received back.`
                                : `You owe ${person.personName} ${formatRs(Math.abs(net))}. Enter full or partial amount paid back.`,
                            })
                          }
                          className="touch-manipulation inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          Settle
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Add Udhar with ${person.personName}`}
                          onClick={() =>
                            openAddSheet({
                              kind: 'lent',
                              personName: person.personName,
                              dateKey: activeDate,
                            })
                          }
                          className="touch-manipulation flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                <Handshake className="h-6 w-6" />
              </div>
              <h3 className="mt-3 text-sm font-extrabold text-slate-900 dark:text-white">
                Track Personal Udhar & Settlements
              </h3>
              <p className="mx-auto mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                Record money you lent to friends, borrowed from someone, and
                mark partial or full settlements anytime.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* VIEW C: CHRONOLOGICAL HISTORY + COPY SUMMARY                      */}
      {/* ================================================================= */}
      {section === 'history' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(
                [
                  ['all', 'All'],
                  ['expenses', 'Expenses'],
                  ['udhar', 'Udhar'],
                ] as Array<[HistoryFilter, string]>
              ).map(([fk, flabel]) => (
                <button
                  key={fk}
                  type="button"
                  onClick={() => setHistoryFilter(fk)}
                  className={`touch-manipulation min-h-[36px] rounded-xl px-3 text-xs font-bold transition-colors ${
                    historyFilter === fk
                      ? 'bg-slate-900 text-white dark:bg-indigo-600'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {flabel}
                </button>
              ))}
            </div>

            {entries.length > 0 && (
              <button
                type="button"
                onClick={() => void handleCopySummary()}
                className="touch-manipulation inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </button>
            )}
          </div>

          {filteredDateGroups.length > 0 ? (
            <div className="space-y-2.5">
              {filteredDateGroups.map((group) => (
                <div
                  key={group.date}
                  className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2 text-xs font-bold text-slate-600 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
                    <span>{formatDateShort(group.date, todayKey)}</span>
                    {group.expenseTotal > 0 && (
                      <span className="font-mono-num text-slate-900 tabular-nums dark:text-white">
                        {formatRs(group.expenseTotal)}
                      </span>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {group.entries.map((item) => {
                      const udhar = isUdharKind(item.kind);
                      const isConfirming = confirmDeleteId === item.id;
                      const title = udhar
                        ? `${item.personName || 'Someone'} · ${getKindLabel(item.kind)}`
                        : getPersonalCategoryLabel(item.category);

                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 px-4 py-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                              {title}
                            </div>
                            {item.note && (
                              <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                                {item.note}
                              </div>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              className={`font-mono-num text-sm font-extrabold tabular-nums ${
                                item.kind === 'repaid_in'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : item.kind === 'borrowed'
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : item.kind === 'lent'
                                      ? 'text-indigo-600 dark:text-indigo-400'
                                      : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {formatRs(item.amount)}
                            </span>

                            {isConfirming ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteEntry(item.id)}
                                  className="touch-manipulation rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="touch-manipulation rounded-lg bg-slate-100 px-2 py-1.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                aria-label="Delete entry"
                                onClick={() => setConfirmDeleteId(item.id)}
                                className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-8 text-center text-xs font-medium text-slate-500 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
              No personal expense or Udhar entries yet. Tap{' '}
              <strong className="text-slate-800 dark:text-white">+ Add</strong>{' '}
              to record your first entry.
            </div>
          )}
        </div>
      )}

      {sheetOpen && renderAddSheet()}
    </div>
  );
};
