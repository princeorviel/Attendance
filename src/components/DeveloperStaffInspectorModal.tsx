import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  ChevronDown,
  Lock,
  Monitor,
  Plus,
  RotateCcw,
  Search,
  Smartphone,
  Users,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import {
  Account,
  AttendanceStatus,
  BusinessSetupProfile,
  DataMismatchItem,
  MoneyEntry,
  SalaryRule,
  ShopDoc,
  ShopRequestDoc,
} from '../types';
import {
  calculateMonthSummary,
  formatRs,
  makeDateKey,
} from '../utils/hazri';
import {
  buildStaffEffectiveAccount,
  computeAccountMismatches,
  getNowHHMM,
  isDateLockedForShop,
} from '../utils/dataLock';
import {
  InspectorStaffEntry,
  sanitizeDaysMap,
  sanitizeMoneyEntries,
} from '../utils/staffInspectorAdapter';
import { StaffBasedPreview } from './StaffBasedPreview';
import { DataLockStatusCard } from './DataLockStatusCard';
import { LegalInquiryType, LegalTab } from './LegalInfoModal';
import { Avatar } from './Avatar';

export interface InspectorCommitOptions {
  salaryRule?: SalaryRule;
  monthKey?: string;
  changedFields?: Array<'days' | 'money' | 'sal' | 'profile' | 'salaryRule'>;
}

export interface DeveloperStaffInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessName: string;
  businessCategoryLabel: string;
  businessProfile?: BusinessSetupProfile | null;
  entries: InspectorStaffEntry[];
  initialStaffId?: string;
  theme: 'light' | 'dark';
  onToggleTheme?: () => void;
  onOpenCreateStaff?: () => void;
  onOpenSyncSandbox?: () => void;
  onCommitAccountChange?: (
    staffId: string,
    updatedAccount: Account,
    options?: InspectorCommitOptions
  ) => void;
  cloudJoinCode?: string;
  isCloudConnected?: boolean;
  ownerPhone?: string;
  defaultSalaryRule?: SalaryRule;
  shop?: ShopDoc | null;
  nowHHMM?: string;
  rawCloudAccounts?: Account[];
  shopRequests?: ShopRequestDoc[];
  onSendMismatchReviewForStaff?: (
    staffAccount: Account,
    mismatch: DataMismatchItem,
    note: string
  ) => Promise<void>;
  onContactDeveloper?: () => void;
  onOpenLegal?: (tab: LegalTab, inquiryType?: LegalInquiryType) => void;
}

type DevicePreviewMode = 'mobile' | 'desktop';

function getLocalTodayKey(): string {
  const d = new Date();
  return makeDateKey(d.getFullYear(), d.getMonth(), d.getDate());
}

function getLocalMonthRange(year: number, monthIndex: number): { start: string; end: string } {
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  return {
    start: makeDateKey(year, monthIndex, 1),
    end: makeDateKey(year, monthIndex, lastDay),
  };
}

function getLocalNowTimeLabel(): string {
  const d = new Date();
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function cloneAccount(acct: Account): Account {
  return {
    ...acct,
    days: Object.fromEntries(
      Object.entries(acct.days || {}).map(([k, v]) => [k, { ...v }])
    ),
    money: (acct.money || []).map((m) => ({ ...m })),
    sal: { ...(acct.sal || {}) },
  };
}

export const DeveloperStaffInspectorModal: React.FC<
  DeveloperStaffInspectorModalProps
> = ({
  isOpen,
  onClose,
  businessName,
  businessCategoryLabel,
  businessProfile = null,
  entries,
  initialStaffId,
  theme,
  onToggleTheme,
  onOpenCreateStaff,
  onOpenSyncSandbox,
  onCommitAccountChange,
  cloudJoinCode = '',
  isCloudConnected = false,
  ownerPhone = '',
  defaultSalaryRule,
  shop = null,
  nowHHMM,
  rawCloudAccounts,
  shopRequests = [],
  onSendMismatchReviewForStaff,
  onContactDeveloper,
  onOpenLegal,
}) => {
  const isLiveSaveEnabled = Boolean(onCommitAccountChange);
  const effectiveNowHHMM = nowHHMM || getNowHHMM();
  const now = useMemo(() => new Date(), []);
  const [deviceMode, setDeviceMode] = useState<DevicePreviewMode>('mobile');
  const [desktopFitOnMobile, setDesktopFitOnMobile] = useState<boolean>(false);
  const [staffMenuOpen, setStaffMenuOpen] = useState<boolean>(false);
  const [saveFlash, setSaveFlash] = useState<boolean>(false);
  const saveFlashTimerRef = useRef<number | null>(null);
  const staffMenuRef = useRef<HTMLDivElement | null>(null);
  const [selectedId, setSelectedId] = useState<string>(
    initialStaffId || entries[0]?.id || ''
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [year, setYear] = useState<number>(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState<number>(now.getMonth());
  const todayKey = useMemo(() => getLocalTodayKey(), []);
  const { start: monthStart, end: monthEnd } = useMemo(
    () => getLocalMonthRange(year, monthIndex),
    [year, monthIndex]
  );
  const [upToDate, setUpToDate] = useState<string>(() =>
    todayKey >= monthStart && todayKey <= monthEnd ? todayKey : monthEnd
  );

  const [sandboxMap, setSandboxMap] = useState<Record<string, Account>>({});
  const [salaryRuleMap, setSalaryRuleMap] = useState<Record<string, SalaryRule>>({});
  const [dirtyMap, setDirtyMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    return () => {
      if (saveFlashTimerRef.current !== null) {
        window.clearTimeout(saveFlashTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setStaffMenuOpen(false);
      return;
    }
    if (initialStaffId && entries.some((e) => e.id === initialStaffId)) {
      setSelectedId(initialStaffId);
    } else if (!entries.some((e) => e.id === selectedId)) {
      setSelectedId(entries[0]?.id || '');
    }
  }, [isOpen, initialStaffId, entries, selectedId]);

  useEffect(() => {
    const nextUpTo =
      todayKey >= monthStart && todayKey <= monthEnd ? todayKey : monthEnd;
    setUpToDate(nextUpTo);
  }, [monthStart, monthEnd, todayKey]);

  useEffect(() => {
    if (!isOpen) return;
    setSandboxMap((prev) => {
      const next = { ...prev };
      for (const entry of entries) {
        if (isLiveSaveEnabled || !dirtyMap[entry.id]) {
          next[entry.id] = cloneAccount(entry.account);
        }
      }
      return next;
    });
  }, [isOpen, entries, dirtyMap, isLiveSaveEnabled]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (staffMenuOpen) setStaffMenuOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, staffMenuOpen, onClose]);

  useEffect(() => {
    if (!staffMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (staffMenuRef.current && !staffMenuRef.current.contains(e.target as Node)) {
        setStaffMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [staffMenuOpen]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.roleBadge.toLowerCase().includes(q) ||
        (e.phone || '').includes(q)
    );
  }, [entries, searchQuery]);

  const activeEntry = useMemo(
    () => entries.find((e) => e.id === selectedId) || entries[0] || null,
    [entries, selectedId]
  );

  const activeAccount: Account | null = useMemo(() => {
    if (!activeEntry) return null;
    return sandboxMap[activeEntry.id] || activeEntry.account;
  }, [activeEntry, sandboxMap]);

  const activeSalaryRule: SalaryRule | undefined = useMemo(() => {
    if (!activeEntry) return defaultSalaryRule;
    return salaryRuleMap[activeEntry.id] || activeEntry.salaryRule || defaultSalaryRule;
  }, [activeEntry, salaryRuleMap, defaultSalaryRule]);

  const activeIndex = useMemo(() => {
    if (!activeEntry) return 0;
    const idx = entries.findIndex((e) => e.id === activeEntry.id);
    return idx >= 0 ? idx : 0;
  }, [entries, activeEntry]);

  const rawCloudAccountById = useMemo(() => {
    const map = new Map<string, Account>();
    for (const acct of rawCloudAccounts || []) {
      map.set(acct.id, acct);
    }
    return map;
  }, [rawCloudAccounts]);

  const entryMismatchCountMap = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!shop) return counts;
    for (const entry of entries) {
      const rawAcct = rawCloudAccountById.get(entry.id);
      const staffViewAcct = sandboxMap[entry.id] || entry.account;
      const mergedForCompare: Account = rawAcct
        ? {
            ...rawAcct,
            selfDays: staffViewAcct.days || {},
            selfMoney: staffViewAcct.money || [],
            selfSal: staffViewAcct.sal || {},
          }
        : staffViewAcct;
      counts[entry.id] = computeAccountMismatches(
        mergedForCompare,
        shop,
        todayKey,
        effectiveNowHHMM
      ).length;
    }
    return counts;
  }, [shop, entries, rawCloudAccountById, sandboxMap, todayKey, effectiveNowHHMM]);

  const rawActiveForLockCheck: Account | null = useMemo(() => {
    if (!activeEntry || !activeAccount) return null;
    if (!shop) return activeAccount;
    const rawAcct = rawCloudAccountById.get(activeEntry.id);
    if (!rawAcct) return activeAccount;
    return {
      ...rawAcct,
      selfDays: activeAccount.days || {},
      selfMoney: activeAccount.money || [],
      selfSal: activeAccount.sal || {},
    };
  }, [activeEntry, activeAccount, shop, rawCloudAccountById]);

  const activeMismatches = useMemo(() => {
    if (!shop || !rawActiveForLockCheck) return [];
    return computeAccountMismatches(
      rawActiveForLockCheck,
      shop,
      todayKey,
      effectiveNowHHMM
    );
  }, [shop, rawActiveForLockCheck, todayKey, effectiveNowHHMM]);

  const isActiveStaffSystemLocked = Boolean(shop && activeMismatches.length > 0);
  const isTodayLockedForActiveStaff = Boolean(
    shop && isDateLockedForShop(shop, todayKey, todayKey, effectiveNowHHMM)
  );

  const activeMismatchedDates = useMemo(() => {
    const set = new Set<string>();
    for (const m of activeMismatches) {
      if (m.dateKey) set.add(m.dateKey);
    }
    return set;
  }, [activeMismatches]);

  const activeLockedDates = useMemo(() => {
    const set = new Set<string>();
    if (!shop) return set;
    const totalDays = new Date(year, monthIndex + 1, 0).getDate();
    for (let d = 1; d <= totalDays; d++) {
      const dk = makeDateKey(year, monthIndex, d);
      if (isDateLockedForShop(shop, dk, todayKey, effectiveNowHHMM)) {
        set.add(dk);
      }
    }
    if (isDateLockedForShop(shop, todayKey, todayKey, effectiveNowHHMM)) {
      set.add(todayKey);
    }
    return set;
  }, [shop, year, monthIndex, todayKey, effectiveNowHHMM]);

  const displayAccount: Account | null = useMemo(() => {
    if (!activeAccount) return null;
    if (shop && rawActiveForLockCheck) {
      return buildStaffEffectiveAccount(
        rawActiveForLockCheck,
        shop,
        todayKey,
        effectiveNowHHMM
      );
    }
    return activeAccount;
  }, [activeAccount, shop, rawActiveForLockCheck, todayKey, effectiveNowHHMM]);

  const isDirty = Boolean(activeEntry && dirtyMap[activeEntry.id]);

  const calculation = useMemo(() => {
    if (!displayAccount) return null;
    return calculateMonthSummary(
      displayAccount,
      year,
      monthIndex,
      upToDate,
      todayKey,
      activeSalaryRule
    );
  }, [displayAccount, year, monthIndex, upToDate, todayKey, activeSalaryRule]);

  if (!isOpen) return null;

  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

  const triggerSaveFlash = () => {
    setSaveFlash(true);
    if (saveFlashTimerRef.current !== null) {
      window.clearTimeout(saveFlashTimerRef.current);
    }
    saveFlashTimerRef.current = window.setTimeout(() => {
      setSaveFlash(false);
    }, 1500);
  };

  const applyMoneyForDateClean = (
    money: MoneyEntry[] | undefined,
    dateKey: string,
    advance: number,
    payment: number,
    advNote = '',
    payNote = ''
  ): MoneyEntry[] => {
    const existing = money || [];
    const filtered = existing.filter(
      (m) => !(m.d === dateKey && (m.t === 'adv' || m.t === 'pay'))
    );
    const nowTs = Date.now();
    if (advance > 0) {
      filtered.push({
        id: nowTs + 1,
        t: 'adv',
        a: Math.round(advance),
        d: dateKey,
        n: (advNote || 'Advance').trim(),
      });
    }
    if (payment > 0) {
      filtered.push({
        id: nowTs + 2,
        t: 'pay',
        a: Math.round(payment),
        d: dateKey,
        n: (payNote || 'Payment').trim(),
      });
    }
    return sanitizeMoneyEntries(filtered);
  };

  const mutateActiveAccount = (
    updater: (prev: Account) => Account,
    changedFields: Array<'days' | 'money' | 'sal' | 'profile' | 'salaryRule'>
  ) => {
    if (!activeEntry) return;
    const id = activeEntry.id;
    const base = sandboxMap[id] || cloneAccount(activeEntry.account);
    const rawNext = updater(base);
    const cleanNext: Account = {
      ...rawNext,
      days: sanitizeDaysMap(rawNext.days),
      money: sanitizeMoneyEntries(rawNext.money),
    };
    setSandboxMap((prev) => ({ ...prev, [id]: cleanNext }));
    if (onCommitAccountChange) {
      onCommitAccountChange(id, cleanNext, {
        monthKey,
        changedFields,
      });
      triggerSaveFlash();
    } else {
      setDirtyMap((prev) => ({ ...prev, [id]: true }));
    }
  };

  const handleResetActive = () => {
    if (!activeEntry) return;
    setSandboxMap((prev) => ({
      ...prev,
      [activeEntry.id]: cloneAccount(activeEntry.account),
    }));
    setSalaryRuleMap((prev) => {
      const next = { ...prev };
      delete next[activeEntry.id];
      return next;
    });
    setDirtyMap((prev) => ({ ...prev, [activeEntry.id]: false }));
  };

  const isDateBlockedForActiveStaff = (dateKey: string): boolean => {
    if (isActiveStaffSystemLocked) return true;
    if (shop && isDateLockedForShop(shop, dateKey, todayKey, effectiveNowHHMM)) {
      return true;
    }
    return false;
  };

  const handleMarkTodayPresent = () => {
    if (isDateBlockedForActiveStaff(todayKey)) return;
    mutateActiveAccount(
      (prev) => ({
        ...prev,
        days: {
          ...prev.days,
          [todayKey]: {
            ...(prev.days?.[todayKey] || {}),
            s: 'P',
            inTime: prev.days?.[todayKey]?.inTime || getLocalNowTimeLabel(),
          },
        },
      }),
      ['days']
    );
  };

  const handlePunchOutToday = () => {
    if (isDateBlockedForActiveStaff(todayKey)) return;
    mutateActiveAccount(
      (prev) => ({
        ...prev,
        days: {
          ...prev.days,
          [todayKey]: {
            ...(prev.days?.[todayKey] || {}),
            s: prev.days?.[todayKey]?.s || 'P',
            outTime: getLocalNowTimeLabel(),
          },
        },
      }),
      ['days']
    );
  };

  const handleQuickTodayStatus = (status: Exclude<AttendanceStatus, ''>) => {
    if (isDateBlockedForActiveStaff(todayKey)) return;
    mutateActiveAccount(
      (prev) => ({
        ...prev,
        days: {
          ...prev.days,
          [todayKey]: {
            ...(prev.days?.[todayKey] || {}),
            s: status,
            ...(status === 'P' || status === 'H'
              ? { inTime: prev.days?.[todayKey]?.inTime || getLocalNowTimeLabel() }
              : {}),
          },
        },
      }),
      ['days']
    );
  };

  const handleSaveDayStatus = (
    dateKey: string,
    status: AttendanceStatus,
    note: string,
    advance: number,
    payment: number,
    advNote?: string,
    payNote?: string,
    dailyTa?: number,
    dailyTaNote?: string,
    dailyComm?: number,
    dailySales?: number,
    dailyCommNote?: string
  ) => {
    if (isDateBlockedForActiveStaff(dateKey)) return;
    mutateActiveAccount(
      (prev) => {
        const nextEntry = {
          ...(prev.days?.[dateKey] || {}),
          s: status,
        };
        const trimmedNote = note.trim();
        if (trimmedNote) nextEntry.n = trimmedNote;
        else delete nextEntry.n;

        if (dailyTa !== undefined) {
          if (dailyTa > 0) {
            nextEntry.ta = Math.round(dailyTa);
            if (dailyTaNote?.trim()) nextEntry.taNote = dailyTaNote.trim();
            else delete nextEntry.taNote;
          } else {
            delete nextEntry.ta;
            delete nextEntry.taNote;
          }
        }
        if (dailyComm !== undefined || dailySales !== undefined) {
          const cleanComm = Math.max(
            0,
            Math.round((Number(dailyComm) || 0) * 100) / 100
          );
          const cleanSales = Math.max(
            0,
            Math.round((Number(dailySales) || 0) * 100) / 100
          );
          if (cleanComm > 0) nextEntry.comm = cleanComm;
          else delete nextEntry.comm;
          if (cleanSales > 0) nextEntry.sales = cleanSales;
          else delete nextEntry.sales;
          if ((cleanComm > 0 || cleanSales > 0) && dailyCommNote?.trim()) {
            nextEntry.commNote = dailyCommNote.trim();
          } else {
            delete nextEntry.commNote;
          }
        }

        const nextDays = {
          ...prev.days,
          [dateKey]: nextEntry,
        };
        const nextMoney = applyMoneyForDateClean(
          prev.money,
          dateKey,
          advance,
          payment,
          advNote !== undefined ? advNote : note,
          payNote !== undefined ? payNote : note
        );
        return { ...prev, days: nextDays, money: nextMoney };
      },
      ['days', 'money']
    );
  };

  const handleSaveNoteAndMoneyOnly = (
    dateKey: string,
    note: string,
    advance: number,
    payment: number,
    advNote?: string,
    payNote?: string,
    dailyTa?: number,
    dailyTaNote?: string,
    dailyComm?: number,
    dailySales?: number,
    dailyCommNote?: string
  ) => {
    if (isDateBlockedForActiveStaff(dateKey)) return;
    mutateActiveAccount(
      (prev) => {
        const nextDays = { ...prev.days };
        const existing = nextDays[dateKey];
        const trimmedNote = note.trim();
        if (
          trimmedNote ||
          existing ||
          (dailyTa && dailyTa > 0) ||
          (dailyComm && dailyComm > 0) ||
          (dailySales && dailySales > 0)
        ) {
          const updatedEntry = {
            ...(existing || { s: '' as AttendanceStatus }),
          };
          if (trimmedNote) updatedEntry.n = trimmedNote;
          else delete updatedEntry.n;

          if (dailyTa !== undefined) {
            if (dailyTa > 0) {
              updatedEntry.ta = Math.round(dailyTa);
              if (dailyTaNote?.trim()) updatedEntry.taNote = dailyTaNote.trim();
              else delete updatedEntry.taNote;
            } else {
              delete updatedEntry.ta;
              delete updatedEntry.taNote;
            }
          }
          if (dailyComm !== undefined || dailySales !== undefined) {
            const cleanComm = Math.max(
              0,
              Math.round((Number(dailyComm) || 0) * 100) / 100
            );
            const cleanSales = Math.max(
              0,
              Math.round((Number(dailySales) || 0) * 100) / 100
            );
            if (cleanComm > 0) updatedEntry.comm = cleanComm;
            else delete updatedEntry.comm;
            if (cleanSales > 0) updatedEntry.sales = cleanSales;
            else delete updatedEntry.sales;
            if ((cleanComm > 0 || cleanSales > 0) && dailyCommNote?.trim()) {
              updatedEntry.commNote = dailyCommNote.trim();
            } else {
              delete updatedEntry.commNote;
            }
          }
          nextDays[dateKey] = updatedEntry;
        }
        const nextMoney = applyMoneyForDateClean(
          prev.money,
          dateKey,
          advance,
          payment,
          advNote !== undefined ? advNote : note,
          payNote !== undefined ? payNote : note
        );
        return { ...prev, days: nextDays, money: nextMoney };
      },
      ['days', 'money']
    );
  };

  const handleClearDayMoney = (dateKey: string) => {
    if (isDateBlockedForActiveStaff(dateKey)) return;
    mutateActiveAccount(
      (prev) => ({
        ...prev,
        money: (prev.money || []).filter((m) => m.d !== dateKey),
      }),
      ['money']
    );
  };

  const handleClearDayStatus = (dateKey: string) => {
    if (isDateBlockedForActiveStaff(dateKey)) return;
    mutateActiveAccount(
      (prev) => {
        const nextDays = { ...prev.days };
        delete nextDays[dateKey];
        return { ...prev, days: nextDays };
      },
      ['days']
    );
  };

  const handleAddLedgerEntry = (
    entry: Omit<MoneyEntry, 'id'>
  ): { ok: boolean; error?: string } => {
    if (isActiveStaffSystemLocked) {
      return {
        ok: false,
        error: 'System locked — resolve data mismatch with owner first.',
      };
    }
    if (shop && isDateLockedForShop(shop, entry.d, todayKey, effectiveNowHHMM)) {
      return {
        ok: false,
        error: 'This date is locked — contact your employer.',
      };
    }
    if (!entry.a || entry.a <= 0) {
      return { ok: false, error: 'Enter a valid amount' };
    }
    mutateActiveAccount(
      (prev) => ({
        ...prev,
        money: [...(prev.money || []), { ...entry, id: Date.now() }],
      }),
      ['money']
    );
    return { ok: true };
  };

  const handleUpdateLedgerEntry = (id: number, note: string) => {
    if (isActiveStaffSystemLocked) return;
    const target = (activeAccount?.money || []).find((m) => m.id === id);
    if (target && shop && isDateLockedForShop(shop, target.d, todayKey, effectiveNowHHMM)) {
      return;
    }
    mutateActiveAccount(
      (prev) => ({
        ...prev,
        money: (prev.money || []).map((m) => (m.id === id ? { ...m, n: note } : m)),
      }),
      ['money']
    );
  };

  const handleDeleteLedgerEntry = (id: number) => {
    if (isActiveStaffSystemLocked) return;
    const target = (activeAccount?.money || []).find((m) => m.id === id);
    if (target && shop && isDateLockedForShop(shop, target.d, todayKey, effectiveNowHHMM)) {
      return;
    }
    mutateActiveAccount(
      (prev) => ({
        ...prev,
        money: (prev.money || []).filter((m) => m.id !== id),
      }),
      ['money']
    );
  };

  const handleChangeSalary = (amount: number) => {
    if (isActiveStaffSystemLocked) return;
    mutateActiveAccount(
      (prev) => ({
        ...prev,
        sal: { ...(prev.sal || {}), [monthKey]: Math.max(0, amount) },
      }),
      ['sal']
    );
  };

  const handleChangeSalaryRule = (rule: SalaryRule) => {
    if (!activeEntry || isActiveStaffSystemLocked) return;
    const id = activeEntry.id;
    setSalaryRuleMap((prev) => ({ ...prev, [id]: rule }));
    if (onCommitAccountChange) {
      const base = sandboxMap[id] || cloneAccount(activeEntry.account);
      onCommitAccountChange(id, base, {
        salaryRule: rule,
        monthKey,
        changedFields: ['salaryRule', 'sal'],
      });
      triggerSaveFlash();
    } else {
      setDirtyMap((prev) => ({ ...prev, [id]: true }));
    }
  };

  const handleUpdateProfile = (patch: {
    name?: string;
    ph?: string;
    post?: string;
    staffAddress?: string;
    workplace?: string;
    workplaceType?: string;
    workplaceLocation?: string;
    taEnabled?: boolean;
    taAmount?: number;
    taMode?: 'monthly' | 'per_day';
    daEnabled?: boolean;
    daPercent?: number;
    commissionEnabled?: boolean;
    commissionRate?: number;
  }) => {
    mutateActiveAccount(
      (prev) => ({
        ...prev,
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.ph !== undefined ? { ph: patch.ph } : {}),
        ...(patch.post !== undefined ? { post: patch.post } : {}),
        ...(patch.staffAddress !== undefined
          ? { staffAddress: patch.staffAddress }
          : {}),
        ...(patch.workplaceType !== undefined
          ? { workplaceType: patch.workplaceType }
          : {}),
        ...(patch.workplaceLocation !== undefined
          ? { workplaceLocation: patch.workplaceLocation }
          : {}),
        ...(!isActiveStaffSystemLocked && patch.taEnabled !== undefined
          ? { taEnabled: patch.taEnabled }
          : {}),
        ...(!isActiveStaffSystemLocked && patch.taAmount !== undefined
          ? { taAmount: patch.taAmount }
          : {}),
        ...(!isActiveStaffSystemLocked && patch.taMode !== undefined
          ? { taMode: patch.taMode }
          : {}),
        ...(!isActiveStaffSystemLocked && patch.daEnabled !== undefined
          ? { daEnabled: patch.daEnabled }
          : {}),
        ...(!isActiveStaffSystemLocked && patch.daPercent !== undefined
          ? { daPercent: patch.daPercent }
          : {}),
        ...(!isActiveStaffSystemLocked && patch.commissionEnabled !== undefined
          ? { commissionEnabled: patch.commissionEnabled }
          : {}),
        ...(!isActiveStaffSystemLocked && patch.commissionRate !== undefined
          ? { commissionRate: patch.commissionRate }
          : {}),
      }),
      ['profile']
    );
  };

  const dataLockBannerNode =
    shop && rawActiveForLockCheck ? (
      <DataLockStatusCard
        shop={shop}
        role="staff"
        todayKey={todayKey}
        nowHHMM={effectiveNowHHMM}
        staffAccounts={rawCloudAccounts || [rawActiveForLockCheck]}
        currentAccount={rawActiveForLockCheck}
        requests={shopRequests}
        onLockDate={async () => undefined}
        onSendMismatchReview={
          onSendMismatchReviewForStaff
            ? (mismatch, note) =>
                onSendMismatchReviewForStaff(rawActiveForLockCheck, mismatch, note)
            : undefined
        }
        onContactDeveloper={onContactDeveloper}
      />
    ) : null;

  const renderStaffDashboard = (mode: DevicePreviewMode) => {
    if (!displayAccount || !calculation) return null;
    return (
      <StaffBasedPreview
        key={`${displayAccount.id}-${mode}`}
        account={displayAccount}
        year={year}
        monthIndex={monthIndex}
        todayKey={todayKey}
        upToDate={upToDate}
        monthStart={monthStart}
        monthEnd={monthEnd}
        calculation={calculation}
        defaultSalaryRule={activeSalaryRule}
        cloudRole="staff"
        readOnlyFinance={isActiveStaffSystemLocked}
        readOnlyAttendance={isActiveStaffSystemLocked}
        theme={theme}
        embeddedDeviceMode={mode}
        onPrevMonth={() => {
          if (monthIndex === 0) {
            setMonthIndex(11);
            setYear((y) => y - 1);
          } else {
            setMonthIndex((m) => m - 1);
          }
        }}
        onNextMonth={() => {
          if (monthIndex === 11) {
            setMonthIndex(0);
            setYear((y) => y + 1);
          } else {
            setMonthIndex((m) => m + 1);
          }
        }}
        onResetToCurrentMonth={() => {
          const d = new Date();
          setYear(d.getFullYear());
          setMonthIndex(d.getMonth());
        }}
        onJumpToMonthYear={(nextY, nextM) => {
          setYear(nextY);
          setMonthIndex(nextM);
        }}
        onChangeUpToDate={setUpToDate}
        onChangeSalary={handleChangeSalary}
        onChangeSalaryRule={handleChangeSalaryRule}
        onMarkTodayPresent={handleMarkTodayPresent}
        onPunchOutToday={handlePunchOutToday}
        onQuickTodayStatus={handleQuickTodayStatus}
        onSaveDayStatus={handleSaveDayStatus}
        onSaveNoteAndMoneyOnly={handleSaveNoteAndMoneyOnly}
        onClearDayMoney={handleClearDayMoney}
        onClearDayStatus={handleClearDayStatus}
        onAddLedgerEntry={handleAddLedgerEntry}
        onUpdateLedgerEntry={handleUpdateLedgerEntry}
        onDeleteLedgerEntry={handleDeleteLedgerEntry}
        onUpdateProfile={handleUpdateProfile}
        onToggleTheme={onToggleTheme || (() => undefined)}
        onExitPreview={onClose}
        onOpenShopConnect={() => undefined}
        accountsCount={1}
        allAccounts={[displayAccount]}
        canCreateAccount={false}
        userType="staff"
        activeShopName={businessName || businessCategoryLabel}
        cloudJoinCode={cloudJoinCode}
        isCloudConnected={isCloudConnected}
        accountIndex={activeIndex}
        onOpenAccountList={() => setStaffMenuOpen(true)}
        onOpenCreateAccount={() => undefined}
        ownerPhone={ownerPhone}
        businessProfile={businessProfile}
        dataLockBanner={dataLockBannerNode}
        accountMismatches={activeMismatches}
        mismatchedDates={activeMismatchedDates}
        lockedDates={activeLockedDates}
        isStaffSystemLocked={isActiveStaffSystemLocked}
        isTodayLockedForStaff={isTodayLockedForActiveStaff}
        onSendMismatchReview={
          onSendMismatchReviewForStaff && rawActiveForLockCheck
            ? (mismatch, note) =>
                onSendMismatchReviewForStaff(rawActiveForLockCheck, mismatch, note)
            : undefined
        }
        onOpenLegal={
          onOpenLegal ||
          (onContactDeveloper ? () => onContactDeveloper() : undefined)
        }
      />
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Developer Staff Live Dashboard Inspector"
      className="fixed inset-0 z-[95] flex flex-col overflow-hidden bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100"
    >
      {/* Ultra-Compact Single-Row 44px Top Strip (never wraps, zero wasted height) */}
      <header className="pt-safe relative z-40 shrink-0 border-b border-slate-200 bg-slate-900 text-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex h-11 max-w-7xl flex-nowrap items-center justify-between gap-2 px-2.5 sm:px-4">
          {/* Left: Back Button + Compact Staff Dropdown Trigger */}
          <div className="flex min-w-0 items-center gap-1.5" ref={staffMenuRef}>
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to Business Dashboard"
              title="Back to Business Dashboard"
              className="touch-manipulation inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            {entries.length > 0 ? (
              <div className="relative min-w-0">
                <button
                  type="button"
                  onClick={() => setStaffMenuOpen((v) => !v)}
                  className="touch-manipulation inline-flex h-8 max-w-[185px] items-center gap-1.5 rounded-lg bg-white/10 px-2 text-left text-xs font-bold text-white transition-colors hover:bg-white/20 sm:max-w-[260px]"
                >
                  {activeEntry && (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-extrabold text-white">
                      {(activeEntry.name || 'S').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="truncate">
                    {activeEntry ? activeEntry.name : 'Select Staff'}
                  </span>
                  <span className="hidden truncate text-[11px] font-normal text-slate-300 sm:inline">
                    · {activeEntry?.roleBadge}
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-slate-300 transition-transform ${
                      staffMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {/* Floating Staff Picker Dropdown (zero space when closed) */}
                {staffMenuOpen && (
                  <div className="absolute top-10 left-0 z-50 w-72 max-w-[calc(100vw-24px)] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
                    <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2 text-[11px] font-bold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <span className="truncate">
                        {businessName || businessCategoryLabel} ({entries.length})
                      </span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {isLiveSaveEnabled
                          ? 'Live Save'
                          : isDirty
                            ? 'Test Mode'
                            : 'Live'}
                      </span>
                    </div>

                    {entries.length > 5 && (
                      <div className="border-b border-slate-100 p-2 dark:border-slate-800">
                        <div className="relative">
                          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search staff..."
                            className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pr-2.5 pl-8 text-xs font-medium text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          />
                        </div>
                      </div>
                    )}

                    <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                      {filteredEntries.map((entry, idx) => {
                        const isActive = activeEntry?.id === entry.id;
                        const mismatchCount = entryMismatchCountMap[entry.id] || 0;
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => {
                              setSelectedId(entry.id);
                              setStaffMenuOpen(false);
                            }}
                            className={`flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors ${
                              isActive
                                ? 'bg-emerald-50/90 dark:bg-emerald-950/50'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                            }`}
                          >
                            <Avatar account={entry.account} index={idx} size="sm" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                                  {entry.name}
                                </span>
                                {mismatchCount > 0 && (
                                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-rose-100 px-1.5 py-0.5 text-[9.5px] font-bold text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                                    <Lock className="h-2.5 w-2.5" />
                                    Locked
                                  </span>
                                )}
                                {entry.todayStatus && (
                                  <span
                                    className={`font-mono-num text-[10px] font-extrabold ${
                                      entry.todayStatus === 'P'
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : entry.todayStatus === 'A'
                                          ? 'text-rose-600 dark:text-rose-400'
                                          : 'text-amber-600 dark:text-amber-400'
                                    }`}
                                  >
                                    {entry.todayStatus}
                                  </span>
                                )}
                              </div>
                              <div className="truncate text-[10.5px] text-slate-500 dark:text-slate-400">
                                {entry.roleBadge} · {entry.subtitle}
                              </div>
                            </div>
                            {isActive && (
                              <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <span className="truncate text-xs font-bold text-white">
                {businessName || businessCategoryLabel}
              </span>
            )}
          </div>

          {/* Right: Compact Lock Status + Saved Flash + Mobile/Desktop Switcher */}
          <div className="flex shrink-0 items-center gap-1.5">
            {isActiveStaffSystemLocked && (
              <span className="inline-flex h-7 items-center gap-1 rounded-md bg-rose-500/25 px-2 text-[11px] font-bold text-rose-200">
                <Lock className="h-3 w-3 shrink-0" />
                <span>Locked</span>
              </span>
            )}
            {saveFlash && isLiveSaveEnabled && (
              <span className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-500/20 px-2 text-[11px] font-bold text-emerald-300">
                <Check className="h-3 w-3 shrink-0" />
                <span>Saved</span>
              </span>
            )}
            {isDirty && !isLiveSaveEnabled && (
              <button
                type="button"
                onClick={handleResetActive}
                title="Reset test edits to live data"
                aria-label="Reset test edits"
                className="touch-manipulation inline-flex h-8 items-center gap-1 rounded-lg bg-amber-500/20 px-2 text-[11px] font-bold text-amber-300 hover:bg-amber-500/30"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}

            {deviceMode === 'desktop' && (
              <button
                type="button"
                onClick={() => setDesktopFitOnMobile((v) => !v)}
                title={desktopFitOnMobile ? '100% Desktop width' : 'Fit Desktop width'}
                className="touch-manipulation inline-flex h-8 items-center gap-1 rounded-lg bg-white/10 px-2 text-[11px] font-semibold text-slate-200 hover:bg-white/20 sm:hidden"
              >
                {desktopFitOnMobile ? (
                  <Maximize2 className="h-3.5 w-3.5" />
                ) : (
                  <Minimize2 className="h-3.5 w-3.5" />
                )}
                <span>{desktopFitOnMobile ? '100%' : 'Fit'}</span>
              </button>
            )}

            <div className="flex items-center rounded-lg bg-white/10 p-0.5">
              <button
                type="button"
                onClick={() => setDeviceMode('mobile')}
                title="Mobile View"
                aria-label="Mobile View"
                className={`touch-manipulation inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-bold whitespace-nowrap transition-colors ${
                  deviceMode === 'mobile'
                    ? 'bg-emerald-500 text-white shadow-2xs'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Mobile</span>
              </button>
              <button
                type="button"
                onClick={() => setDeviceMode('desktop')}
                title="Desktop View"
                aria-label="Desktop View"
                className={`touch-manipulation inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-bold whitespace-nowrap transition-colors ${
                  deviceMode === 'desktop'
                    ? 'bg-emerald-500 text-white shadow-2xs'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Monitor className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Desktop</span>
              </button>
            </div>

            {onOpenSyncSandbox && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSyncSandbox();
                }}
                title="Open 2-Phone Sync & Lock Simulator"
                className="touch-manipulation hidden h-8 items-center gap-1 rounded-lg bg-white/10 px-2.5 text-[11px] font-semibold text-slate-200 hover:bg-white/20 md:inline-flex"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
                <span>Sync Demo</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Preview Stage — 94%+ of viewport dedicated cleanly to Staff's real dashboard */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {entries.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <Users className="h-6 w-6" />
              </div>
              <h3 className="font-display mt-3 text-base font-bold text-slate-900 dark:text-white">
                अभी कोई Staff / Member नहीं जुड़ा है
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {businessName || businessCategoryLabel} में पहले किसी Staff या Member
                को add करें, फिर यहाँ से उनका Mobile और Desktop Dashboard Live देख
                सकते हैं।
              </p>
              <div className="mt-4 flex flex-col gap-2">
                {onOpenCreateStaff && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCreateStaff();
                    }}
                    className="touch-manipulation inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Plus className="h-4 w-4" />
                    <span>नया Staff / Member Add करें</span>
                  </button>
                )}
                {onOpenSyncSandbox && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSyncSandbox();
                    }}
                    className="touch-manipulation inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    <span>Sample 2-Phone Sync Demo देखें</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : deviceMode === 'mobile' ? (
          /* ================= MOBILE DEVICE PREVIEW ================= */
          <div className="flex h-full w-full items-center justify-center p-0 sm:p-4">
            <div className="flex h-full w-full flex-col overflow-hidden bg-white sm:h-[min(812px,calc(100dvh-76px))] sm:w-[392px] sm:rounded-[38px] sm:border-[6px] sm:border-slate-900 sm:shadow-2xl dark:bg-slate-950 dark:sm:border-slate-700">
              {/* Sleek Mobile Status Bar (only on desktop/tablet frame) */}
              <div className="hidden shrink-0 items-center justify-between bg-slate-900 px-5 py-1.5 text-[10px] font-semibold text-white sm:flex dark:bg-slate-800">
                <span className="font-mono-num">9:41</span>
                <span className="truncate px-2 text-slate-300">
                  {activeEntry?.name} · Mobile View
                </span>
                <span className="font-mono-num text-emerald-400">5G · 100%</span>
              </div>

              {/* Actual Live Staff Dashboard */}
              <div className="relative min-h-0 flex-1 overflow-hidden">
                {renderStaffDashboard('mobile')}
              </div>

              {/* Home Indicator Bar (only on desktop/tablet frame) */}
              <div className="hidden shrink-0 items-center justify-center bg-white py-1.5 sm:flex dark:bg-slate-900">
                <span className="h-1 w-28 rounded-full bg-slate-300 dark:bg-slate-700" />
              </div>
            </div>
          </div>
        ) : (
          /* ================= DESKTOP BROWSER PREVIEW ================= */
          <div className="flex h-full w-full justify-center overflow-auto p-1.5 sm:p-3">
            <div
              className={`flex h-full min-h-[520px] flex-col overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xl sm:rounded-2xl dark:border-slate-700 dark:bg-slate-950 ${
                desktopFitOnMobile
                  ? 'w-full'
                  : 'w-[1040px] max-w-none shrink-0 lg:w-full lg:max-w-[1260px]'
              }`}
            >
              {/* Compact Desktop Browser Titlebar */}
              <div className="hidden shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-slate-100 px-3.5 py-1.5 sm:flex dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                </div>

                <div className="flex min-w-0 flex-1 items-center justify-center">
                  <div className="flex max-w-md items-center gap-2 truncate rounded-md border border-slate-200 bg-white px-3 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300">
                    <Monitor className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span className="truncate">
                      {businessName || businessCategoryLabel} /{' '}
                      <strong className="text-slate-900 dark:text-white">
                        {activeEntry?.name}
                      </strong>
                    </span>
                  </div>
                </div>

                {calculation && (
                  <div className="hidden shrink-0 items-center gap-2 text-[11px] font-semibold text-slate-600 tabular-nums md:flex dark:text-slate-300">
                    <span>
                      P:{calculation.counts.P} · A:{calculation.counts.A}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">|</span>
                    <span className="font-mono-num text-emerald-700 dark:text-emerald-400">
                      Net {formatRs(calculation.netBalance)}
                    </span>
                  </div>
                )}
              </div>

              {/* Actual Live Desktop Staff Dashboard */}
              <div className="relative min-h-0 flex-1 overflow-hidden">
                {renderStaffDashboard('desktop')}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
