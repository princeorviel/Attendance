import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  IndianRupee,
  MapPin,
  Package,
  Plus,
  Trash2,
  Truck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  ShopExpenseAccount,
  ShopExpenseEntry,
  ShopExpenseLotReceipt,
} from '../types';
import { MONTH_NAMES, formatRs } from '../utils/hazri';
import {
  COMMON_TRANSPORT_CITIES,
  TransportDateScope,
  TransportEntityBreakdown,
  calculateTransportHubReport,
  resolveEntryOriginCity,
} from '../utils/shopExpenseService';

interface TransportFreightPanelProps {
  account: ShopExpenseAccount;
  activeShopName?: string;
  todayKey: string;
  ymKey: string;
  readOnly?: boolean;
  /** Optional date to focus on opening */
  initialDate?: string;
  /** When true, opens straight into the Add Delivery sheet */
  initialOpenAdd?: boolean;
  /** Called when user taps Back in the Transport App header to return to Shop Expenses */
  onClose?: () => void;
  onAddEntry: (entry: ShopExpenseEntry, toastMsg: string) => void;
  onUpdateEntry: (
    updated: ShopExpenseEntry,
    extraEntry?: ShopExpenseEntry,
    toastMsg?: string
  ) => void;
  onDeleteEntry: (entryId: number) => void;
  onToast: (msg: string) => void;
}

type TransportAppTab = 'daily' | 'summary' | 'ledger' | 'parties';
type DirectorySubTab = 'parties' | 'cities' | 'transports';
type LedgerFilter = 'all' | 'pending' | 'credit' | 'payments';

interface EntityDrill {
  kind: 'party' | 'city';
  name: string;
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

function formatScopeRangeLabel(
  scope: TransportDateScope,
  selectedDate: string,
  todayKey: string
): string {
  const parts = selectedDate.split('-');
  const d = Number(parts[2] || 1);
  const m = Number(parts[1] || 1) - 1;
  const mon = MONTH_NAMES[m]?.slice(0, 3) || '';
  if (scope === 'day') return formatDateShort(selectedDate, todayKey);
  if (scope === 'month_upto') return `1 ${mon} – ${d} ${mon}`;
  return `All up to ${d} ${mon}`;
}

function formatQty(qty: number): string {
  return Number.isInteger(qty) ? String(qty) : qty.toFixed(1);
}

export const TransportFreightPanel: React.FC<TransportFreightPanelProps> = ({
  account,
  activeShopName,
  todayKey,
  readOnly,
  initialDate,
  initialOpenAdd,
  onClose,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onToast,
}) => {
  const startDate = initialDate || todayKey;
  // Primary Attendance-style bottom navigation tab
  const [appTab, setAppTab] = useState<TransportAppTab>('daily');
  // Attendance-style "All Transports (N)" vs single Transport selector
  const [selectedTransport, setSelectedTransport] = useState<string>('ALL');
  const [transportMenuOpen, setTransportMenuOpen] = useState<boolean>(false);

  // Daily tab date (always single day)
  const [dailyDate, setDailyDate] = useState<string>(startDate);
  // Summary tab cutoff date & scope (like Staff Salary "Up to Date")
  const [summaryScope, setSummaryScope] =
    useState<TransportDateScope>('month_upto');
  const [summaryDate, setSummaryDate] = useState<string>(startDate);

  // Ledger filter
  const [ledgerFilter, setLedgerFilter] = useState<LedgerFilter>('all');
  // Directory tab sub-view & drill-down
  const [directoryTab, setDirectoryTab] = useState<DirectorySubTab>('parties');
  const [entityDrill, setEntityDrill] = useState<EntityDrill | null>(null);

  // Sheets / modals
  const [showAddSheet, setShowAddSheet] = useState<boolean>(
    Boolean(initialOpenAdd && !readOnly)
  );
  const [paySheetTransport, setPaySheetTransport] = useState<string | null>(
    null
  );
  const [receivingEntryId, setReceivingEntryId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Add Delivery Form State
  const [entryDate, setEntryDate] = useState<string>(startDate);
  const [transportName, setTransportName] = useState<string>('');
  const [lrNumber, setLrNumber] = useState<string>('');
  const [partyName, setPartyName] = useState<string>('');
  const [originCity, setOriginCity] = useState<string>('');
  const [totalLotsInput, setTotalLotsInput] = useState<string>('1');
  const [receivedLotsInput, setReceivedLotsInput] = useState<string>('1');
  const [freightAmt, setFreightAmt] = useState<string>('');
  const [freightMode, setFreightMode] = useState<'credit' | 'paid'>('credit');
  const [cartageAmt, setCartageAmt] = useState<string>('');
  const [entryNote, setEntryNote] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  // Receive Remaining Lots Sheet State
  const [receiveLotsQty, setReceiveLotsQty] = useState<string>('1');
  const [receiveDate, setReceiveDate] = useState<string>(todayKey);
  const [receiveCartage, setReceiveCartage] = useState<string>('');
  const [receiveNote, setReceiveNote] = useState<string>('');
  const [receiveError, setReceiveError] = useState<string>('');

  // Pay Transport Sheet State
  const [payAmt, setPayAmt] = useState<string>('');
  const [payDate, setPayDate] = useState<string>(todayKey);
  const [payNote, setPayNote] = useState<string>('');
  const [payError, setPayError] = useState<string>('');

  const mainScrollRef = useRef<HTMLDivElement | null>(null);

  // Lock background scroll while full-screen Transport App is mounted
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Scroll to top when switching main tab or selected transport
  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [appTab, selectedTransport, entityDrill]);

  // All-time full report (used for Top Bar "All Transports (N)" picker, autocomplete, and Directory)
  const allTimeFullReport = useMemo(
    () => calculateTransportHubReport(account, '9999-12-31', 'all_upto'),
    [account]
  );

  // If currently selected transport no longer exists after deletions, reset to ALL
  useEffect(() => {
    if (
      selectedTransport !== 'ALL' &&
      !allTimeFullReport.byTransport.some(
        (t) => t.name.toLowerCase() === selectedTransport.toLowerCase()
      )
    ) {
      setSelectedTransport('ALL');
    }
  }, [selectedTransport, allTimeFullReport.byTransport]);

  // Scoped account filtered by selectedTransport (mirrors single-staff selection in Attendance App)
  const scopedAccount = useMemo<ShopExpenseAccount>(() => {
    if (selectedTransport === 'ALL') return account;
    const targetKey = selectedTransport.trim().toLowerCase();
    return {
      ...account,
      entries: account.entries.filter(
        (e) =>
          (e.transportName?.trim() || 'General Transport').toLowerCase() ===
          targetKey
      ),
    };
  }, [account, selectedTransport]);

  // Report for Daily tab (strictly single day)
  const dailyReport = useMemo(
    () => calculateTransportHubReport(scopedAccount, dailyDate, 'day'),
    [scopedAccount, dailyDate]
  );

  // Report for Summary tab (Single Day / Month Up-to / All Up-to)
  const summaryReport = useMemo(
    () => calculateTransportHubReport(scopedAccount, summaryDate, summaryScope),
    [scopedAccount, summaryDate, summaryScope]
  );

  // All-time report for scopedAccount (used for Pending Lots alert, Ledger, and Directory)
  const scopedAllTimeReport = useMemo(
    () => calculateTransportHubReport(scopedAccount, '9999-12-31', 'all_upto'),
    [scopedAccount]
  );

  // Autocomplete lists & Party -> City memory
  const knownTransports = useMemo(
    () => allTimeFullReport.byTransport.map((t) => t.name),
    [allTimeFullReport.byTransport]
  );

  const knownParties = useMemo(
    () =>
      allTimeFullReport.byParty
        .map((p) => p.name)
        .filter((n) => n !== 'Unspecified Party'),
    [allTimeFullReport.byParty]
  );

  const partyCityMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of account.entries) {
      if (e.type !== 'expense') continue;
      const p = e.partyName?.trim().toLowerCase();
      const c = resolveEntryOriginCity(e);
      if (p && c && c !== 'Unspecified City') {
        map.set(p, c);
      }
    }
    return map;
  }, [account.entries]);

  const suggestedCities = useMemo(() => {
    const set = new Set<string>();
    for (const c of allTimeFullReport.byCity) {
      if (c.name !== 'Unspecified City') set.add(c.name);
    }
    for (const c of COMMON_TRANSPORT_CITIES) set.add(c);
    return Array.from(set).slice(0, 10);
  }, [allTimeFullReport.byCity]);

  // Smart recent Freight & Auto/Rickshaw fares (prioritizing selected transport) for 1-tap reuse when fare is the same
  const recentFareSuggestions = useMemo(() => {
    const target = transportName.trim().toLowerCase();
    const sortedExpenses = [...account.entries]
      .filter((e) => e.type === 'expense')
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    const scopedFreight: number[] = [];
    const globalFreight: number[] = [];
    const scopedCartage: number[] = [];
    const globalCartage: number[] = [];

    const pushUnique = (arr: number[], val: number) => {
      if (val > 0 && !arr.includes(val) && arr.length < 4) arr.push(val);
    };

    for (const e of sortedExpenses) {
      const sameTransport =
        target.length > 0 &&
        (e.transportName || '').trim().toLowerCase() === target;
      const fr = Number(e.amount) || 0;
      const ca = Number(e.cartageAmount) || 0;
      if (sameTransport) {
        pushUnique(scopedFreight, fr);
        pushUnique(scopedCartage, ca);
      }
      pushUnique(globalFreight, fr);
      pushUnique(globalCartage, ca);

      if (Array.isArray(e.lotReceipts)) {
        for (const r of e.lotReceipts) {
          const rc = Number(r.cartage) || 0;
          if (sameTransport) pushUnique(scopedCartage, rc);
          pushUnique(globalCartage, rc);
        }
      }
    }

    const freight = [...scopedFreight];
    for (const f of globalFreight) pushUnique(freight, f);

    const cartage = [...scopedCartage];
    for (const c of globalCartage) pushUnique(cartage, c);

    return { freight, cartage };
  }, [account.entries, transportName]);

  const receivingEntry = useMemo(
    () =>
      receivingEntryId !== null
        ? account.entries.find((e) => e.id === receivingEntryId) || null
        : null,
    [account.entries, receivingEntryId]
  );

  const payTargetBalance = useMemo(() => {
    if (!paySheetTransport) return 0;
    const found = allTimeFullReport.byTransport.find(
      (t) => t.name.toLowerCase() === paySheetTransport.toLowerCase()
    );
    return found ? Math.max(0, found.balanceDue) : 0;
  }, [allTimeFullReport.byTransport, paySheetTransport]);

  // Ledger entries grouped cleanly by Date
  const ledgerDateBuckets = useMemo(() => {
    const filtered = scopedAllTimeReport.filteredEntries.filter((entry) => {
      if (ledgerFilter === 'payments') return entry.type === 'payment';
      if (ledgerFilter === 'credit') {
        return (
          entry.type === 'expense' &&
          !entry.freightPaid &&
          (Number(entry.amount) || 0) > 0
        );
      }
      if (ledgerFilter === 'pending') {
        if (entry.type !== 'expense') return false;
        const tot = Number(entry.totalLots) || 0;
        const rec =
          entry.receivedLots !== undefined ? Number(entry.receivedLots) : tot;
        return tot > 0 && rec < tot;
      }
      return true;
    });

    const map = new Map<string, ShopExpenseEntry[]>();
    for (const e of filtered) {
      const d = e.date || 'Undated';
      const arr = map.get(d);
      if (arr) arr.push(e);
      else map.set(d, [e]);
    }
    return Array.from(map.entries())
      .map(([date, entries]) => ({ date, entries }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [scopedAllTimeReport.filteredEntries, ledgerFilter]);

  // Entity drill-down (for Parties or Cities inside Summary/Directory)
  const entityDrillData = useMemo(() => {
    if (!entityDrill) return null;
    const key = entityDrill.name.toLowerCase();
    const baseReport =
      appTab === 'summary' ? summaryReport : scopedAllTimeReport;
    const entries = baseReport.filteredEntries.filter((e) => {
      if (e.type !== 'expense') return false;
      if (entityDrill.kind === 'party') {
        return (e.partyName?.trim() || 'Unspecified Party').toLowerCase() === key;
      }
      return (resolveEntryOriginCity(e) || 'Unspecified City').toLowerCase() === key;
    });

    let parcelsReceived = 0;
    let parcelsPending = 0;
    let totalFreight = 0;
    let totalCartage = 0;
    const relatedSet = new Set<string>();

    for (const e of entries) {
      const tot = Number(e.totalLots) > 0 ? Number(e.totalLots) : 1;
      const rec =
        e.receivedLots !== undefined ? Math.max(0, Number(e.receivedLots)) : tot;
      parcelsReceived += rec;
      parcelsPending += Math.max(0, tot - rec);
      totalFreight += Number(e.amount) || 0;
      totalCartage += Number(e.cartageAmount) || 0;
      if (e.transportName?.trim()) relatedSet.add(e.transportName.trim());
    }

    return {
      entries,
      deliveriesCount: entries.length,
      parcelsReceived: Math.round(parcelsReceived * 100) / 100,
      parcelsPending: Math.round(parcelsPending * 100) / 100,
      totalFreight: Math.round(totalFreight * 100) / 100,
      totalCartage: Math.round(totalCartage * 100) / 100,
      totalLogistics: Math.round((totalFreight + totalCartage) * 100) / 100,
      transports: Array.from(relatedSet),
    };
  }, [entityDrill, appTab, summaryReport, scopedAllTimeReport]);

  // Open Add Entry Sheet
  const openAddEntrySheet = (prefillDate?: string) => {
    setEntryDate(prefillDate || (appTab === 'daily' ? dailyDate : todayKey));
    setTransportName(selectedTransport !== 'ALL' ? selectedTransport : '');
    setLrNumber('');
    setPartyName('');
    setOriginCity('');
    setTotalLotsInput('1');
    setReceivedLotsInput('1');
    setFreightAmt('');
    setFreightMode('credit');
    setCartageAmt('');
    setEntryNote('');
    setFormError('');
    setShowAddSheet(true);
  };

  // Open Pay Transport Sheet
  const openPaySheet = (tName: string) => {
    const found = allTimeFullReport.byTransport.find(
      (t) => t.name.toLowerCase() === tName.toLowerCase()
    );
    setPaySheetTransport(tName);
    setPayAmt(found && found.balanceDue > 0 ? String(found.balanceDue) : '');
    setPayDate(todayKey);
    setPayNote('');
    setPayError('');
  };

  // Open Receive Remaining Lots Sheet
  const openReceiveSheet = (entry: ShopExpenseEntry) => {
    const tot = Number(entry.totalLots) || 1;
    const rec =
      entry.receivedLots !== undefined ? Number(entry.receivedLots) : tot;
    const pending = Math.max(1, Math.round((tot - rec) * 100) / 100);
    setReceivingEntryId(entry.id);
    setReceiveLotsQty(String(pending));
    setReceiveDate(todayKey);
    setReceiveCartage('');
    setReceiveNote('');
    setReceiveError('');
  };

  // Save new delivery (strictly matching existing ShopExpenseEntry schema!)
  const handleSaveDelivery = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;

    const cleanTransport = transportName.trim();
    const cleanLr = lrNumber.trim();
    const cleanParty = partyName.trim();
    const cleanCity = originCity.trim();
    const freight = Number(freightAmt) || 0;
    const cartage = Number(cartageAmt) || 0;
    const totLots = Math.max(1, Math.round(Number(totalLotsInput) || 1));
    const recLotsRaw =
      receivedLotsInput.trim() === '' ? totLots : Number(receivedLotsInput);
    const recLots = Math.min(
      totLots,
      Math.max(0, Math.round(Number.isFinite(recLotsRaw) ? recLotsRaw : totLots))
    );

    if (!cleanTransport) {
      setFormError('Enter transport company name.');
      return;
    }
    if (freight < 0 || cartage < 0) {
      setFormError('Amounts cannot be negative.');
      return;
    }
    if (freight === 0 && cartage === 0) {
      setFormError('Enter transport freight or auto/rickshaw amount.');
      return;
    }

    const now = Date.now();
    const cleanFreight = Math.round(freight * 100) / 100;
    const cleanCartage = Math.round(cartage * 100) / 100;
    const entryDt = entryDate || todayKey;

    const initialReceipts: ShopExpenseLotReceipt[] | undefined =
      recLots > 0
        ? [
            {
              date: entryDt,
              qty: recLots,
              cartage: cleanCartage > 0 ? cleanCartage : undefined,
            },
          ]
        : undefined;

    const newEntry: ShopExpenseEntry = {
      id: now + Math.floor(Math.random() * 1000),
      type: 'expense',
      date: entryDt,
      amount: cleanFreight,
      freightPaid: freightMode === 'paid',
      cartageAmount: cleanCartage > 0 ? cleanCartage : undefined,
      transportName: cleanTransport.slice(0, 80),
      lrNumber: cleanLr ? cleanLr.slice(0, 40) : undefined,
      partyName: cleanParty ? cleanParty.slice(0, 80) : undefined,
      originCity: cleanCity ? cleanCity.slice(0, 48) : undefined,
      totalLots: totLots,
      receivedLots: recLots,
      lotReceipts: initialReceipts,
      note: entryNote.trim() ? entryNote.trim().slice(0, 120) : undefined,
      createdAt: now,
    };

    const pendingCount = Math.max(0, totLots - recLots);
    const toastParts: string[] = [cleanTransport];
    if (cleanLr) toastParts.push(`LR ${cleanLr}`);
    if (pendingCount > 0) toastParts.push(`${recLots}/${totLots} received`);
    else toastParts.push(`${totLots} parcel${totLots === 1 ? '' : 's'}`);

    onAddEntry(newEntry, toastParts.join(' · '));
    setShowAddSheet(false);
    setDailyDate(entryDt);
  };

  // Save partial lot receipt
  const handleConfirmReceiveLots = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !receivingEntry) return;

    const tot = Number(receivingEntry.totalLots) || 1;
    const prevRec =
      receivingEntry.receivedLots !== undefined
        ? Number(receivingEntry.receivedLots)
        : tot;
    const maxRemaining = Math.max(0, tot - prevRec);
    const addQty = Math.round(Number(receiveLotsQty) || 0);
    const extraCartage = Math.max(0, Number(receiveCartage) || 0);

    if (addQty <= 0 || addQty > maxRemaining) {
      setReceiveError(`Enter between 1 and ${maxRemaining}.`);
      return;
    }

    const dt = receiveDate || todayKey;
    const nextRec = Math.min(tot, prevRec + addQty);
    const prevCartage = Number(receivingEntry.cartageAmount) || 0;
    const nextCartage = Math.round((prevCartage + extraCartage) * 100) / 100;

    // Preserve initial receipt if legacy entry didn't have lotReceipts yet
    const baseReceipts: ShopExpenseLotReceipt[] =
      receivingEntry.lotReceipts && receivingEntry.lotReceipts.length > 0
        ? [...receivingEntry.lotReceipts]
        : prevRec > 0
          ? [
              {
                date: receivingEntry.date,
                qty: prevRec,
                cartage: prevCartage > 0 ? prevCartage : undefined,
              },
            ]
          : [];

    const receipt: ShopExpenseLotReceipt = {
      date: dt,
      qty: addQty,
      cartage:
        extraCartage > 0 ? Math.round(extraCartage * 100) / 100 : undefined,
      note: receiveNote.trim() ? receiveNote.trim().slice(0, 80) : undefined,
    };

    const updated: ShopExpenseEntry = {
      ...receivingEntry,
      receivedLots: nextRec,
      cartageAmount: nextCartage > 0 ? nextCartage : undefined,
      lotReceipts: [...baseReceipts, receipt],
    };

    const remainingAfter = Math.max(0, tot - nextRec);
    onUpdateEntry(
      updated,
      undefined,
      remainingAfter === 0
        ? `All ${tot} parcels received${receivingEntry.lrNumber ? ` · LR ${receivingEntry.lrNumber}` : ''}`
        : `Received +${addQty} · ${remainingAfter} still pending`
    );
    setReceivingEntryId(null);
  };

  // Save payment to transport
  const handleSaveTransportPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !paySheetTransport) return;

    const amt = Number(payAmt);
    if (!Number.isFinite(amt) || amt <= 0) {
      setPayError('Enter a valid payment amount.');
      return;
    }

    const cleanAmt = Math.round(amt * 100) / 100;
    const now = Date.now();
    const payEntry: ShopExpenseEntry = {
      id: now + Math.floor(Math.random() * 1000),
      type: 'payment',
      date: payDate || todayKey,
      amount: cleanAmt,
      transportName: paySheetTransport,
      note: payNote.trim() ? payNote.trim().slice(0, 120) : undefined,
      createdAt: now,
    };

    const nextDue = Math.round((payTargetBalance - cleanAmt) * 100) / 100;
    onAddEntry(
      payEntry,
      `Paid ${formatRs(cleanAmt)} to ${paySheetTransport}${nextDue > 0 ? ` · Due ${formatRs(nextDue)}` : ' · Settled'}`
    );
    setPaySheetTransport(null);
  };

  // Copy WhatsApp report for current Summary scope
  const handleCopySummary = async () => {
    const scopeTitle = formatScopeRangeLabel(summaryScope, summaryDate, todayKey);
    const lines: string[] = [
      `*Transport Summary — ${activeShopName || 'Shop'}*`,
      `Scope: ${selectedTransport === 'ALL' ? 'All Transports' : selectedTransport} (${scopeTitle})`,
      `Parcels Received: ${formatQty(summaryReport.parcelsReceived)}${summaryReport.parcelsPending > 0 ? ` (${formatQty(summaryReport.parcelsPending)} pending)` : ''}`,
      `Total LRs: ${summaryReport.deliveriesCount}`,
      `Freight Billed: ${formatRs(summaryReport.totalFreight)} · Paid: ${formatRs(summaryReport.totalFreightPaid)}`,
      `Freight Credit Due: ${formatRs(Math.max(0, summaryReport.balanceDue))}`,
      `Auto / Rickshaw Paid: ${formatRs(summaryReport.totalCartage)}`,
      `Total Logistics Cost: ${formatRs(summaryReport.totalLogisticsCost)}`,
    ];
    if (summaryReport.byCity.length > 0) {
      lines.push('');
      lines.push('*By City:*');
      for (const c of summaryReport.byCity.slice(0, 8)) {
        lines.push(
          `• ${c.name}: ${formatQty(c.parcelsReceived)} parcels (${c.deliveriesCount} LRs) · ${formatRs(c.totalFreight + c.totalCartage)}`
        );
      }
    }
    if (selectedTransport === 'ALL' && summaryReport.byTransport.length > 0) {
      lines.push('');
      lines.push('*By Transport:*');
      for (const t of summaryReport.byTransport.slice(0, 8)) {
        lines.push(
          `• ${t.name}: ${formatQty(t.parcelsReceived)} parcels${t.balanceDue > 0 ? ` · Due ${formatRs(t.balanceDue)}` : ''}`
        );
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onToast('Transport summary copied');
    } catch {
      onToast('Copy failed');
    }
  };

  // Reusable clean delivery row
  const renderEntryRow = (entry: ShopExpenseEntry, showDate = false) => {
    const isPayment = entry.type === 'payment';
    const tot = Number(entry.totalLots) || 1;
    const rec =
      entry.receivedLots !== undefined ? Number(entry.receivedLots) : tot;
    const pending = !isPayment ? Math.max(0, tot - rec) : 0;
    const city = !isPayment ? resolveEntryOriginCity(entry) : '';
    const freight = !isPayment ? Number(entry.amount) || 0 : 0;
    const cartage = !isPayment ? Number(entry.cartageAmount) || 0 : 0;
    const rowTotal = isPayment
      ? Number(entry.amount) || 0
      : Math.round((freight + cartage) * 100) / 100;

    return (
      <div
        key={entry.id}
        className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm font-bold text-slate-900 dark:text-white">
            <span className="truncate">
              {entry.transportName || 'General Transport'}
            </span>
            {isPayment ? (
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                · Credit Payment
              </span>
            ) : entry.lrNumber ? (
              <span className="font-mono-num text-xs font-semibold text-indigo-600 tabular-nums dark:text-indigo-400">
                · LR {entry.lrNumber}
              </span>
            ) : null}
            {showDate && (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                · {formatDateShort(entry.date, todayKey)}
              </span>
            )}
          </div>

          {!isPayment && (
            <>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                {entry.partyName && <span>Party: {entry.partyName}</span>}
                {city && city !== 'Unspecified City' && (
                  <span className="text-slate-500 dark:text-slate-400">
                    {entry.partyName ? '· ' : ''}From {city}
                  </span>
                )}
              </div>

              <div className="font-mono-num mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums">
                {freight > 0 && (
                  <span
                    className={
                      !entry.freightPaid
                        ? 'font-semibold text-amber-700 dark:text-amber-400'
                        : 'font-medium text-emerald-700 dark:text-emerald-400'
                    }
                  >
                    Freight {formatRs(freight)} (
                    {entry.freightPaid ? 'Paid' : 'Credit'})
                  </span>
                )}
                {cartage > 0 && (
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    {freight > 0 ? '· ' : ''}Auto {formatRs(cartage)} (Paid)
                  </span>
                )}
                <span
                  className={
                    pending > 0
                      ? 'font-bold text-amber-700 dark:text-amber-400'
                      : 'font-medium text-emerald-700 dark:text-emerald-400'
                  }
                >
                  · {formatQty(rec)}/{formatQty(tot)} Lots
                  {pending > 0 ? ` (${formatQty(pending)} Pending)` : ' Complete'}
                </span>
              </div>

              {entry.lotReceipts && entry.lotReceipts.length > 1 && (
                <div className="mt-1 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {entry.lotReceipts.map((r, idx) => (
                    <div
                      key={`${r.date}-${idx}`}
                      className="font-mono-num tabular-nums"
                    >
                      Split {idx + 1}: {formatQty(r.qty)} lot
                      {r.qty === 1 ? '' : 's'} on{' '}
                      {formatDateShort(r.date, todayKey)}
                      {r.cartage ? ` · Auto ${formatRs(r.cartage)}` : ''}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {entry.note && (
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {entry.note}
            </div>
          )}

          {pending > 0 && !readOnly && (
            <button
              type="button"
              onClick={() => openReceiveSheet(entry)}
              className="touch-manipulation mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-amber-600 px-3 text-xs font-bold text-white transition-colors hover:bg-amber-700"
            >
              <Package className="h-3.5 w-3.5" />
              <span>Receive Pending ({formatQty(pending)})</span>
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="text-right">
            <div
              className={`font-mono-num text-sm font-extrabold tabular-nums ${
                isPayment
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {isPayment ? `−${formatRs(rowTotal)}` : formatRs(rowTotal)}
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500">
              {isPayment ? 'Paid' : 'Total'}
            </div>
          </div>

          {!readOnly &&
            (confirmDeleteId === entry.id ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onDeleteEntry(entry.id);
                    setConfirmDeleteId(null);
                  }}
                  aria-label="Confirm delete"
                  className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-lg bg-rose-600 text-white"
                >
                  <Check className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  aria-label="Cancel delete"
                  className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteId(entry.id)}
                aria-label="Delete entry"
                className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            ))}
        </div>
      </div>
    );
  };

  // Reusable Entity Breakdown Row (Transport / Party / City)
  const renderEntityRow = (
    item: TransportEntityBreakdown,
    kind: 'transport' | 'party' | 'city',
    onClick: () => void
  ) => {
    const totalLogistics =
      Math.round((item.totalFreight + item.totalCartage) * 100) / 100;
    return (
      <div
        key={item.name}
        className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
      >
        <button
          type="button"
          onClick={onClick}
          className="touch-manipulation flex min-h-[44px] min-w-0 flex-1 items-center gap-3 text-left"
        >
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
              kind === 'transport'
                ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                : kind === 'party'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
            }`}
          >
            {kind === 'transport' ? (
              <Truck className="h-4 w-4" />
            ) : kind === 'party' ? (
              <Building2 className="h-4 w-4" />
            ) : (
              <MapPin className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
              {item.name}
            </div>
            <div className="font-mono-num mt-0.5 truncate text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {formatQty(item.parcelsReceived)} parcel
              {item.parcelsReceived === 1 ? '' : 's'} · {item.deliveriesCount} LR
              {item.deliveriesCount === 1 ? '' : 's'}
              {item.parcelsPending > 0
                ? ` · ${formatQty(item.parcelsPending)} pending`
                : ''}
            </div>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-2">
          <div className="text-right">
            {kind === 'transport' ? (
              <>
                <div
                  className={`font-mono-num text-sm font-extrabold tabular-nums ${
                    item.balanceDue > 0
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {item.balanceDue > 0 ? formatRs(item.balanceDue) : 'Settled'}
                </div>
                <div className="text-[11px] text-slate-400 dark:text-slate-500">
                  {item.balanceDue > 0
                    ? 'Credit Due'
                    : `Auto ${formatRs(item.totalCartage)}`}
                </div>
              </>
            ) : (
              <>
                <div className="font-mono-num text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                  {formatRs(totalLogistics)}
                </div>
                <div className="font-mono-num text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                  Freight {formatRs(item.totalFreight)}
                </div>
              </>
            )}
          </div>

          {kind === 'transport' && item.balanceDue > 0 && !readOnly ? (
            <button
              type="button"
              onClick={() => openPaySheet(item.name)}
              className="touch-manipulation inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>Pay</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClick}
              aria-label={`Open ${item.name}`}
              className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  };

  // Full-Screen Attendance-Style Transport Workspace
  const workspaceContent = (
    <div className="fixed inset-0 z-[110] flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* TOP BAR (Mirrors Attendance App Header: Back | All Transports (N) ▾ | + Add) */}
      <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="flex min-w-0 items-center gap-1.5">
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to Shop Expenses"
              className="touch-manipulation inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Expenses</span>
            </button>
          ) : (
            <span className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
              Transport
            </span>
          )}
        </div>

        {/* Center: All Transports (N) Dropdown Switcher — exact Attendance App pattern */}
        <div className="relative flex min-w-0 justify-center">
          <button
            type="button"
            onClick={() => setTransportMenuOpen((prev) => !prev)}
            className="touch-manipulation inline-flex min-h-[40px] max-w-[210px] items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/80 px-3 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-100/80 dark:border-indigo-800/80 dark:bg-indigo-950/60 dark:text-indigo-300"
          >
            <Truck className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {selectedTransport === 'ALL'
                ? `All Transports (${allTimeFullReport.byTransport.length})`
                : selectedTransport}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                transportMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {transportMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setTransportMenuOpen(false)}
              />
              <div className="absolute top-12 left-1/2 z-50 w-72 -translate-x-1/2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
                <div className="border-b border-slate-100 px-3.5 py-2.5 dark:border-slate-800">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {activeShopName ? `${activeShopName} Transport` : 'Shop Transport'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Switch between all or one transport
                  </div>
                </div>
                <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTransport('ALL');
                      setEntityDrill(null);
                      setTransportMenuOpen(false);
                    }}
                    className={`touch-manipulation flex min-h-[48px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors ${
                      selectedTransport === 'ALL'
                        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold">
                        All Transports ({allTimeFullReport.byTransport.length})
                      </div>
                      <div className="font-mono-num text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {formatQty(allTimeFullReport.parcelsReceived)} parcels ·{' '}
                        {allTimeFullReport.deliveriesCount} LRs
                      </div>
                    </div>
                    {allTimeFullReport.balanceDue > 0 && (
                      <span className="font-mono-num shrink-0 text-xs font-bold text-amber-700 tabular-nums dark:text-amber-400">
                        {formatRs(allTimeFullReport.balanceDue)}
                      </span>
                    )}
                  </button>

                  {allTimeFullReport.byTransport.map((t) => {
                    const active =
                      selectedTransport.toLowerCase() === t.name.toLowerCase();
                    return (
                      <button
                        key={t.name}
                        type="button"
                        onClick={() => {
                          setSelectedTransport(t.name);
                          setEntityDrill(null);
                          setTransportMenuOpen(false);
                        }}
                        className={`touch-manipulation flex min-h-[48px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors ${
                          active
                            ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold">{t.name}</div>
                          <div className="font-mono-num text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                            {formatQty(t.parcelsReceived)} parcels ·{' '}
                            {t.deliveriesCount} LR
                            {t.deliveriesCount === 1 ? '' : 's'}
                          </div>
                        </div>
                        <span
                          className={`font-mono-num shrink-0 text-xs font-bold tabular-nums ${
                            t.balanceDue > 0
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {t.balanceDue > 0 ? formatRs(t.balanceDue) : 'Settled'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right: Single Primary Action */}
        <div className="flex shrink-0 items-center">
          {!readOnly ? (
            <button
              type="button"
              onClick={() => openAddEntrySheet()}
              className="touch-manipulation inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-indigo-600 px-3 text-xs font-bold text-white transition-colors hover:bg-indigo-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Add</span>
            </button>
          ) : (
            <div className="w-10" />
          )}
        </div>
      </header>

      {/* MAIN SCROLLABLE CONTENT */}
      <main
        ref={mainScrollRef}
        className="flex-1 overflow-y-auto overscroll-y-contain pb-20"
      >
        <div className="mx-auto w-full max-w-3xl space-y-3.5 px-3.5 pt-3.5 sm:px-5">
          {/* Active Single-Transport Banner (like Single Staff bar in Attendance App) */}
          {selectedTransport !== 'ALL' && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-white px-3.5 py-2.5 dark:border-indigo-900/60 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => {
                  setSelectedTransport('ALL');
                  setEntityDrill(null);
                }}
                className="touch-manipulation inline-flex min-h-[36px] items-center gap-1 text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>All Transports</span>
              </button>
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-xs font-bold text-slate-700 tabular-nums dark:text-slate-200">
                  {scopedAllTimeReport.balanceDue > 0
                    ? `Due ${formatRs(scopedAllTimeReport.balanceDue)}`
                    : 'Settled'}
                </span>
                {scopedAllTimeReport.balanceDue > 0 && !readOnly && (
                  <button
                    type="button"
                    onClick={() => openPaySheet(selectedTransport)}
                    className="touch-manipulation inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Wallet className="h-3.5 w-3.5" />
                    <span>Pay</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ==================== TAB 1: DAILY (like Attendance) ==================== */}
          {appTab === 'daily' && (
            <>
              {/* Single-Day Date Bar */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setDailyDate((d) => shiftDateKey(d, -1))}
                    aria-label="Previous day"
                    className="touch-manipulation flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>

                  <div className="flex min-w-0 flex-1 flex-col items-center">
                    <label className="relative touch-manipulation inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg px-2 text-base font-extrabold text-slate-900 hover:bg-slate-100/80 dark:text-white dark:hover:bg-slate-800/70">
                      <span>{formatDateShort(dailyDate, todayKey)}</span>
                      <CalendarDays className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                      <input
                        type="date"
                        value={dailyDate}
                        onChange={(e) => {
                          if (e.target.value) setDailyDate(e.target.value);
                        }}
                        aria-label="Select date"
                        className="absolute inset-0 h-full w-full cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0"
                      />
                    </label>
                    <div className="font-mono-num mt-0.5 text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                      {formatQty(dailyReport.parcelsReceived)} parcels ·{' '}
                      {dailyReport.deliveriesCount} LR
                      {dailyReport.deliveriesCount === 1 ? '' : 's'}
                      {dailyDate !== todayKey && (
                        <>
                          {' · '}
                          <button
                            type="button"
                            onClick={() => setDailyDate(todayKey)}
                            className="font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            Jump to Today
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDailyDate((d) => shiftDateKey(d, 1))}
                    aria-label="Next day"
                    className="touch-manipulation flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>

                {/* Day Quick Numbers */}
                <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Day Parcels
                    </div>
                    <div className="font-mono-num mt-0.5 text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                      {formatQty(dailyReport.parcelsReceived)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Day Freight
                    </div>
                    <div className="font-mono-num mt-0.5 text-lg font-extrabold text-amber-700 tabular-nums dark:text-amber-400">
                      {formatRs(dailyReport.totalFreight)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Auto Paid
                    </div>
                    <div className="font-mono-num mt-0.5 text-lg font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                      {formatRs(dailyReport.totalCartage)}
                    </div>
                  </div>
                </div>
              </section>

              {/* Pending Lots Action Card (across all dates for current scope) */}
              {scopedAllTimeReport.pendingEntries.length > 0 && (
                <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/25">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-extrabold text-amber-900 dark:text-amber-300">
                      Pending Parcels ({scopedAllTimeReport.pendingEntries.length}{' '}
                      LR
                      {scopedAllTimeReport.pendingEntries.length === 1 ? '' : 's'})
                    </h2>
                    <span className="font-mono-num text-xs font-bold text-amber-800 tabular-nums dark:text-amber-400">
                      {formatQty(scopedAllTimeReport.parcelsPending)} remaining
                    </span>
                  </div>

                  <div className="mt-2.5 divide-y divide-amber-200/70 dark:divide-amber-900/40">
                    {scopedAllTimeReport.pendingEntries.map((entry) => {
                      const tot = Number(entry.totalLots) || 1;
                      const rec =
                        entry.receivedLots !== undefined
                          ? Number(entry.receivedLots)
                          : tot;
                      const rem = Math.max(0, tot - rec);
                      const city = resolveEntryOriginCity(entry);
                      return (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-1.5 text-sm font-bold text-slate-900 dark:text-white">
                              <span className="truncate">
                                {entry.transportName}
                              </span>
                              {entry.lrNumber && (
                                <span className="font-mono-num text-xs font-semibold text-indigo-600 tabular-nums dark:text-indigo-400">
                                  · LR {entry.lrNumber}
                                </span>
                              )}
                            </div>
                            <div className="font-mono-num mt-0.5 text-xs text-slate-600 tabular-nums dark:text-slate-300">
                              {entry.partyName ? `${entry.partyName} · ` : ''}
                              {city && city !== 'Unspecified City'
                                ? `${city} · `
                                : ''}
                              <span className="font-bold text-amber-800 dark:text-amber-300">
                                {formatQty(rec)}/{formatQty(tot)} received ·{' '}
                                {formatQty(rem)} pending
                              </span>
                            </div>
                          </div>
                          {!readOnly && (
                            <button
                              type="button"
                              onClick={() => openReceiveSheet(entry)}
                              className="touch-manipulation shrink-0 min-h-[40px] rounded-xl bg-amber-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-amber-700"
                            >
                              Receive
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Deliveries for Selected Date Only */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {formatDateShort(dailyDate, todayKey)} Deliveries (
                    {dailyReport.filteredEntries.length})
                  </h2>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => openAddEntrySheet(dailyDate)}
                      className="touch-manipulation inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-slate-100 px-2.5 text-xs font-bold text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add for Day</span>
                    </button>
                  )}
                </div>

                {dailyReport.filteredEntries.length === 0 ? (
                  <div className="mt-3 rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center dark:border-slate-800">
                    <Truck className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
                    <p className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200">
                      No transport entries on {formatDateShort(dailyDate, todayKey)}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Record an incoming LR, parcel lot, or auto/rickshaw cartage.
                    </p>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => openAddEntrySheet(dailyDate)}
                        className="touch-manipulation mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white hover:bg-indigo-700"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Add Delivery Entry</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                    {dailyReport.filteredEntries.map((entry) =>
                      renderEntryRow(entry, false)
                    )}
                  </div>
                )}
              </section>

              {/* Recent Days Quick Jump List (Never mixes dates!) */}
              {scopedAllTimeReport.byDay.length > 0 && (
                <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Recent Days ({scopedAllTimeReport.byDay.length})
                    </h2>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Tap a date to inspect
                    </span>
                  </div>
                  <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                    {scopedAllTimeReport.byDay.slice(0, 12).map((bucket) => {
                      const isCurrent = bucket.date === dailyDate;
                      return (
                        <button
                          key={bucket.date}
                          type="button"
                          onClick={() => setDailyDate(bucket.date)}
                          className={`touch-manipulation flex min-h-[52px] w-full items-center justify-between gap-3 py-2.5 text-left transition-colors ${
                            isCurrent
                              ? 'text-indigo-700 dark:text-indigo-400'
                              : 'text-slate-900 hover:text-indigo-600 dark:text-white'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-bold">
                              {formatDateShort(bucket.date, todayKey)}
                              {isCurrent && (
                                <span className="ml-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                                  · Viewing
                                </span>
                              )}
                            </div>
                            <div className="font-mono-num mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                              {formatQty(bucket.parcelsReceived)} parcel
                              {bucket.parcelsReceived === 1 ? '' : 's'} ·{' '}
                              {bucket.deliveriesCount} LR
                              {bucket.deliveriesCount === 1 ? '' : 's'}
                              {bucket.parcelsPending > 0
                                ? ` · ${formatQty(bucket.parcelsPending)} pending`
                                : ''}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <div className="text-right">
                              <div className="font-mono-num text-sm font-extrabold tabular-nums">
                                {formatRs(bucket.freight + bucket.cartage)}
                              </div>
                              <div className="font-mono-num text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                                Auto {formatRs(bucket.cartage)}
                              </div>
                            </div>
                            <ChevronRight className="h-4 w-4 text-slate-400" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}

          {/* ==================== TAB 2: SUMMARY (like Salary Up-to-Date) ==================== */}
          {appTab === 'summary' && (
            <>
              {entityDrill && entityDrillData ? (
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setEntityDrill(null)}
                      className="touch-manipulation inline-flex min-h-[38px] items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>Back to Summary</span>
                    </button>
                    <span className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                      {entityDrill.name}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Parcels Received
                      </div>
                      <div className="font-mono-num mt-1 text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {formatQty(entityDrillData.parcelsReceived)}
                      </div>
                      <div className="font-mono-num text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {entityDrillData.deliveriesCount} LRs
                        {entityDrillData.parcelsPending > 0
                          ? ` · ${formatQty(entityDrillData.parcelsPending)} pending`
                          : ''}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Freight Billed
                      </div>
                      <div className="font-mono-num mt-1 text-2xl font-extrabold text-amber-700 tabular-nums dark:text-amber-400">
                        {formatRs(entityDrillData.totalFreight)}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Auto / Rickshaw
                      </div>
                      <div className="font-mono-num mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                        {formatRs(entityDrillData.totalCartage)}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Total Cost
                      </div>
                      <div className="font-mono-num mt-1 text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {formatRs(entityDrillData.totalLogistics)}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Deliveries ({entityDrillData.entries.length})
                    </h3>
                    <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                      {entityDrillData.entries.map((e) => renderEntryRow(e, true))}
                    </div>
                  </div>
                </section>
              ) : (
                <>
                  {/* Cutoff Date & Scope Controls (Mirrors Staff Salary "Up to Date") */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h1 className="text-base font-extrabold text-slate-900 dark:text-white">
                          Transport Summary
                        </h1>
                        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {formatScopeRangeLabel(
                            summaryScope,
                            summaryDate,
                            todayKey
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopySummary}
                        className="touch-manipulation inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Report</span>
                      </button>
                    </div>

                    {/* Scope Segmented Switcher */}
                    <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                      {(
                        [
                          ['day', 'Single Day'],
                          ['month_upto', 'Month Up-to'],
                          ['all_upto', 'All Up-to'],
                        ] as Array<[TransportDateScope, string]>
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setSummaryScope(key)}
                          className={`touch-manipulation min-h-[38px] rounded-lg px-2 text-xs font-bold transition-colors whitespace-nowrap ${
                            summaryScope === key
                              ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {/* Cutoff Date Bar */}
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSummaryDate((d) => shiftDateKey(d, -1))}
                        aria-label="Previous cutoff date"
                        className="touch-manipulation flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>

                      <label className="relative touch-manipulation inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700/80">
                        <CalendarDays className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                        <span>
                          {summaryScope === 'day'
                            ? formatDateShort(summaryDate, todayKey)
                            : `Up to ${formatDateShort(summaryDate, todayKey)}`}
                        </span>
                        <input
                          type="date"
                          value={summaryDate}
                          onChange={(e) => {
                            if (e.target.value) setSummaryDate(e.target.value);
                          }}
                          aria-label="Select cutoff date"
                          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => setSummaryDate((d) => shiftDateKey(d, 1))}
                        aria-label="Next cutoff date"
                        className="touch-manipulation flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </section>

                  {/* 4-Metric Executive KPI Grid */}
                  <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Parcels Received
                      </div>
                      <div className="font-mono-num mt-1 text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {formatQty(summaryReport.parcelsReceived)}
                      </div>
                      <div className="font-mono-num mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {summaryReport.deliveriesCount} LRs
                        {summaryReport.parcelsPending > 0
                          ? ` · ${formatQty(summaryReport.parcelsPending)} pending`
                          : ''}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Freight Credit Due
                      </div>
                      <div
                        className={`font-mono-num mt-1 text-2xl font-extrabold tabular-nums ${
                          summaryReport.balanceDue > 0
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {formatRs(Math.max(0, summaryReport.balanceDue))}
                      </div>
                      <div className="font-mono-num mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        Billed {formatRs(summaryReport.totalFreight)}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Auto / Rickshaw
                      </div>
                      <div className="font-mono-num mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                        {formatRs(summaryReport.totalCartage)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        Daily paid cartage
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Total Logistics
                      </div>
                      <div className="font-mono-num mt-1 text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {formatRs(summaryReport.totalLogisticsCost)}
                      </div>
                      <div className="font-mono-num mt-0.5 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {summaryReport.avgCostPerParcel > 0
                          ? `Avg ${formatRs(summaryReport.avgCostPerParcel)} / parcel`
                          : 'Freight + Auto'}
                      </div>
                    </div>
                  </section>

                  {/* Breakdown By City (Delhi, Surat, Kolkata, etc.) */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        By Origin City ({summaryReport.byCity.length})
                      </h2>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Delhi, Surat, Kolkata...
                      </span>
                    </div>
                    {summaryReport.byCity.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                        No deliveries recorded in this date range.
                      </p>
                    ) : (
                      <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                        {summaryReport.byCity.map((c) =>
                          renderEntityRow(c, 'city', () =>
                            setEntityDrill({ kind: 'city', name: c.name })
                          )
                        )}
                      </div>
                    )}
                  </section>

                  {/* Breakdown By Transport (only when viewing All Transports) */}
                  {selectedTransport === 'ALL' && (
                    <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                      <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        By Transport Company ({summaryReport.byTransport.length})
                      </h2>
                      {summaryReport.byTransport.length === 0 ? (
                        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                          No transport companies in this period.
                        </p>
                      ) : (
                        <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                          {summaryReport.byTransport.map((t) =>
                            renderEntityRow(t, 'transport', () =>
                              setSelectedTransport(t.name)
                            )
                          )}
                        </div>
                      )}
                    </section>
                  )}

                  {/* Breakdown By Party / Company */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      By Party / Company ({summaryReport.byParty.length})
                    </h2>
                    {summaryReport.byParty.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                        No party dispatches in this period.
                      </p>
                    ) : (
                      <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                        {summaryReport.byParty.map((p) =>
                          renderEntityRow(p, 'party', () =>
                            setEntityDrill({ kind: 'party', name: p.name })
                          )
                        )}
                      </div>
                    )}
                  </section>
                </>
              )}
            </>
          )}

          {/* ==================== TAB 3: LEDGER (like Transactions) ==================== */}
          {appTab === 'ledger' && (
            <>
              {/* Credit & Payment Overview */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {selectedTransport === 'ALL'
                        ? 'Total Transport Credit Due'
                        : `${selectedTransport} Credit Due`}
                    </div>
                    <div
                      className={`font-mono-num mt-0.5 text-3xl font-extrabold tabular-nums ${
                        scopedAllTimeReport.balanceDue > 0
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {formatRs(Math.max(0, scopedAllTimeReport.balanceDue))}
                    </div>
                    <div className="font-mono-num mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      Freight {formatRs(scopedAllTimeReport.totalFreight)} · Paid{' '}
                      {formatRs(scopedAllTimeReport.totalFreightPaid)} · Auto{' '}
                      {formatRs(scopedAllTimeReport.totalCartage)}
                    </div>
                  </div>
                  {selectedTransport !== 'ALL' &&
                    scopedAllTimeReport.balanceDue > 0 &&
                    !readOnly && (
                      <button
                        type="button"
                        onClick={() => openPaySheet(selectedTransport)}
                        className="touch-manipulation inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <Wallet className="h-4 w-4" />
                        <span>Pay</span>
                      </button>
                    )}
                </div>
              </section>

              {/* Transport Balances (when viewing All Transports) */}
              {selectedTransport === 'ALL' &&
                scopedAllTimeReport.byTransport.length > 0 && (
                  <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Transport Balances ({scopedAllTimeReport.byTransport.length})
                    </h2>
                    <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                      {scopedAllTimeReport.byTransport.map((t) =>
                        renderEntityRow(t, 'transport', () =>
                          setSelectedTransport(t.name)
                        )
                      )}
                    </div>
                  </section>
                )}

              {/* Filterable Date-Grouped Freight & Payment Log */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Freight & Cartage Log
                  </h2>
                </div>

                <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {(
                    [
                      ['all', 'All'],
                      [
                        'pending',
                        `Pending (${scopedAllTimeReport.pendingEntries.length})`,
                      ],
                      ['credit', 'Credit'],
                      ['payments', 'Payments'],
                    ] as Array<[LedgerFilter, string]>
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setLedgerFilter(key)}
                      className={`touch-manipulation min-h-[38px] shrink-0 rounded-xl px-3.5 text-xs font-bold transition-colors whitespace-nowrap ${
                        ledgerFilter === key
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {ledgerDateBuckets.length === 0 ? (
                  <p className="mt-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    No matching transport transactions found.
                  </p>
                ) : (
                  <div className="mt-3 space-y-4">
                    {ledgerDateBuckets.map((group) => (
                      <div key={group.date}>
                        <div className="flex items-center justify-between border-b border-slate-100 pb-1.5 dark:border-slate-800">
                          <button
                            type="button"
                            onClick={() => {
                              setDailyDate(group.date);
                              setAppTab('daily');
                            }}
                            className="text-xs font-extrabold text-slate-700 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400"
                          >
                            {formatDateShort(group.date, todayKey)}
                          </button>
                          <span className="font-mono-num text-[11px] font-semibold text-slate-400 tabular-nums">
                            {group.entries.length} entr
                            {group.entries.length === 1 ? 'y' : 'ies'}
                          </span>
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                          {group.entries.map((entry) =>
                            renderEntryRow(entry, false)
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {/* ==================== TAB 4: PARTIES / DIRECTORY (like Profile) ==================== */}
          {appTab === 'parties' && (
            <>
              {entityDrill && entityDrillData ? (
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setEntityDrill(null)}
                      className="touch-manipulation inline-flex min-h-[38px] items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>
                        All {directoryTab === 'cities' ? 'Cities' : 'Parties'}
                      </span>
                    </button>
                    <span className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                      {entityDrill.name}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Parcels
                      </div>
                      <div className="font-mono-num mt-0.5 text-xl font-extrabold text-slate-900 tabular-nums dark:text-white">
                        {formatQty(entityDrillData.parcelsReceived)}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Freight
                      </div>
                      <div className="font-mono-num mt-0.5 text-xl font-extrabold text-amber-700 tabular-nums dark:text-amber-400">
                        {formatRs(entityDrillData.totalFreight)}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Auto Paid
                      </div>
                      <div className="font-mono-num mt-0.5 text-xl font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                        {formatRs(entityDrillData.totalCartage)}
                      </div>
                    </div>
                  </div>

                  {entityDrillData.transports.length > 0 && (
                    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                      <span className="font-bold text-slate-800 dark:text-slate-100">
                        Transports used:{' '}
                      </span>
                      {entityDrillData.transports.join(' · ')}
                    </div>
                  )}

                  <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      All-Time Deliveries ({entityDrillData.entries.length})
                    </h3>
                    <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                      {entityDrillData.entries.map((e) => renderEntryRow(e, true))}
                    </div>
                  </div>
                </section>
              ) : (
                <>
                  {/* Directory Sub-Tabs */}
                  <div className="grid grid-cols-3 gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
                    {(
                      [
                        ['parties', `Parties (${scopedAllTimeReport.byParty.length})`],
                        ['cities', `Cities (${scopedAllTimeReport.byCity.length})`],
                        [
                          'transports',
                          `Transports (${allTimeFullReport.byTransport.length})`,
                        ],
                      ] as Array<[DirectorySubTab, string]>
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setDirectoryTab(key)}
                        className={`touch-manipulation min-h-[40px] rounded-xl px-2 text-xs font-bold transition-colors whitespace-nowrap ${
                          directoryTab === key
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    {directoryTab === 'parties' && (
                      <>
                        <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          All Parties / Suppliers
                        </h2>
                        {scopedAllTimeReport.byParty.length === 0 ? (
                          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                            Parties appear automatically as you record deliveries.
                          </p>
                        ) : (
                          <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                            {scopedAllTimeReport.byParty.map((p) =>
                              renderEntityRow(p, 'party', () =>
                                setEntityDrill({ kind: 'party', name: p.name })
                              )
                            )}
                          </div>
                        )}
                      </>
                    )}

                    {directoryTab === 'cities' && (
                      <>
                        <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          Origin Cities (Source Hubs)
                        </h2>
                        {scopedAllTimeReport.byCity.length === 0 ? (
                          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                            Origin cities like Delhi, Surat, and Kolkata appear here.
                          </p>
                        ) : (
                          <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                            {scopedAllTimeReport.byCity.map((c) =>
                              renderEntityRow(c, 'city', () =>
                                setEntityDrill({ kind: 'city', name: c.name })
                              )
                            )}
                          </div>
                        )}
                      </>
                    )}

                    {directoryTab === 'transports' && (
                      <>
                        <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          Registered Transport Companies
                        </h2>
                        {allTimeFullReport.byTransport.length === 0 ? (
                          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                            Add your first transport delivery to populate this list.
                          </p>
                        ) : (
                          <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                            {allTimeFullReport.byTransport.map((t) =>
                              renderEntityRow(t, 'transport', () => {
                                setSelectedTransport(t.name);
                                setAppTab('summary');
                              })
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </section>
                </>
              )}
            </>
          )}
        </div>
      </main>

      {/* BOTTOM 4-TAB NAVIGATION BAR (Exact Mirror of Attendance | Salary | Transactions | Profile) */}
      <nav
        aria-label="Transport navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95"
      >
        <div className="mx-auto grid h-14 max-w-lg grid-cols-4">
          {(
            [
              ['daily', 'Daily', CalendarDays],
              ['summary', 'Summary', IndianRupee],
              ['ledger', 'Ledger', Clock],
              ['parties', 'Parties', Users],
            ] as Array<
              [
                TransportAppTab,
                string,
                React.ComponentType<{ className?: string }>,
              ]
            >
          ).map(([tabKey, label, Icon]) => {
            const isActive = appTab === tabKey;
            return (
              <button
                key={tabKey}
                type="button"
                onClick={() => {
                  setAppTab(tabKey);
                  setEntityDrill(null);
                }}
                className={`touch-manipulation flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-tight transition-colors ${
                  isActive
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ==================== MODAL SHEET 1: ADD DELIVERY / LR ==================== */}
      {showAddSheet && !readOnly && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-4 pb-6 shadow-2xl sm:rounded-3xl sm:p-5 dark:bg-slate-900">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden dark:bg-slate-700" />
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Add Transport Delivery
              </h3>
              <button
                type="button"
                onClick={() => setShowAddSheet(false)}
                aria-label="Close form"
                className="touch-manipulation flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDelivery} className="mt-3 space-y-3">
              {/* Row 1: Transport Company + LR / Lot No */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Transport Company *
                  </label>
                  <input
                    type="text"
                    value={transportName}
                    onChange={(e) => {
                      setTransportName(e.target.value);
                      setFormError('');
                    }}
                    placeholder="e.g. VRL, NGP Transport"
                    maxLength={80}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  {knownTransports.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {knownTransports.slice(0, 5).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setTransportName(t)}
                          className="touch-manipulation rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    LR / Lot No.
                  </label>
                  <input
                    type="text"
                    value={lrNumber}
                    onChange={(e) => setLrNumber(e.target.value)}
                    placeholder="e.g. 9800 or LR-442"
                    maxLength={40}
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              {/* Row 2: Party / Company + Origin City */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Party / Company
                  </label>
                  <input
                    type="text"
                    value={partyName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPartyName(val);
                      const mappedCity = partyCityMap.get(val.trim().toLowerCase());
                      if (mappedCity && !originCity) setOriginCity(mappedCity);
                    }}
                    placeholder="e.g. Riddhi Textiles"
                    maxLength={80}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  {knownParties.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {knownParties.slice(0, 4).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => {
                            setPartyName(p);
                            const mappedCity = partyCityMap.get(p.toLowerCase());
                            if (mappedCity) setOriginCity(mappedCity);
                          }}
                          className="touch-manipulation rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    From City
                  </label>
                  <input
                    type="text"
                    value={originCity}
                    onChange={(e) => setOriginCity(e.target.value)}
                    placeholder="e.g. Delhi, Surat, Kolkata"
                    maxLength={48}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {suggestedCities.slice(0, 6).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setOriginCity(c)}
                        className={`touch-manipulation rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          originCity.toLowerCase() === c.toLowerCase()
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Row 3: Date + Total Lots + Received Now */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Date
                  </label>
                  <input
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Total Lots
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={totalLotsInput}
                    onChange={(e) => {
                      setTotalLotsInput(e.target.value);
                      if (
                        !receivedLotsInput ||
                        receivedLotsInput === totalLotsInput
                      ) {
                        setReceivedLotsInput(e.target.value);
                      }
                    }}
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Received Now
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    max={totalLotsInput || undefined}
                    value={receivedLotsInput}
                    onChange={(e) => setReceivedLotsInput(e.target.value)}
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              {Number(totalLotsInput) > Number(receivedLotsInput) &&
                Number(totalLotsInput) > 0 && (
                  <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                    Partial delivery:{' '}
                    {Number(totalLotsInput) - Number(receivedLotsInput)} lot(s)
                    will stay in Pending Parcels until received later.
                  </div>
                )}

              {/* Row 4: Freight Amount + Credit/Paid Mode */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Transport Freight (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={freightAmt}
                    onChange={(e) => {
                      setFreightAmt(e.target.value);
                      setFormError('');
                    }}
                    placeholder="Enter any ₹ amount"
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  {recentFareSuggestions.freight.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {recentFareSuggestions.freight.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => {
                            setFreightAmt(String(amt));
                            setFormError('');
                          }}
                          className={`font-mono-num touch-manipulation rounded-lg px-2 py-1 text-[11px] font-semibold tabular-nums transition-colors ${
                            Number(freightAmt) === amt
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {formatRs(amt)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Freight Status
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFreightMode('credit')}
                      className={`touch-manipulation min-h-[44px] rounded-xl border text-xs font-bold transition-colors ${
                        freightMode === 'credit'
                          ? 'border-amber-600 bg-amber-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                      }`}
                    >
                      Credit (Due)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFreightMode('paid')}
                      className={`touch-manipulation min-h-[44px] rounded-xl border text-xs font-bold transition-colors ${
                        freightMode === 'paid'
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                      }`}
                    >
                      Paid Now
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 5: Auto/Rickshaw + Note */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Auto / Rickshaw Paid (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={cartageAmt}
                    onChange={(e) => {
                      setCartageAmt(e.target.value);
                      setFormError('');
                    }}
                    placeholder="Enter any ₹ amount"
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  {recentFareSuggestions.cartage.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {recentFareSuggestions.cartage.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => {
                            setCartageAmt(String(amt));
                            setFormError('');
                          }}
                          className={`font-mono-num touch-manipulation rounded-lg px-2 py-1 text-[11px] font-semibold tabular-nums transition-colors ${
                            Number(cartageAmt) === amt
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {formatRs(amt)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={entryNote}
                    onChange={(e) => setEntryNote(e.target.value)}
                    placeholder="e.g. 2 bales cotton"
                    maxLength={120}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              {formError && (
                <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                className="touch-manipulation flex min-h-[48px] w-full items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white transition-colors hover:bg-indigo-700"
              >
                Save Delivery Entry
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL SHEET 2: RECEIVE PENDING LOTS ==================== */}
      {receivingEntry && !readOnly && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl bg-white p-4 pb-6 shadow-2xl sm:rounded-3xl sm:p-5 dark:bg-slate-900">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden dark:bg-slate-700" />
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Receive Pending Lots
                </h3>
                <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {receivingEntry.transportName}
                  {receivingEntry.lrNumber ? ` · LR ${receivingEntry.lrNumber}` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReceivingEntryId(null)}
                aria-label="Close receive sheet"
                className="touch-manipulation flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmReceiveLots} className="mt-3.5 space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Lots Received Now
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    max={Math.max(
                      1,
                      (Number(receivingEntry.totalLots) || 1) -
                        (Number(receivingEntry.receivedLots) || 0)
                    )}
                    value={receiveLotsQty}
                    onChange={(e) => {
                      setReceiveLotsQty(e.target.value);
                      setReceiveError('');
                    }}
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Received Date
                  </label>
                  <input
                    type="date"
                    value={receiveDate}
                    onChange={(e) => setReceiveDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Auto / Rickshaw Today (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={receiveCartage}
                    onChange={(e) => setReceiveCartage(e.target.value)}
                    placeholder="Enter any ₹ amount"
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  {recentFareSuggestions.cartage.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {recentFareSuggestions.cartage.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setReceiveCartage(String(amt))}
                          className={`font-mono-num touch-manipulation rounded-lg px-2 py-1 text-[11px] font-semibold tabular-nums transition-colors ${
                            Number(receiveCartage) === amt
                              ? 'bg-amber-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-amber-50 hover:text-amber-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {formatRs(amt)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={receiveNote}
                    onChange={(e) => setReceiveNote(e.target.value)}
                    placeholder="Balance lot received"
                    maxLength={80}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-amber-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              {receiveError && (
                <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {receiveError}
                </div>
              )}

              <button
                type="submit"
                className="touch-manipulation flex min-h-[48px] w-full items-center justify-center rounded-xl bg-amber-600 text-sm font-bold text-white transition-colors hover:bg-amber-700"
              >
                Confirm Receipt
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL SHEET 3: PAY TRANSPORT CREDIT ==================== */}
      {paySheetTransport && !readOnly && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl bg-white p-4 pb-6 shadow-2xl sm:rounded-3xl sm:p-5 dark:bg-slate-900">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden dark:bg-slate-700" />
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-base font-extrabold text-slate-900 dark:text-white">
                  Pay {paySheetTransport}
                </h3>
                <div className="font-mono-num text-xs font-semibold text-amber-700 tabular-nums dark:text-amber-400">
                  Credit Due: {formatRs(payTargetBalance)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPaySheetTransport(null)}
                aria-label="Close payment sheet"
                className="touch-manipulation flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveTransportPayment}
              className="mt-3.5 space-y-3"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Payment Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={payAmt}
                    onChange={(e) => {
                      setPayAmt(e.target.value);
                      setPayError('');
                    }}
                    placeholder="0"
                    className="font-mono-num min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>
              </div>

              {payTargetBalance > 0 && (
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => setPayAmt(String(payTargetBalance))}
                    className="font-bold text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    Fill Full Due ({formatRs(payTargetBalance)})
                  </button>
                  {Number(payAmt) > 0 && (
                    <span className="font-mono-num text-slate-500 tabular-nums dark:text-slate-400">
                      After pay:{' '}
                      {formatRs(Math.max(0, payTargetBalance - Number(payAmt)))}
                    </span>
                  )}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Cash / UPI / Bill settlement"
                  maxLength={120}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              {payError && (
                <div className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {payError}
                </div>
              )}

              <button
                type="submit"
                className="touch-manipulation flex min-h-[48px] w-full items-center justify-center rounded-xl bg-emerald-600 text-sm font-bold text-white transition-colors hover:bg-emerald-700"
              >
                Save Payment
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(workspaceContent, document.body);
  }
  return workspaceContent;
};
