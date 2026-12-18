import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Copy,
  Edit3,
  Minus,
  Plus,
  Receipt,
  Trash2,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import {
  Account,
  ShopCashCounterDay,
  ShopExpenseAccount,
  ShopExpenseEntry,
  ShopExpenseItem,
} from '../types';
import { MONTH_NAMES, formatRs } from '../utils/hazri';
import {
  SHOP_EXPENSE_PRESETS,
  ShopExpensePreset,
  calculateExpenseAccountSummary,
  calculateTransportHubReport,
  getEffectiveAccountItems,
  groupExpenseEntriesByDate,
  isTransportExpenseAccount,
  makeExpenseAccountId,
  makeExpenseItemId,
} from '../utils/shopExpenseService';
import {
  computeAutoDailyCashOutflows,
  computeCashCounterSummary,
} from '../utils/cashCounterService';
import { TransportFreightPanel } from './TransportFreightPanel';
import { ShopCashCounterPanel } from './ShopCashCounterPanel';

interface ShopExpensesPanelProps {
  accounts: ShopExpenseAccount[];
  staffAccounts?: Account[];
  cashCounterRecords?: Record<string, ShopCashCounterDay>;
  onSaveCashCounterDay?: (day: ShopCashCounterDay) => void;
  activeShopName?: string;
  todayKey: string;
  ymKey: string;
  readOnly?: boolean;
  onCreateAccount: (account: ShopExpenseAccount) => void;
  onUpdateAccount: (account: ShopExpenseAccount) => void;
  onDeleteAccount: (accountId: string) => void;
  onToast: (msg: string) => void;
  resetSignal?: number;
  hideGallaTab?: boolean;
  onOpenCashGalla?: () => void;
}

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

function formatQty(qty: number): string {
  return Number.isInteger(qty) ? String(qty) : qty.toFixed(1);
}

function isTeaStyleAccount(acc: ShopExpenseAccount): boolean {
  const n = (acc.name || '').toLowerCase();
  return n.includes('tea') || n.includes('coffee') || n.includes('chai');
}

function getStandardDayStats(acc: ShopExpenseAccount, dateKey: string) {
  let qty = 0;
  let amount = 0;
  let count = 0;
  for (const e of acc.entries) {
    if (e.type !== 'expense' || e.date !== dateKey) continue;
    qty += Number(e.qty) || 0;
    amount += Number(e.amount) || 0;
    count += 1;
  }
  return {
    qty: Math.round(qty * 100) / 100,
    amount: Math.round(amount * 100) / 100,
    count,
  };
}

export const ShopExpensesPanel: React.FC<ShopExpensesPanelProps> = ({
  accounts,
  staffAccounts = [],
  cashCounterRecords = {},
  onSaveCashCounterDay,
  activeShopName,
  todayKey,
  ymKey,
  readOnly,
  onCreateAccount,
  onUpdateAccount,
  onDeleteAccount,
  onToast,
  resetSignal = 0,
  hideGallaTab = false,
  onOpenCashGalla,
}) => {
  const [homeTab, setHomeTab] = useState<'vendors' | 'galla'>('vendors');
  const activeHomeTab: 'vendors' | 'galla' = hideGallaTab ? 'vendors' : homeTab;
  // Currently opened non-transport vendor detail (null = horizontal daily overview)
  const [openedVendorId, setOpenedVendorId] = useState<string | null>(null);
  // Currently opened full-screen Attendance-style Transport workspace
  const [openedTransportId, setOpenedTransportId] = useState<string | null>(
    null
  );
  const [transportOpenAdd, setTransportOpenAdd] = useState<boolean>(false);

  // Shared daily date across overview & vendor detail
  const [activeDate, setActiveDate] = useState<string>(todayKey);

  // Panels: keep only one open at a time for zero clutter
  const [panel, setPanel] = useState<
    'none' | 'pay' | 'edit_rates' | 'new_vendor'
  >('none');

  // Payment form
  const [payAmount, setPayAmount] = useState<string>('');
  const [payDate, setPayDate] = useState<string>(todayKey);
  const [payNote, setPayNote] = useState<string>('');
  const [payError, setPayError] = useState<string>('');

  // Direct ₹ expense form (for non-unit accounts like Other Expenses)
  const [directAmt, setDirectAmt] = useState<string>('');
  const [directNote, setDirectNote] = useState<string>('');
  const [directError, setDirectError] = useState<string>('');

  // Edit rates / items form
  const [editName, setEditName] = useState<string>('');
  const [editItems, setEditItems] = useState<
    Array<{ id: string; name: string; unitLabel: string; rate: string }>
  >([]);
  const [editError, setEditError] = useState<string>('');
  const [confirmDeleteAccount, setConfirmDeleteAccount] =
    useState<boolean>(false);

  // Add new vendor form
  const [vendorName, setVendorName] = useState<string>('');
  const [vendorIsUnit, setVendorIsUnit] = useState<boolean>(true);
  const [vendorItemName, setVendorItemName] = useState<string>('');
  const [vendorUnit, setVendorUnit] = useState<string>('jar');
  const [vendorRate, setVendorRate] = useState<string>('30');
  const [vendorError, setVendorError] = useState<string>('');

  // Preset rate setup step (lets each shop set its own rates like ₹5 tea before creating)
  const [pendingPreset, setPendingPreset] = useState<ShopExpensePreset | null>(
    null
  );
  const [presetDraftItems, setPresetDraftItems] = useState<
    Array<{ id: string; name: string; unitLabel: string; rate: string }>
  >([]);
  const [presetError, setPresetError] = useState<string>('');

  // Inline 1-tap rate editing on individual item rows
  const [inlineRateItemId, setInlineRateItemId] = useState<string | null>(null);
  const [inlineRateValue, setInlineRateValue] = useState<string>('');

  // Payment delete confirmation
  const [confirmDeletePayId, setConfirmDeletePayId] = useState<number | null>(
    null
  );

  // Sync activeDate if today rolls over
  useEffect(() => {
    setActiveDate(todayKey);
  }, [todayKey]);

  // Return cleanly to the horizontal Expenses Home Screen when refreshed
  useEffect(() => {
    if (resetSignal <= 0) return;
    setHomeTab('vendors');
    setOpenedVendorId(null);
    setOpenedTransportId(null);
    setTransportOpenAdd(false);
    setPanel('none');
    setPendingPreset(null);
    setPresetError('');
    setInlineRateItemId(null);
    setInlineRateValue('');
    setActiveDate(todayKey);
    setConfirmDeleteAccount(false);
    setConfirmDeletePayId(null);
    setPayError('');
    setEditError('');
    setDirectError('');
  }, [resetSignal, todayKey]);

  // If opened vendor was deleted or switched shops, return cleanly to overview
  useEffect(() => {
    if (openedVendorId && !accounts.some((a) => a.id === openedVendorId)) {
      setOpenedVendorId(null);
      setPanel('none');
    }
  }, [accounts, openedVendorId]);

  useEffect(() => {
    if (
      openedTransportId &&
      !accounts.some((a) => a.id === openedTransportId)
    ) {
      setOpenedTransportId(null);
      setTransportOpenAdd(false);
    }
  }, [accounts, openedTransportId]);

  // Reset sub-panels when changing opened vendor
  useEffect(() => {
    setPanel('none');
    setPendingPreset(null);
    setPresetError('');
    setInlineRateItemId(null);
    setInlineRateValue('');
    setConfirmDeleteAccount(false);
    setConfirmDeletePayId(null);
    setPayError('');
    setEditError('');
    setDirectError('');
  }, [openedVendorId]);

  // Precomputed horizontal summary rows for EVERY active vendor in this shop
  const overviewRows = useMemo(() => {
    return accounts.map((acc) => {
      const isTransport = isTransportExpenseAccount(acc);
      if (isTransport) {
        const dayReport = calculateTransportHubReport(acc, activeDate, 'day');
        const allReport = calculateTransportHubReport(
          acc,
          '9999-12-31',
          'all_upto'
        );
        const daySpent =
          Math.round((dayReport.totalFreight + dayReport.totalCartage) * 100) /
          100;
        const balanceDue = Math.max(0, allReport.balanceDue);

        let dailyLine = '';
        if (dayReport.deliveriesCount > 0 || dayReport.parcelsReceived > 0) {
          const bits: string[] = [
            `${formatQty(dayReport.parcelsReceived)} parcel${dayReport.parcelsReceived === 1 ? '' : 's'}`,
          ];
          if (dayReport.totalFreight > 0) {
            bits.push(`Freight ${formatRs(dayReport.totalFreight)}`);
          }
          if (dayReport.totalCartage > 0) {
            bits.push(`Auto ${formatRs(dayReport.totalCartage)}`);
          }
          if (allReport.parcelsPending > 0) {
            bits.push(`${formatQty(allReport.parcelsPending)} pending`);
          }
          dailyLine = bits.join(' · ');
        } else if (allReport.parcelsPending > 0) {
          dailyLine = `No delivery · ${formatQty(allReport.parcelsPending)} pending`;
        } else if (allReport.deliveriesCount > 0) {
          dailyLine = `No delivery · ${formatQty(allReport.parcelsReceived)} total parcels`;
        } else {
          dailyLine = 'Tap + to add first delivery';
        }

        return {
          account: acc,
          isTransport: true,
          daySpent,
          balanceDue,
          dailyLine,
          hasActivityOnDay: daySpent > 0 || dayReport.parcelsReceived > 0,
        };
      }

      const dayStats = getStandardDayStats(acc, activeDate);
      const summary = calculateExpenseAccountSummary(acc, todayKey, ymKey);
      const unitLbl = acc.unitLabel || 'unit';

      let dailyLine = '';
      if (acc.isUnitBased) {
        if (dayStats.qty > 0) {
          dailyLine = `${formatQty(dayStats.qty)} ${unitLbl}${dayStats.qty === 1 ? '' : 's'} · ${formatRs(dayStats.amount)}`;
        } else if (summary.monthExpense > 0) {
          dailyLine = `0 ${unitLbl}s · Month ${formatRs(summary.monthExpense)}`;
        } else {
          dailyLine = `0 ${unitLbl}s · Tap + to add`;
        }
      } else if (dayStats.amount > 0) {
        dailyLine = `${formatRs(dayStats.amount)} (${dayStats.count} entr${dayStats.count === 1 ? 'y' : 'ies'})`;
      } else if (summary.monthExpense > 0) {
        dailyLine = `₹0 today · Month ${formatRs(summary.monthExpense)}`;
      } else {
        dailyLine = 'Tap + to log expense';
      }

      return {
        account: acc,
        isTransport: false,
        daySpent: dayStats.amount,
        balanceDue: summary.balanceDue,
        dailyLine,
        hasActivityOnDay: dayStats.amount > 0 || dayStats.qty > 0,
      };
    });
  }, [accounts, activeDate, todayKey, ymKey]);

  const overviewTotals = useMemo(() => {
    let dayTotal = 0;
    let totalDue = 0;
    for (const r of overviewRows) {
      dayTotal += r.daySpent;
      if (r.balanceDue > 0) totalDue += r.balanceDue;
    }
    return {
      dayTotal: Math.round(dayTotal * 100) / 100,
      totalDue: Math.round(totalDue * 100) / 100,
    };
  }, [overviewRows]);

  // Opened account references
  const activeVendorAccount = useMemo(
    () => accounts.find((a) => a.id === openedVendorId) || null,
    [accounts, openedVendorId]
  );

  const activeTransportAccount = useMemo(
    () => accounts.find((a) => a.id === openedTransportId) || null,
    [accounts, openedTransportId]
  );

  const activeItems = useMemo(
    () => (activeVendorAccount ? getEffectiveAccountItems(activeVendorAccount) : []),
    [activeVendorAccount]
  );

  const activeSummary = useMemo(
    () =>
      activeVendorAccount
        ? calculateExpenseAccountSummary(activeVendorAccount, todayKey, ymKey)
        : null,
    [activeVendorAccount, todayKey, ymKey]
  );

  const dayItemStats = useMemo(() => {
    const qtyByItem: Record<string, number> = {};
    const amtByItem: Record<string, number> = {};
    let totalDayQty = 0;
    let totalDayAmt = 0;

    if (!activeVendorAccount) {
      return { qtyByItem, amtByItem, totalDayQty: 0, totalDayAmt: 0 };
    }

    for (const entry of activeVendorAccount.entries) {
      if (entry.type !== 'expense' || entry.date !== activeDate) continue;
      const key = entry.itemId || activeItems[0]?.id || 'default';
      const q = Number(entry.qty) || 0;
      const a = Number(entry.amount) || 0;
      qtyByItem[key] = Math.round(((qtyByItem[key] || 0) + q) * 100) / 100;
      amtByItem[key] = Math.round(((amtByItem[key] || 0) + a) * 100) / 100;
      totalDayQty += q;
      totalDayAmt += a;
    }

    return {
      qtyByItem,
      amtByItem,
      totalDayQty: Math.round(totalDayQty * 100) / 100,
      totalDayAmt: Math.round(totalDayAmt * 100) / 100,
    };
  }, [activeVendorAccount, activeDate, activeItems]);

  const dailyHistory = useMemo(
    () =>
      activeVendorAccount
        ? groupExpenseEntriesByDate(activeVendorAccount.entries)
        : [],
    [activeVendorAccount]
  );

  // Open an account (either standard vendor or full-screen Transport App)
  const openAccount = (acc: ShopExpenseAccount, quickAdd = false) => {
    if (isTransportExpenseAccount(acc)) {
      setTransportOpenAdd(quickAdd);
      setOpenedTransportId(acc.id);
    } else {
      setOpenedVendorId(acc.id);
      setPanel('none');
    }
  };

  // Create vendor from preset (for unit-based presets, let each shop set its own rates like ₹5 tea first!)
  const handleCreateVendorPreset = (preset: ShopExpensePreset) => {
    if (readOnly) return;

    // Avoid duplicate preset accounts — if already created, open it directly!
    const existing = accounts.find((a) =>
      preset.id === 'transport'
        ? isTransportExpenseAccount(a)
        : a.name.trim().toLowerCase() === preset.name.trim().toLowerCase()
    );
    if (existing) {
      setPanel('none');
      setPendingPreset(null);
      openAccount(existing, false);
      onToast(`Opened ${existing.name}`);
      return;
    }

    // For unit-based presets (Tea & Coffee, Water, Snacks, Milk), let the shopkeeper customize rates first
    if (preset.isUnitBased && preset.items && preset.items.length > 0) {
      setPendingPreset(preset);
      setPresetDraftItems(
        preset.items.map((it) => ({
          id: it.id,
          name: it.name,
          unitLabel: it.unitLabel,
          rate: String(it.rate),
        }))
      );
      setPresetError('');
      setPanel('new_vendor');
      return;
    }

    const now = Date.now();
    const isTransportPreset = preset.id === 'transport';
    const created: ShopExpenseAccount = {
      id: isTransportPreset
        ? `trp_${now}_${Math.random().toString(36).slice(2, 6)}`
        : makeExpenseAccountId(),
      name: preset.name,
      unitLabel: preset.unitLabel,
      unitRate: preset.unitRate,
      isUnitBased: preset.isUnitBased,
      items: preset.items ? preset.items.map((it) => ({ ...it })) : undefined,
      entries: [],
      createdAt: now,
      updatedAt: now,
    };
    onCreateAccount(created);
    setPanel('none');
    setPendingPreset(null);
    if (isTransportPreset) {
      setTransportOpenAdd(false);
      setOpenedTransportId(created.id);
    } else {
      setOpenedVendorId(created.id);
    }
    onToast(`${created.name} added`);
  };

  // Confirm creating unit-based preset with this shop's custom rates
  const handleConfirmPresetCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !pendingPreset) return;

    const cleaned: ShopExpenseItem[] = [];
    for (const row of presetDraftItems) {
      const nm = row.name.trim();
      const rt = Number(row.rate);
      if (!nm) continue;
      if (!Number.isFinite(rt) || rt <= 0) {
        setPresetError(`Enter a valid rate for "${nm}".`);
        return;
      }
      cleaned.push({
        id: row.id || makeExpenseItemId(nm),
        name: nm.slice(0, 60),
        unitLabel: row.unitLabel.trim().slice(0, 20) || pendingPreset.unitLabel,
        rate: Math.round(rt * 100) / 100,
      });
    }
    if (cleaned.length === 0) {
      setPresetError('Keep at least one item.');
      return;
    }

    const now = Date.now();
    const created: ShopExpenseAccount = {
      id: makeExpenseAccountId(),
      name: pendingPreset.name,
      unitLabel: cleaned[0].unitLabel,
      unitRate: cleaned[0].rate,
      isUnitBased: true,
      items: cleaned,
      entries: [],
      createdAt: now,
      updatedAt: now,
    };
    onCreateAccount(created);
    setPendingPreset(null);
    setPresetDraftItems([]);
    setPresetError('');
    setPanel('none');
    setOpenedVendorId(created.id);
    onToast(`${created.name} added with your shop rates`);
  };

  // Inline 1-tap rate save for a single item inside the vendor detail screen
  const handleSaveInlineRate = (item: ShopExpenseItem) => {
    if (readOnly || !activeVendorAccount) return;
    const rt = Number(inlineRateValue);
    if (!Number.isFinite(rt) || rt <= 0) {
      onToast('Enter a valid rate greater than ₹0');
      return;
    }
    const cleanRate = Math.round(rt * 100) / 100;
    const nextItems = activeItems.map((it) =>
      it.id === item.id ? { ...it, rate: cleanRate } : it
    );
    // Also recalculate currently selected day's entries for this item at the new rate; keep past days' history unchanged
    const nextEntries = activeVendorAccount.entries.map((entry) => {
      if (
        entry.type === 'expense' &&
        entry.date === activeDate &&
        (entry.itemId === item.id || (!entry.itemId && item.id === 'default'))
      ) {
        const q = Number(entry.qty) || 0;
        return {
          ...entry,
          unitRate: cleanRate,
          amount: Math.round(q * cleanRate * 100) / 100,
        };
      }
      return entry;
    });

    onUpdateAccount({
      ...activeVendorAccount,
      unitRate: nextItems[0]?.rate ?? cleanRate,
      unitLabel: nextItems[0]?.unitLabel ?? activeVendorAccount.unitLabel,
      items: nextItems,
      entries: nextEntries,
      updatedAt: Date.now(),
    });
    setInlineRateItemId(null);
    setInlineRateValue('');
    onToast(`${item.name} rate set to ${formatRs(cleanRate)}/${item.unitLabel}`);
  };

  // Create custom vendor
  const handleCreateCustomVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const cleanName = vendorName.trim();
    if (!cleanName) {
      setVendorError('Enter vendor or expense name.');
      return;
    }
    let rateNum = 0;
    let cleanUnit = '₹';
    let items: ShopExpenseItem[] | undefined;

    if (vendorIsUnit) {
      rateNum = Number(vendorRate);
      if (!Number.isFinite(rateNum) || rateNum <= 0) {
        setVendorError('Enter a valid price per unit.');
        return;
      }
      cleanUnit = vendorUnit.trim().slice(0, 20) || 'unit';
      const itemLabel = vendorItemName.trim().slice(0, 60) || cleanName;
      items = [
        {
          id: makeExpenseItemId(itemLabel),
          name: itemLabel,
          unitLabel: cleanUnit,
          rate: Math.round(rateNum * 100) / 100,
        },
      ];
    }

    const now = Date.now();
    const created: ShopExpenseAccount = {
      id: makeExpenseAccountId(),
      name: cleanName.slice(0, 80),
      unitLabel: cleanUnit,
      unitRate: vendorIsUnit ? Math.round(rateNum * 100) / 100 : 0,
      isUnitBased: vendorIsUnit,
      items,
      entries: [],
      createdAt: now,
      updatedAt: now,
    };
    onCreateAccount(created);
    setOpenedVendorId(created.id);
    setVendorName('');
    setVendorItemName('');
    setVendorUnit('jar');
    setVendorRate('30');
    setVendorError('');
    setPanel('none');
    onToast(`${created.name} added`);
  };

  // Increment/decrement item qty for activeVendorAccount on activeDate
  const handleStepItem = (item: ShopExpenseItem, delta: number) => {
    if (readOnly || !activeVendorAccount) return;
    const matching = activeVendorAccount.entries.filter(
      (e) =>
        e.type === 'expense' &&
        e.date === activeDate &&
        (e.itemId === item.id || (!e.itemId && item.id === 'default'))
    );
    const currentQty = matching.reduce((s, e) => s + (Number(e.qty) || 0), 0);
    const nextQty = Math.max(0, Math.round((currentQty + delta) * 100) / 100);
    if (nextQty === currentQty) return;

    const others = activeVendorAccount.entries.filter(
      (e) =>
        !(
          e.type === 'expense' &&
          e.date === activeDate &&
          (e.itemId === item.id || (!e.itemId && item.id === 'default'))
        )
    );

    const now = Date.now();
    if (nextQty === 0) {
      onUpdateAccount({
        ...activeVendorAccount,
        entries: others,
        updatedAt: now,
      });
      return;
    }

    const mergedEntry: ShopExpenseEntry = {
      id: matching[0]?.id || now + Math.floor(Math.random() * 1000),
      type: 'expense',
      date: activeDate,
      itemId: item.id,
      itemName: item.name,
      qty: nextQty,
      unitRate: item.rate,
      amount: Math.round(nextQty * item.rate * 100) / 100,
      createdAt: matching[0]?.createdAt || now,
    };
    onUpdateAccount({
      ...activeVendorAccount,
      entries: [...others, mergedEntry],
      updatedAt: now,
    });
  };

  // Add direct ₹ expense
  const handleAddDirectExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !activeVendorAccount) return;
    const amt = Number(directAmt);
    if (!Number.isFinite(amt) || amt <= 0) {
      setDirectError('Enter a valid amount.');
      return;
    }
    const cleanAmt = Math.round(amt * 100) / 100;
    const now = Date.now();
    const entry: ShopExpenseEntry = {
      id: now + Math.floor(Math.random() * 1000),
      type: 'expense',
      date: activeDate,
      amount: cleanAmt,
      note: directNote.trim() || undefined,
      createdAt: now,
    };
    onUpdateAccount({
      ...activeVendorAccount,
      entries: [...activeVendorAccount.entries, entry],
      updatedAt: now,
    });
    setDirectAmt('');
    setDirectNote('');
    setDirectError('');
    onToast(`${formatRs(cleanAmt)} added`);
  };

  // Record payment for activeVendorAccount
  const handleSavePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !activeVendorAccount || !activeSummary) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setPayError('Enter a valid payment amount.');
      return;
    }
    const cleanAmt = Math.round(amt * 100) / 100;
    const now = Date.now();
    const entry: ShopExpenseEntry = {
      id: now + Math.floor(Math.random() * 1000),
      type: 'payment',
      date: payDate || todayKey,
      amount: cleanAmt,
      note: payNote.trim() || undefined,
      createdAt: now,
    };
    const nextDue = Math.round((activeSummary.balanceDue - cleanAmt) * 100) / 100;
    onUpdateAccount({
      ...activeVendorAccount,
      entries: [...activeVendorAccount.entries, entry],
      updatedAt: now,
    });
    setPayAmount('');
    setPayNote('');
    setPayError('');
    setPanel('none');
    onToast(
      `Paid ${formatRs(cleanAmt)} · ${
        nextDue > 0 ? `Due ${formatRs(nextDue)}` : 'Settled'
      }`
    );
  };

  // Save edited rates/items
  const handleSaveRates = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !activeVendorAccount) return;
    const cleanName = editName.trim();
    if (!cleanName) {
      setEditError('Account name is required.');
      return;
    }

    let nextItems: ShopExpenseItem[] | undefined;
    let primaryUnit = activeVendorAccount.unitLabel;
    let primaryRate = activeVendorAccount.unitRate;

    if (activeVendorAccount.isUnitBased) {
      const cleaned: ShopExpenseItem[] = [];
      for (const row of editItems) {
        const nm = row.name.trim();
        const rt = Number(row.rate);
        if (!nm) continue;
        if (!Number.isFinite(rt) || rt <= 0) {
          setEditError(`Enter a valid price for "${nm}".`);
          return;
        }
        cleaned.push({
          id: row.id || makeExpenseItemId(nm),
          name: nm.slice(0, 60),
          unitLabel: row.unitLabel.trim().slice(0, 20) || 'cup',
          rate: Math.round(rt * 100) / 100,
        });
      }
      if (cleaned.length === 0) {
        setEditError('Keep at least one item.');
        return;
      }
      nextItems = cleaned;
      primaryUnit = cleaned[0].unitLabel;
      primaryRate = cleaned[0].rate;
    }

    onUpdateAccount({
      ...activeVendorAccount,
      name: cleanName.slice(0, 80),
      unitLabel: activeVendorAccount.isUnitBased ? primaryUnit : '₹',
      unitRate: activeVendorAccount.isUnitBased ? primaryRate : 0,
      items: activeVendorAccount.isUnitBased ? nextItems : undefined,
      updatedAt: Date.now(),
    });
    setPanel('none');
    setEditError('');
    onToast('Rates updated');
  };

  const handleDeleteEntry = (entryId: number) => {
    if (readOnly || !activeVendorAccount) return;
    onUpdateAccount({
      ...activeVendorAccount,
      entries: activeVendorAccount.entries.filter((e) => e.id !== entryId),
      updatedAt: Date.now(),
    });
    setConfirmDeletePayId(null);
    onToast('Entry removed');
  };

  const handleCopyVendorSummary = async () => {
    if (!activeVendorAccount || !activeSummary) return;
    const lines: string[] = [
      `*${activeVendorAccount.name}${activeShopName ? ` — ${activeShopName}` : ''}*`,
      `Total Billed: ${formatRs(activeSummary.totalExpense)}`,
      `Total Paid: ${formatRs(activeSummary.totalPaid)}`,
      `${activeSummary.balanceDue >= 0 ? 'Balance Due' : 'Advance Credit'}: ${formatRs(Math.abs(activeSummary.balanceDue))}`,
    ];
    if (dailyHistory.length > 0) {
      lines.push('');
      lines.push('*Recent Activity:*');
      for (const day of dailyHistory.slice(0, 7)) {
        if (day.totalExpense > 0) {
          lines.push(
            `• ${formatDateShort(day.date, todayKey)}: ${formatRs(day.totalExpense)}`
          );
        }
        for (const p of day.entries.filter((e) => e.type === 'payment')) {
          lines.push(
            `• ${formatDateShort(day.date, todayKey)}: Paid ${formatRs(p.amount)}`
          );
        }
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onToast('Summary copied');
    } catch {
      onToast('Copy failed');
    }
  };

  const openEditRates = () => {
    if (!activeVendorAccount) return;
    setEditName(activeVendorAccount.name);
    setEditItems(
      activeItems.map((it) => ({
        id: it.id,
        name: it.name,
        unitLabel: it.unitLabel,
        rate: String(it.rate),
      }))
    );
    setEditError('');
    setConfirmDeleteAccount(false);
    setPanel((prev) => (prev === 'edit_rates' ? 'none' : 'edit_rates'));
  };

  const openPay = () => {
    setPayAmount('');
    setPayDate(todayKey);
    setPayNote('');
    setPayError('');
    setPanel((prev) => (prev === 'pay' ? 'none' : 'pay'));
  };

  // ==================== FULL-SCREEN ATTENDANCE-STYLE TRANSPORT APP ====================
  const transportPortal = activeTransportAccount ? (
    <TransportFreightPanel
      account={activeTransportAccount}
      activeShopName={activeShopName}
      todayKey={todayKey}
      ymKey={ymKey}
      readOnly={readOnly}
      initialDate={activeDate}
      initialOpenAdd={transportOpenAdd}
      onClose={() => {
        setOpenedTransportId(null);
        setTransportOpenAdd(false);
      }}
      onAddEntry={(entry, toastMsg) => {
        if (readOnly) return;
        onUpdateAccount({
          ...activeTransportAccount,
          entries: [...activeTransportAccount.entries, entry],
          updatedAt: Date.now(),
        });
        onToast(toastMsg);
      }}
      onUpdateEntry={(updated, extraEntry, toastMsg) => {
        if (readOnly) return;
        onUpdateAccount({
          ...activeTransportAccount,
          entries: [
            ...activeTransportAccount.entries.map((e) =>
              e.id === updated.id ? updated : e
            ),
            ...(extraEntry ? [extraEntry] : []),
          ],
          updatedAt: Date.now(),
        });
        if (toastMsg) onToast(toastMsg);
      }}
      onDeleteEntry={(entryId) => {
        if (readOnly) return;
        onUpdateAccount({
          ...activeTransportAccount,
          entries: activeTransportAccount.entries.filter((e) => e.id !== entryId),
          updatedAt: Date.now(),
        });
        onToast('Entry deleted');
      }}
      onToast={onToast}
    />
  ) : null;

  // ==================== VIEW 2: FOCUSED VENDOR DETAIL (TEA / WATER / OTHER) ====================
  if (activeVendorAccount && activeSummary) {
    const parsedPay = Number(payAmount);
    const dueAfterPay =
      Number.isFinite(parsedPay) && parsedPay > 0
        ? Math.round((activeSummary.balanceDue - parsedPay) * 100) / 100
        : null;

    return (
      <div className="space-y-3">
        {transportPortal}

        {/* Back to All Expenses Bar */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setOpenedVendorId(null)}
            className="touch-manipulation inline-flex min-h-[38px] items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>All Expenses</span>
          </button>
          <span className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
            {activeVendorAccount.name}
          </span>
        </div>

        {/* Balance Card + Pay & Rates */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {activeSummary.balanceDue > 0
                  ? 'Balance Due'
                  : activeSummary.balanceDue < 0
                    ? 'Advance Credit'
                    : 'Settled'}
              </div>
              <div
                className={`font-mono-num mt-0.5 text-3xl font-extrabold tracking-tight tabular-nums ${
                  activeSummary.balanceDue > 0
                    ? 'text-amber-700 dark:text-amber-400'
                    : activeSummary.balanceDue < 0
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {formatRs(Math.abs(activeSummary.balanceDue))}
              </div>
              <div className="font-mono-num mt-1 text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                Billed {formatRs(activeSummary.totalExpense)} · Paid{' '}
                {formatRs(activeSummary.totalPaid)}
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-2">
              {!readOnly && (
                <button
                  type="button"
                  onClick={openPay}
                  className="touch-manipulation inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
                >
                  <Wallet className="h-4 w-4" />
                  <span>Pay</span>
                </button>
              )}
              <div className="flex items-center gap-1">
                {!readOnly && (
                  <button
                    type="button"
                    onClick={openEditRates}
                    className="touch-manipulation inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Rates</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopyVendorSummary}
                  className="touch-manipulation inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </button>
              </div>
            </div>
          </div>

          {/* Inline Pay Drawer */}
          {panel === 'pay' && !readOnly && (
            <form
              onSubmit={handleSavePayment}
              className="mt-4 space-y-2.5 border-t border-slate-100 pt-3.5 dark:border-slate-800"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Record Payment
                </span>
                <button
                  type="button"
                  onClick={() => setPanel('none')}
                  aria-label="Close payment form"
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="1"
                  step="any"
                  placeholder="Amount (₹)"
                  value={payAmount}
                  onChange={(e) => {
                    setPayAmount(e.target.value);
                    setPayError('');
                  }}
                  className="font-mono-num min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <input
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              {activeSummary.balanceDue > 0 && (
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => setPayAmount(String(activeSummary.balanceDue))}
                    className="font-bold text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    Fill Full Due ({formatRs(activeSummary.balanceDue)})
                  </button>
                  {dueAfterPay !== null && (
                    <span className="font-mono-num text-slate-500 tabular-nums dark:text-slate-400">
                      After pay: {formatRs(Math.max(0, dueAfterPay))}
                    </span>
                  )}
                </div>
              )}

              <input
                type="text"
                placeholder="Note (optional, e.g. Cash / UPI)"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                maxLength={120}
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />

              {payError && (
                <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {payError}
                </div>
              )}

              <button
                type="submit"
                className="touch-manipulation flex min-h-[44px] w-full items-center justify-center rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Save Payment
              </button>
            </form>
          )}

          {/* Inline Edit Rates & Delete Account Drawer */}
          {panel === 'edit_rates' && !readOnly && (
            <form
              onSubmit={handleSaveRates}
              className="mt-4 space-y-2.5 border-t border-slate-100 pt-3.5 dark:border-slate-800"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Edit Account & Rates
                </span>
                <button
                  type="button"
                  onClick={() => setPanel('none')}
                  aria-label="Close rates editor"
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <input
                type="text"
                value={editName}
                onChange={(e) => {
                  setEditName(e.target.value);
                  setEditError('');
                }}
                placeholder="Account name"
                maxLength={80}
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />

              {activeVendorAccount.isUnitBased && (
                <div className="space-y-2">
                  <div className="grid grid-cols-12 gap-1.5 px-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    <span className="col-span-5">Item</span>
                    <span className="col-span-3">Unit</span>
                    <span className="col-span-3">Rate (₹)</span>
                    <span className="col-span-1" />
                  </div>
                  {editItems.map((row, idx) => (
                    <div
                      key={row.id || idx}
                      className="grid grid-cols-12 items-center gap-1.5"
                    >
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) =>
                          setEditItems((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, name: e.target.value } : it
                            )
                          )
                        }
                        placeholder="Item"
                        className="col-span-5 min-h-[40px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                      <input
                        type="text"
                        value={row.unitLabel}
                        onChange={(e) =>
                          setEditItems((prev) =>
                            prev.map((it, i) =>
                              i === idx
                                ? { ...it, unitLabel: e.target.value }
                                : it
                            )
                          )
                        }
                        placeholder="cup"
                        className="col-span-3 min-h-[40px] rounded-xl border border-slate-200 bg-white px-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                      <input
                        type="number"
                        min="0.5"
                        step="any"
                        value={row.rate}
                        onChange={(e) =>
                          setEditItems((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, rate: e.target.value } : it
                            )
                          )
                        }
                        placeholder="₹"
                        className="font-mono-num col-span-3 min-h-[40px] rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                      <button
                        type="button"
                        disabled={editItems.length <= 1}
                        onClick={() =>
                          setEditItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Remove item"
                        className="col-span-1 flex h-9 items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 disabled:opacity-30"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        setEditItems((prev) => [
                          ...prev,
                          {
                            id: makeExpenseItemId(`item_${prev.length + 1}`),
                            name: '',
                            unitLabel: activeVendorAccount.unitLabel || 'cup',
                            rate: '5',
                          },
                        ])
                      }
                      className="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      + Add Item
                    </button>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      Saved for this shop only
                    </span>
                  </div>
                </div>
              )}

              {editError && (
                <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {editError}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                {confirmDeleteAccount ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteAccount(activeVendorAccount.id);
                        setOpenedVendorId(null);
                        setPanel('none');
                        onToast(`${activeVendorAccount.name} deleted`);
                      }}
                      className="touch-manipulation min-h-[38px] rounded-xl bg-rose-600 px-3 text-xs font-bold text-white"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteAccount(false)}
                      className="touch-manipulation min-h-[38px] rounded-xl bg-slate-100 px-3 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAccount(true)}
                    className="touch-manipulation inline-flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                )}

                <button
                  type="submit"
                  className="touch-manipulation min-h-[42px] rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  Save Changes
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Daily Entry Card (< Date > + Steppers or Direct Amount) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveDate((d) => shiftDateKey(d, -1))}
              aria-label="Previous day"
              className="touch-manipulation flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex flex-col items-center">
              <label className="relative touch-manipulation inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-extrabold text-slate-900 hover:bg-slate-100 dark:text-white dark:hover:bg-slate-800">
                <span>{formatDateShort(activeDate, todayKey)}</span>
                <CalendarDays className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                <input
                  type="date"
                  value={activeDate}
                  onChange={(e) => {
                    if (e.target.value) setActiveDate(e.target.value);
                  }}
                  aria-label="Select expense date"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0"
                />
              </label>
              <div className="font-mono-num text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                Day total: {formatRs(dayItemStats.totalDayAmt)}
                {activeDate !== todayKey && (
                  <>
                    {' · '}
                    <button
                      type="button"
                      onClick={() => setActiveDate(todayKey)}
                      className="font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Today
                    </button>
                  </>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveDate((d) => shiftDateKey(d, 1))}
              aria-label="Next day"
              className="touch-manipulation flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {activeVendorAccount.isUnitBased ? (
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {activeItems.map((item) => {
                const qty = dayItemStats.qtyByItem[item.id] || 0;
                const amt = dayItemStats.amtByItem[item.id] || 0;
                const isEditingInline = inlineRateItemId === item.id;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {item.name}
                      </div>
                      {isEditingInline && !readOnly ? (
                        <form
                          onSubmit={(ev) => {
                            ev.preventDefault();
                            handleSaveInlineRate(item);
                          }}
                          className="mt-1 flex items-center gap-1.5"
                        >
                          <div className="relative w-20">
                            <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                              ₹
                            </span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0.5"
                              step="any"
                              autoFocus
                              value={inlineRateValue}
                              onChange={(ev) =>
                                setInlineRateValue(ev.target.value)
                              }
                              aria-label={`${item.name} rate`}
                              className="font-mono-num h-8 w-full rounded-lg border border-indigo-400 bg-white pl-5 pr-1.5 text-xs font-extrabold text-slate-900 tabular-nums outline-none dark:border-indigo-500 dark:bg-slate-950 dark:text-white"
                            />
                          </div>
                          <button
                            type="submit"
                            aria-label="Save rate"
                            className="touch-manipulation flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Cancel rate edit"
                            onClick={() => {
                              setInlineRateItemId(null);
                              setInlineRateValue('');
                            }}
                            className="touch-manipulation flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </form>
                      ) : (
                        <div className="font-mono-num mt-0.5 flex flex-wrap items-center gap-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                          {!readOnly ? (
                            <button
                              type="button"
                              onClick={() => {
                                setInlineRateItemId(item.id);
                                setInlineRateValue(String(item.rate));
                              }}
                              title="Tap to change rate for this shop"
                              className="touch-manipulation inline-flex items-center gap-1 rounded-md px-1 -ml-1 py-0.5 font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
                            >
                              <span>
                                {formatRs(item.rate)} / {item.unitLabel}
                              </span>
                              <Edit3 className="h-3 w-3 opacity-80" />
                            </button>
                          ) : (
                            <span>
                              {formatRs(item.rate)} / {item.unitLabel}
                            </span>
                          )}
                          {qty > 0 ? <span>· {formatRs(amt)}</span> : null}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={readOnly || qty <= 0}
                        onClick={() => handleStepItem(item, -1)}
                        aria-label={`Remove one ${item.name}`}
                        className="touch-manipulation flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-35 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="font-mono-num w-8 text-center text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {formatQty(qty)}
                      </span>
                      <button
                        type="button"
                        disabled={readOnly}
                        onClick={() => handleStepItem(item, 1)}
                        aria-label={`Add one ${item.name}`}
                        className="touch-manipulation flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white transition-colors hover:bg-indigo-700 disabled:opacity-35"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            !readOnly && (
              <form
                onSubmit={handleAddDirectExpense}
                className="mt-3.5 space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="number"
                    min="1"
                    step="any"
                    placeholder="Expense amount (₹)"
                    value={directAmt}
                    onChange={(e) => {
                      setDirectAmt(e.target.value);
                      setDirectError('');
                    }}
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <input
                    type="text"
                    placeholder="What was this for? (optional)"
                    value={directNote}
                    onChange={(e) => setDirectNote(e.target.value)}
                    maxLength={120}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                {directError && (
                  <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {directError}
                  </div>
                )}
                <button
                  type="submit"
                  className="touch-manipulation flex min-h-[44px] w-full items-center justify-center rounded-xl bg-indigo-600 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  Add Expense
                </button>
              </form>
            )
          )}
        </section>

        {/* Clean Day-Wise History */}
        {dailyHistory.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Daily History
            </h2>
            <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
              {dailyHistory.map((day) => {
                const dayExpenses = day.entries.filter(
                  (e) => e.type === 'expense'
                );
                const dayPayments = day.entries.filter(
                  (e) => e.type === 'payment'
                );
                return (
                  <React.Fragment key={day.date}>
                    {day.totalExpense > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveDate(day.date)}
                        className="touch-manipulation flex min-h-[52px] w-full items-center justify-between gap-3 py-2.5 text-left"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-white">
                            {formatDateShort(day.date, todayKey)}
                          </div>
                          <div className="font-mono-num mt-0.5 truncate text-xs text-slate-500 tabular-nums dark:text-slate-400">
                            {dayExpenses
                              .map((ex) =>
                                ex.qty && ex.itemName
                                  ? `${formatQty(ex.qty)} ${ex.itemName}`
                                  : ex.note || formatRs(ex.amount)
                              )
                              .join(' · ')}
                          </div>
                        </div>
                        <span className="font-mono-num shrink-0 text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                          {formatRs(day.totalExpense)}
                        </span>
                      </button>
                    )}

                    {dayPayments.map((pay) => (
                      <div
                        key={pay.id}
                        className="flex min-h-[52px] items-center justify-between gap-3 py-2.5"
                      >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                          Payment · {formatDateShort(day.date, todayKey)}
                        </div>
                        {pay.note && (
                          <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                            {pay.note}
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-mono-num text-sm font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                          −{formatRs(pay.amount)}
                        </span>
                        {!readOnly &&
                          (confirmDeletePayId === pay.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteEntry(pay.id)}
                                aria-label="Confirm delete payment"
                                className="touch-manipulation flex h-8 w-8 items-center justify-center rounded-lg bg-rose-600 text-white"
                              >
                                <Check className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePayId(null)}
                                aria-label="Cancel delete payment"
                                className="touch-manipulation flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              aria-label="Delete payment"
                              onClick={() => setConfirmDeletePayId(pay.id)}
                              className="touch-manipulation flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          ))}
                      </div>
                    </div>
                  ))}
                  </React.Fragment>
                );
              })}
            </div>
          </section>
        )}
      </div>
    );
  }

  // ==================== VIEW 1: MAIN HORIZONTAL DAILY SUMMARY OVERVIEW ====================
  return (
    <div className="space-y-3.5">
      {transportPortal}

      {/* Top Header: Shop Expenses / Cash Galla + Add Vendor Button */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="min-w-0">
          <h1 className="font-display truncate text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
            {activeHomeTab === 'galla'
              ? activeShopName
                ? `${activeShopName} Cash Galla`
                : 'Daily Cash Counter (Galla)'
              : activeShopName
                ? `${activeShopName} Expenses`
                : 'Shop Expenses'}
          </h1>
          <div className="font-mono-num text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
            {activeHomeTab === 'galla' ? (
              'Opening, Sales, Auto Cash Out & Night Tally'
            ) : (
              <>
                {accounts.length} account{accounts.length === 1 ? '' : 's'}
                {overviewTotals.totalDue > 0
                  ? ` · Total Due ${formatRs(overviewTotals.totalDue)}`
                  : ' · All Settled'}
              </>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {hideGallaTab && onOpenCashGalla && (
            <button
              type="button"
              onClick={onOpenCashGalla}
              className="touch-manipulation inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 transition-colors hover:bg-emerald-100 whitespace-nowrap dark:border-emerald-800/80 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <Banknote className="h-4 w-4" />
              <span>Galla</span>
            </button>
          )}
          {!readOnly && activeHomeTab === 'vendors' && (
            <button
              type="button"
              onClick={() => {
                setVendorError('');
                setPendingPreset(null);
                setPresetError('');
                setPanel((prev) => (prev === 'new_vendor' ? 'none' : 'new_vendor'));
              }}
              className={`touch-manipulation inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors whitespace-nowrap ${
                panel === 'new_vendor'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-indigo-600 text-white hover:bg-indigo-700'
              }`}
            >
              {panel === 'new_vendor' ? (
                <X className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              <span>Add Vendor</span>
            </button>
          )}
        </div>
      </div>

      {/* Clean 2-Mode Switcher: Vendors & Expenses | Cash Counter (Galla) — shown only when Galla is not a separate tab */}
      {!hideGallaTab && onSaveCashCounterDay && (() => {
        const todayRec = cashCounterRecords[activeDate];
        const todayGallaClosing = todayRec
          ? computeCashCounterSummary(
              todayRec,
              computeAutoDailyCashOutflows(activeDate, accounts, staffAccounts)
            ).expectedClosing
          : null;
        return (
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setHomeTab('vendors')}
              className={`touch-manipulation flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-all ${
                activeHomeTab === 'vendors'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Receipt className="h-3.5 w-3.5 shrink-0" />
              <span>Vendors &amp; Bills</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setHomeTab('galla');
                setPanel('none');
              }}
              className={`touch-manipulation flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-all ${
                activeHomeTab === 'galla'
                  ? 'bg-white text-emerald-700 shadow-xs dark:bg-slate-900 dark:text-emerald-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Banknote className="h-3.5 w-3.5 shrink-0" />
              <span>Cash Galla</span>
              {todayGallaClosing !== null && (
                <span className="font-mono-num rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 tabular-nums dark:bg-emerald-950/60 dark:text-emerald-300">
                  {formatRs(todayGallaClosing)}
                </span>
              )}
            </button>
          </div>
        );
      })()}

      {activeHomeTab === 'galla' && onSaveCashCounterDay ? (
        <ShopCashCounterPanel
          records={cashCounterRecords}
          shopExpenses={accounts}
          staffAccounts={staffAccounts}
          activeShopName={activeShopName}
          todayKey={todayKey}
          activeDate={activeDate}
          onChangeActiveDate={setActiveDate}
          readOnly={readOnly}
          onSaveDay={onSaveCashCounterDay}
          onToast={onToast}
        />
      ) : (
        <>

      {/* Add Vendor Drawer (Includes Tea & Coffee, Transport & Freight, Water, Snacks, Milk, Other, Custom) */}
      {panel === 'new_vendor' && !readOnly && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          {pendingPreset ? (
            <form onSubmit={handleConfirmPresetCreate} className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Set {pendingPreset.name} Rates
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Enter your shop&apos;s rate (e.g. ₹5, ₹7, ₹10) — saved for{' '}
                    {activeShopName || 'this shop'} only.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPendingPreset(null);
                    setPresetError('');
                  }}
                  aria-label="Back to vendor list"
                  className="touch-manipulation flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-12 gap-1.5 px-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  <span className="col-span-5">Item</span>
                  <span className="col-span-3">Unit</span>
                  <span className="col-span-3">Rate (₹)</span>
                  <span className="col-span-1" />
                </div>
                {presetDraftItems.map((row, idx) => (
                  <div
                    key={row.id || idx}
                    className="grid grid-cols-12 items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) =>
                        setPresetDraftItems((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, name: e.target.value } : it
                          )
                        )
                      }
                      placeholder="Item name"
                      className="col-span-5 min-h-[42px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <input
                      type="text"
                      value={row.unitLabel}
                      onChange={(e) =>
                        setPresetDraftItems((prev) =>
                          prev.map((it, i) =>
                            i === idx
                              ? { ...it, unitLabel: e.target.value }
                              : it
                          )
                        )
                      }
                      placeholder="cup"
                      className="col-span-3 min-h-[42px] rounded-xl border border-slate-200 bg-white px-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0.5"
                      step="any"
                      value={row.rate}
                      onChange={(e) => {
                        setPresetDraftItems((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, rate: e.target.value } : it
                          )
                        );
                        setPresetError('');
                      }}
                      placeholder="₹"
                      className="font-mono-num col-span-3 min-h-[42px] rounded-xl border border-indigo-200 bg-indigo-50/30 px-2 text-xs font-extrabold text-slate-900 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-indigo-800 dark:bg-slate-950 dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={presetDraftItems.length <= 1}
                      onClick={() =>
                        setPresetDraftItems((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      aria-label="Remove item"
                      className="col-span-1 flex h-9 items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 disabled:opacity-30"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setPresetDraftItems((prev) => [
                      ...prev,
                      {
                        id: makeExpenseItemId(`item_${prev.length + 1}`),
                        name: '',
                        unitLabel: pendingPreset.unitLabel || 'cup',
                        rate: '5',
                      },
                    ])
                  }
                  className="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  + Add Another Item
                </button>
              </div>

              {presetError && (
                <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {presetError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPendingPreset(null);
                    setPresetError('');
                  }}
                  className="touch-manipulation min-h-[42px] rounded-xl bg-slate-100 px-3.5 text-xs font-bold text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="touch-manipulation inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  <Check className="h-4 w-4" />
                  <span>Save Rates &amp; Add</span>
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Add Expense / Vendor
                </h2>
                <button
                  type="button"
                  onClick={() => setPanel('none')}
                  aria-label="Close"
                  className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {SHOP_EXPENSE_PRESETS.map((preset) => {
                  const alreadyAdded = accounts.some((a) =>
                    preset.id === 'transport'
                      ? isTransportExpenseAccount(a)
                      : a.name.trim().toLowerCase() ===
                        preset.name.trim().toLowerCase()
                  );
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleCreateVendorPreset(preset)}
                      className="touch-manipulation flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-left text-xs font-bold text-slate-800 transition-colors hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <span className="truncate">{preset.shortLabel}</span>
                      <span
                        className={`shrink-0 text-[11px] font-bold ${
                          alreadyAdded
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-indigo-600 dark:text-indigo-400'
                        }`}
                      >
                        {alreadyAdded ? 'Open' : '+ Add'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <form
                onSubmit={handleCreateCustomVendor}
                className="mt-3.5 space-y-2.5 border-t border-slate-100 pt-3.5 dark:border-slate-800"
              >
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Or create a custom vendor:
                </div>
                <input
                  type="text"
                  placeholder="Vendor name (e.g. Electricity, Packaging, Canteen)"
                  value={vendorName}
                  onChange={(e) => {
                    setVendorName(e.target.value);
                    setVendorError('');
                  }}
                  maxLength={80}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setVendorIsUnit(true)}
                    className={`touch-manipulation min-h-[40px] rounded-xl border text-xs font-bold ${
                      vendorIsUnit
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                    }`}
                  >
                    Per-Unit Rate
                  </button>
                  <button
                    type="button"
                    onClick={() => setVendorIsUnit(false)}
                    className={`touch-manipulation min-h-[40px] rounded-xl border text-xs font-bold ${
                      !vendorIsUnit
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                    }`}
                  >
                    Direct ₹ Amount
                  </button>
                </div>
                {vendorIsUnit && (
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Item (e.g. Tea)"
                      value={vendorItemName}
                      onChange={(e) => setVendorItemName(e.target.value)}
                      className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <input
                      type="text"
                      placeholder="Unit (cup)"
                      value={vendorUnit}
                      onChange={(e) => setVendorUnit(e.target.value)}
                      className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0.5"
                      step="any"
                      placeholder="Rate (₹)"
                      value={vendorRate}
                      onChange={(e) => {
                        setVendorRate(e.target.value);
                        setVendorError('');
                      }}
                      className="font-mono-num min-h-[42px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                )}
                {vendorError && (
                  <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {vendorError}
                  </div>
                )}
                <button
                  type="submit"
                  className="touch-manipulation flex min-h-[44px] w-full items-center justify-center rounded-xl bg-indigo-600 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  Create Vendor Account
                </button>
              </form>
            </>
          )}
        </section>
      )}

      {/* Compact Single-Row Daily Date Strip + Day Total */}
      <section className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveDate((d) => shiftDateKey(d, -1))}
            aria-label="Previous day"
            className="touch-manipulation flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <label className="relative touch-manipulation inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-sm font-extrabold text-slate-900 hover:bg-slate-100 dark:text-white dark:hover:bg-slate-800">
            <span>{formatDateShort(activeDate, todayKey)}</span>
            <CalendarDays className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            <input
              type="date"
              value={activeDate}
              onChange={(e) => {
                if (e.target.value) setActiveDate(e.target.value);
              }}
              aria-label="Select daily summary date"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0"
            />
          </label>

          <button
            type="button"
            onClick={() => setActiveDate((d) => shiftDateKey(d, 1))}
            aria-label="Next day"
            className="touch-manipulation flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="shrink-0 text-right">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Day Total
          </div>
          <div className="font-mono-num text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
            {formatRs(overviewTotals.dayTotal)}
          </div>
        </div>
      </section>

      {/* Horizontal Daily Summary List of All Active Vendors (Tea, Transport, Water, Other) */}
      {overviewRows.length === 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-center dark:border-slate-800 dark:bg-slate-900">
          <Wallet className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
          <h2 className="mt-2.5 text-sm font-extrabold text-slate-900 dark:text-white">
            Start Tracking Shop Expenses
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Add Tea & Coffee, Transport & Freight, or any shop vendor to see daily
            summaries here.
          </p>
          {!readOnly && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {SHOP_EXPENSE_PRESETS.slice(0, 4).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleCreateVendorPreset(preset)}
                  className="touch-manipulation inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-bold text-slate-800 transition-colors hover:border-indigo-400 hover:bg-indigo-50/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <Plus className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>{preset.shortLabel}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {overviewRows.map((row) => {
              const acc = row.account;
              const isTea = isTeaStyleAccount(acc);
              return (
                <div
                  key={acc.id}
                  className="flex items-center justify-between gap-2.5 px-3.5 py-3"
                >
                  {/* Clickable Horizontal Row Body */}
                  <button
                    type="button"
                    onClick={() => openAccount(acc, false)}
                    className="touch-manipulation flex min-h-[48px] min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        row.isTransport
                          ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : isTea
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {row.isTransport ? (
                        <Truck className="h-4.5 w-4.5" />
                      ) : isTea ? (
                        <Coffee className="h-4.5 w-4.5" />
                      ) : (
                        <Receipt className="h-4.5 w-4.5" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                          {acc.name}
                        </span>
                      </div>
                      <div className="font-mono-num mt-0.5 truncate text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {row.dailyLine}
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div
                        className={`font-mono-num text-sm font-extrabold tabular-nums ${
                          row.balanceDue > 0
                            ? 'text-amber-700 dark:text-amber-400'
                            : row.balanceDue < 0
                              ? 'text-indigo-600 dark:text-indigo-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {row.balanceDue > 0
                          ? formatRs(row.balanceDue)
                          : row.balanceDue < 0
                            ? `Adv ${formatRs(Math.abs(row.balanceDue))}`
                            : 'Settled'}
                      </div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500">
                        {row.balanceDue > 0 ? 'Due' : 'Balance'}
                      </div>
                    </div>
                  </button>

                  {/* Quick '+' Add Button on Each Row */}
                  {!readOnly ? (
                    <button
                      type="button"
                      onClick={() => openAccount(acc, true)}
                      aria-label={`Add entry to ${acc.name}`}
                      className="touch-manipulation flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 transition-colors hover:bg-indigo-600 hover:text-white dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-600 dark:hover:text-white"
                    >
                      <Plus className="h-5 w-5" />
                    </button>
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
        </>
      )}
    </div>
  );
};
