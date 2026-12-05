import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock,
  Copy,
  Download,
  Eye,
  FileText,
  ImagePlus,
  IndianRupee,
  Lock,
  LogOut,
  Mail,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  Store,
  Sun,
  Trash2,
  Type,
  UserCircle2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  Account,
  AttendanceStatus,
  DataMismatchItem,
  MoneyEntry,
  SalaryRule,
  ShopRole,
  StoryMediaType,
  ThemeMode,
  UserAccountType,
} from '../types';
import { AdBanner } from './AdBanner';
import { Avatar } from './Avatar';
import { DaySheetModal } from './DaySheetModal';
import { HisabCard } from './HisabCard';
import { LegalTab } from './LegalInfoModal';
import { MonthYearPickerModal } from './MonthYearPickerModal';
import { InstallShareModal } from './PWAComponents';
import {
  MONTH_NAMES,
  MonthCalculation,
  STATUS_META,
  WEEKDAYS,
  composeMoneyNote,
  formatDisplayDate,
  formatRs,
  getEffectiveStatus,
  getHolidayName,
  getLiveStories,
  getMoneyEntryNote,
  hasMoneyOnDate,
  makeDateKey,
  parseMoneyNote,
} from '../utils/hazri';

type StaffTab = 'duty' | 'salary' | 'ledger' | 'profile';

const STAFF_PREFS_KEY = 'meri_hazri_staff_prefs_v1';

interface StaffPrefs {
  workplace: string;
  reminderEnabled: boolean;
  reminderTime: string;
}

function loadStaffPrefs(): StaffPrefs {
  try {
    const raw = localStorage.getItem(STAFF_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StaffPrefs>;
      return {
        workplace: typeof parsed.workplace === 'string' ? parsed.workplace : '',
        reminderEnabled:
          typeof parsed.reminderEnabled === 'boolean' ? parsed.reminderEnabled : true,
        reminderTime:
          typeof parsed.reminderTime === 'string' && parsed.reminderTime
            ? parsed.reminderTime
            : '20:00',
      };
    }
  } catch {
    // ignore
  }
  return {
    workplace: '',
    reminderEnabled: true,
    reminderTime: '20:00',
  };
}

interface StaffBasedPreviewProps {
  account: Account;
  year: number;
  monthIndex: number;
  todayKey: string;
  upToDate: string;
  monthStart: string;
  monthEnd: string;
  calculation: MonthCalculation;
  defaultSalaryRule?: SalaryRule;
  cloudRole?: ShopRole | null;
  readOnlyFinance?: boolean;
  readOnlyAttendance?: boolean;
  theme: ThemeMode;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onResetToCurrentMonth?: () => void;
  onJumpToMonthYear?: (nextYear: number, nextMonthIndex: number) => void;
  resumeTick?: number;
  onChangeUpToDate: (value: string) => void;
  onChangeSalary: (amount: number) => void;
  onChangeSalaryRule: (
    rule: SalaryRule,
    options?: { setAsDefault?: boolean }
  ) => void;
  onMarkTodayPresent: () => void;
  onPunchOutToday: () => void;
  onQuickTodayStatus: (status: 'H' | 'L' | 'A') => void;
  onSaveDayStatus: (
    dateKey: string,
    status: AttendanceStatus,
    note: string,
    advance: number,
    payment: number,
    advNote?: string,
    payNote?: string
  ) => void;
  onSaveNoteAndMoneyOnly: (
    dateKey: string,
    note: string,
    advance: number,
    payment: number,
    advNote?: string,
    payNote?: string
  ) => void;
  onClearDayMoney: (dateKey: string) => void;
  onClearDayStatus: (dateKey: string) => void;
  onAddLedgerEntry: (
    entry: Omit<MoneyEntry, 'id'>
  ) => { ok: boolean; error?: string } | void;
  onUpdateLedgerEntry?: (id: number, note: string) => void;
  onDeleteLedgerEntry: (id: number) => void;
  onUpdateProfile: (patch: { name?: string; ph?: string }) => void;
  onToggleTheme: () => void;
  onExitPreview: () => void;
  onOpenShopConnect: () => void;
  onOpenCloudDemo?: () => void;
  onOpenLoanAccount?: () => void;
  onSaveDefaultLoanEmi?: (amount: number) => void;
  accountsCount: number;
  firebaseUserEmail?: string;
  canCreateAccount?: boolean;
  userType?: UserAccountType;
  activeShopName?: string;
  shopsCount?: number;
  onChangeUserType?: (nextType: UserAccountType) => void;
  accountIndex?: number;
  onOpenAccountList: () => void;
  onOpenCreateAccount: () => void;
  onOpenEditProfile?: () => void;
  onOpenStoryComposer?: (mode?: StoryMediaType) => void;
  onOpenStoryViewer?: () => void;
  onOpenLegal?: (tab: LegalTab) => void;
  onOpenSecurity?: () => void;
  hasEncryptionEnabled?: boolean;
  /** Per-Day Data Lock & Mismatch Integration */
  dataLockBanner?: React.ReactNode;
  accountMismatches?: DataMismatchItem[];
  mismatchedDates?: Set<string>;
  lockedDates?: Set<string>;
  isStaffSystemLocked?: boolean;
  isTodayLockedForStaff?: boolean;
  ownerPhone?: string;
  onSendMismatchReview?: (
    mismatch: DataMismatchItem,
    note: string
  ) => Promise<void>;
}

const TILE_STYLES: Record<Exclude<AttendanceStatus, ''>, string> = {
  P: 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:border-emerald-500',
  A: 'bg-red-600 border-red-600 text-white hover:bg-red-700 dark:bg-red-600 dark:border-red-500',
  L: 'bg-amber-600 border-amber-600 text-white hover:bg-amber-700 dark:bg-amber-600 dark:border-amber-500',
  H: 'bg-violet-600 border-violet-600 text-white hover:bg-violet-700 dark:bg-violet-600 dark:border-violet-500',
  O: 'bg-slate-200/80 border-slate-200 text-slate-600 hover:bg-slate-300/70 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300',
};

export const StaffBasedPreview: React.FC<StaffBasedPreviewProps> = ({
  account,
  year,
  monthIndex,
  todayKey,
  upToDate,
  monthStart,
  monthEnd,
  calculation,
  defaultSalaryRule,
  cloudRole,
  readOnlyFinance,
  readOnlyAttendance,
  theme,
  onPrevMonth,
  onNextMonth,
  onResetToCurrentMonth,
  onJumpToMonthYear,
  resumeTick = 0,
  onChangeUpToDate,
  onChangeSalary,
  onChangeSalaryRule,
  onMarkTodayPresent,
  onPunchOutToday,
  onQuickTodayStatus,
  onSaveDayStatus,
  onSaveNoteAndMoneyOnly,
  onClearDayMoney,
  onClearDayStatus,
  onAddLedgerEntry,
  onUpdateLedgerEntry,
  onDeleteLedgerEntry,
  onUpdateProfile,
  onToggleTheme,
  onOpenShopConnect,
  onOpenLoanAccount,
  accountsCount,
  firebaseUserEmail,
  canCreateAccount = true,
  userType = 'staff',
  activeShopName = '',
  shopsCount = 1,
  onChangeUserType,
  accountIndex = 0,
  onOpenAccountList,
  onOpenCreateAccount,
  onOpenEditProfile,
  onOpenStoryComposer,
  onOpenStoryViewer,
  onOpenLegal,
  onOpenSecurity,
  hasEncryptionEnabled = false,
  dataLockBanner,
  accountMismatches = [],
  mismatchedDates,
  lockedDates,
  isStaffSystemLocked = false,
  isTodayLockedForStaff = false,
  ownerPhone,
  onSendMismatchReview,
}) => {
  const [ledgerReviewSentIds, setLedgerReviewSentIds] = useState<
    Record<string, boolean>
  >({});
  const [activeTab, setActiveTab] = useState<StaffTab>('duty');
  const [dutySlide, setDutySlide] = useState<0 | 1>(0);
  const pagerRef = useRef<HTMLDivElement | null>(null);
  const pendingLedgerFilterRef = useRef<'all' | 'adv' | 'pay' | null>(null);
  const [prefs, setPrefs] = useState<StaffPrefs>(() => loadStaffPrefs());
  const [profileEditOpen, setProfileEditOpen] = useState(false);

  useEffect(() => {
    if (activeTab === 'duty') {
      setDutySlide(0);
    }
    if (activeTab === 'ledger' && pendingLedgerFilterRef.current) {
      setLedgerFilter(pendingLedgerFilterRef.current);
      pendingLedgerFilterRef.current = null;
    } else {
      setLedgerFilter('all');
    }
    setProfileEditOpen(false);
    setLedgerFormOpen(false);
    setExpandedMoneyKey(null);
    setEditingMoneyId(null);
    setConfirmDeleteId(null);
    setLedgerFeedback(null);
  }, [activeTab]);

  const scrollToDutySlide = (index: 0 | 1) => {
    setDutySlide(index);
    const el = pagerRef.current;
    if (!el) return;
    el.scrollTo({
      left: index * el.clientWidth,
      behavior: 'smooth',
    });
  };

  const handlePagerScroll = () => {
    const el = pagerRef.current;
    if (!el || el.clientWidth <= 0) return;
    const nextSlide: 0 | 1 = Math.round(el.scrollLeft / el.clientWidth) >= 1 ? 1 : 0;
    setDutySlide((prev) => (prev === nextSlide ? prev : nextSlide));
  };

  useEffect(() => {
    try {
      localStorage.setItem(STAFF_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs]);

  const [nameInput, setNameInput] = useState(account.name);
  const [phoneInput, setPhoneInput] = useState(account.ph || '');

  useEffect(() => {
    setNameInput(account.name);
    setPhoneInput(account.ph || '');
    setPrefs(loadStaffPrefs());
    setLedgerFilter('all');
    setLedgerFormOpen(false);
    setExpandedMoneyKey(null);
    setEditingMoneyId(null);
  }, [account.id, account.name, account.ph]);

  // Inline quick drawers & feedback
  const [showLeaveQuick, setShowLeaveQuick] = useState(false);
  const [showAdvanceQuick, setShowAdvanceQuick] = useState(false);
  const [todayAdvAmt, setTodayAdvAmt] = useState('');
  const [todayAdvFrom, setTodayAdvFrom] = useState('');
  const [todayAdvReason, setTodayAdvReason] = useState('');

  const [ledgerFormOpen, setLedgerFormOpen] = useState(false);
  const [ledgerFilter, setLedgerFilter] = useState<'all' | 'adv' | 'pay'>('all');
  const [quickMoneyType, setQuickMoneyType] = useState<'adv' | 'pay'>('adv');
  const [quickMoneyAmt, setQuickMoneyAmt] = useState('');
  const [quickMoneyDate, setQuickMoneyDate] = useState(todayKey);
  const [quickMoneyFrom, setQuickMoneyFrom] = useState('');
  const [quickMoneyNote, setQuickMoneyNote] = useState('');
  const [ledgerFeedback, setLedgerFeedback] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);
  const ledgerAmtInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [expandedMoneyKey, setExpandedMoneyKey] = useState<string | null>(null);
  const [editingMoneyId, setEditingMoneyId] = useState<number | null>(null);
  const [editMoneyFrom, setEditMoneyFrom] = useState('');
  const [editMoneyReason, setEditMoneyReason] = useState('');

  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [installShareOpen, setInstallShareOpen] = useState(false);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const [jumpPicker, setJumpPicker] = useState<{
    open: boolean;
    mode: 'month' | 'year';
  }>({ open: false, mode: 'month' });

  const liveStoriesCount = getLiveStories(account).length;
  const hasLiveStory = liveStoriesCount > 0;

  const openJumpPicker = (mode: 'month' | 'year') => {
    setJumpPicker({ open: true, mode });
  };

  useEffect(() => {
    const viewYm = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    setQuickMoneyDate((prev) => {
      if (prev && prev.slice(0, 7) === viewYm) return prev;
      return todayKey.slice(0, 7) === viewYm ? todayKey : monthEnd;
    });
  }, [year, monthIndex, todayKey, monthEnd]);

  useEffect(() => {
    if (resumeTick > 0) {
      setSelectedDateKey(null);
      setJumpPicker((p) => (p.open ? { ...p, open: false } : p));
      setQuickMoneyDate(todayKey);
      setLedgerFilter('all');
      setLedgerFormOpen(false);
      setExpandedMoneyKey(null);
      setEditingMoneyId(null);
      setConfirmDeleteId(null);
    }
  }, [resumeTick, todayKey]);

  // Reset Transactions filter to default (all: Advance + Payment) whenever user leaves/exits the app
  useEffect(() => {
    const handleAppExit = () => {
      if (document.visibilityState === 'hidden') {
        setLedgerFilter('all');
        setLedgerFormOpen(false);
        setExpandedMoneyKey(null);
        setEditingMoneyId(null);
        setConfirmDeleteId(null);
      }
    };
    const handlePageHide = () => {
      setLedgerFilter('all');
      setLedgerFormOpen(false);
      setExpandedMoneyKey(null);
      setEditingMoneyId(null);
      setConfirmDeleteId(null);
    };
    document.addEventListener('visibilitychange', handleAppExit);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleAppExit);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, []);
  const [copiedSlip, setCopiedSlip] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Pull-to-refresh state (fast & reliable across all 4 tabs: Duty, Salary, Ledger, Profile)
  type PullPhase = 'idle' | 'pulling' | 'ready' | 'refreshing';
  const [pullPhase, setPullPhase] = useState<PullPhase>('idle');
  const pullPhaseRef = useRef<PullPhase>('idle');
  const pullStartRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const pullTimerRef = useRef<number | null>(null);

  const setPullPhaseSync = (next: PullPhase) => {
    if (pullPhaseRef.current === next) return;
    pullPhaseRef.current = next;
    setPullPhase(next);
  };

  const getScrollTop = () =>
    Math.max(
      window.scrollY || 0,
      document.documentElement?.scrollTop || 0,
      document.body?.scrollTop || 0
    );

  useEffect(() => {
    return () => {
      if (pullTimerRef.current !== null) {
        window.clearTimeout(pullTimerRef.current);
      }
    };
  }, []);

  const triggerPullRefresh = () => {
    setPullPhaseSync('refreshing');
    onResetToCurrentMonth?.();
    setSelectedDateKey(null);
    setShowLeaveQuick(false);
    setConfirmDeleteId(null);
    setExpandedMoneyKey(null);
    setEditingMoneyId(null);
    setLedgerFilter('all');
    setLedgerFormOpen(false);
    setLedgerFeedback(null);
    setQuickMoneyDate(todayKey);
    if (getScrollTop() > 4) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    if (pullTimerRef.current !== null) {
      window.clearTimeout(pullTimerRef.current);
    }
    pullTimerRef.current = window.setTimeout(() => {
      setPullPhaseSync('idle');
      showToast('✓ Page refreshed');
      pullTimerRef.current = null;
    }, 140);
  };

  const handlePullTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      pullPhaseRef.current === 'refreshing' ||
      selectedDateKey ||
      shareOpen ||
      installShareOpen ||
      jumpPicker.open ||
      e.touches.length !== 1 ||
      getScrollTop() > 6
    ) {
      pullStartRef.current.active = false;
      return;
    }
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.closest('textarea, select') ||
        (target.tagName === 'INPUT' && document.activeElement === target))
    ) {
      pullStartRef.current.active = false;
      return;
    }
    pullStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      active: true,
    };
  };

  const handlePullTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!pullStartRef.current.active || pullPhaseRef.current === 'refreshing') {
      return;
    }
    if (getScrollTop() > 6) {
      pullStartRef.current.active = false;
      setPullPhaseSync('idle');
      return;
    }
    const dy = e.touches[0].clientY - pullStartRef.current.y;
    const dx = Math.abs(e.touches[0].clientX - pullStartRef.current.x);

    // Yield immediately to horizontal swipe gestures (Duty <-> Calendar)
    if (dx > 12 && dx > dy) {
      pullStartRef.current.active = false;
      setPullPhaseSync('idle');
      return;
    }

    if (dy <= 14) {
      setPullPhaseSync('idle');
    } else if (dy >= 44) {
      setPullPhaseSync('ready');
    } else {
      setPullPhaseSync('pulling');
    }
  };

  const handlePullTouchEnd = () => {
    if (!pullStartRef.current.active) return;
    pullStartRef.current.active = false;
    if (pullPhaseRef.current === 'ready') {
      triggerPullRefresh();
    } else {
      setPullPhaseSync('idle');
    }
  };

  const showToast = (message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === message ? null : curr));
    }, 3000);
  };

  const todayParts = todayKey.split('-');
  const todayDayNum = Number(todayParts[2] || 1);
  const todayMonthIdx = Math.max(0, Number(todayParts[1] || 1) - 1);
  const todayYearNum = Number(todayParts[0] || year);

  const isStaffCloud = cloudRole === 'staff';
  const todayRecord = isStaffCloud
    ? account.selfDays?.[todayKey] || account.days[todayKey]
    : account.days[todayKey];
  const isTodayPresent = todayRecord?.s === 'P';
  const hasPunchedOut = Boolean(todayRecord?.outTime);

  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const parseAmountInput = (raw: string): number => {
    const normalized = raw
      .replace(/[\u0966-\u096F]/g, (ch) => String(ch.charCodeAt(0) - 0x0966))
      .replace(/[₹,\s]/g, '')
      .trim();
    const num = Number(normalized);
    return Number.isFinite(num) ? num : NaN;
  };

  const showLedgerFeedback = (type: 'error' | 'success', text: string) => {
    setLedgerFeedback({ type, text });
    showToast(text);
    window.setTimeout(() => {
      setLedgerFeedback((curr) => (curr && curr.text === text ? null : curr));
    }, 3500);
  };

  const handleAddMoney = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnlyFinance || isStaffSystemLocked) {
      showLedgerFeedback('error', '🔒 Entries are currently locked');
      return;
    }
    const amountNum = parseAmountInput(quickMoneyAmt);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      showLedgerFeedback('error', 'Please enter a valid amount (₹)');
      ledgerAmtInputRef.current?.focus();
      return;
    }
    const rawDate = (quickMoneyDate || '').trim();
    const entryDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : todayKey;
    if (isStaffCloud && lockedDates?.has(entryDate)) {
      showLedgerFeedback('error', '🔒 This date is locked — contact your employer');
      return;
    }
    const res = onAddLedgerEntry({
      t: quickMoneyType,
      a: amountNum,
      d: entryDate,
      n: composeMoneyNote(quickMoneyFrom, quickMoneyNote),
    });
    if (res && !res.ok) {
      showLedgerFeedback('error', res.error || 'Could not save entry');
      return;
    }

    const viewYm = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const entryYm = entryDate.slice(0, 7);
    if (entryYm !== viewYm && onJumpToMonthYear) {
      const [ey, em] = entryYm.split('-').map(Number);
      if (Number.isFinite(ey) && Number.isFinite(em) && em >= 1 && em <= 12) {
        onJumpToMonthYear(ey, em - 1);
      }
    } else if (entryYm === viewYm && entryDate > upToDate) {
      onChangeUpToDate(entryDate);
    }

    setQuickMoneyAmt('');
    setQuickMoneyFrom('');
    setQuickMoneyNote('');
    setLedgerFormOpen(false);
    showLedgerFeedback(
      'success',
      `✓ ${quickMoneyType === 'adv' ? 'Advance' : 'Payment'} of ${formatRs(amountNum)} saved`
    );
  };

  const handleAddTodayAdvance = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnlyFinance || isStaffSystemLocked) {
      showToast('🔒 Entries are currently locked');
      return;
    }
    if (isStaffCloud && lockedDates?.has(todayKey)) {
      showToast('🔒 Today is locked — contact your employer');
      return;
    }
    const amountNum = parseAmountInput(todayAdvAmt);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      showToast('Please enter the advance amount (₹)');
      return;
    }
    const res = onAddLedgerEntry({
      t: 'adv',
      a: amountNum,
      d: todayKey,
      n: composeMoneyNote(todayAdvFrom, todayAdvReason),
    });
    if (res && !res.ok) {
      showToast(res.error || 'Could not save advance');
      return;
    }
    const viewYm = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const todayYm = todayKey.slice(0, 7);
    if (todayYm === viewYm && todayKey > upToDate) {
      onChangeUpToDate(todayKey);
    }
    setTodayAdvAmt('');
    setTodayAdvFrom('');
    setTodayAdvReason('');
    setShowAdvanceQuick(false);
    showToast(`✓ Today's advance of ${formatRs(amountNum)} saved`);
  };

  const statementText = useMemo(() => {
    const {
      counts,
      salary,
      perDayRate,
      payableDays,
      grossEarned,
      totalAdvance,
      totalLoanEmi,
      totalPayment,
      netBalance,
      loanTotalAdded,
      loanRemaining,
      monthMoney,
    } = calculation;
    const advBreakdownLines = monthMoney
      .filter((m) => m.t === 'adv' && m.d <= upToDate)
      .map((m) => {
        const reason = getMoneyEntryNote(account, m);
        return `  • ${formatDisplayDate(m.d)}: ${formatRs(m.a)}${reason ? ` (${reason})` : ''}`;
      });
    return [
      `📋 *Attendance & Salary Statement — ${MONTH_NAMES[monthIndex]} ${year}*`,
      `Name: ${account.name}`,
      prefs.workplace ? `Workplace: ${prefs.workplace}` : '',
      `Up to: ${formatDisplayDate(upToDate)}`,
      `────────────────────`,
      `✅ Present: ${counts.P} days`,
      counts.O > 0 ? `🎉 Holidays (Paid): ${counts.O} days` : '',
      `🟣 Half Day: ${counts.H} days`,
      `🟡 Leave: ${counts.L} days | 🔴 Absent: ${counts.A} days`,
      `────────────────────`,
      salary > 0 ? `Monthly Salary: ${formatRs(salary)} (${formatRs(perDayRate)}/day)` : '',
      salary > 0 ? `Gross Earnings (${payableDays} days): ${formatRs(grossEarned)}` : '',
      `Advance Taken: − ${formatRs(totalAdvance)}`,
      ...advBreakdownLines,
      totalLoanEmi > 0 ? `Loan EMI Deduction: − ${formatRs(totalLoanEmi)}` : '',
      totalPayment > 0 ? `Payment Received: − ${formatRs(totalPayment)}` : '',
      `💰 *Net Payable: ${formatRs(netBalance)}*`,
      loanTotalAdded > 0 ? `🏦 Loan / Big Advance Balance: ${formatRs(loanRemaining)}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }, [calculation, monthIndex, year, account, prefs.workplace, upToDate]);

  const handleCopySlip = async () => {
    try {
      await navigator.clipboard.writeText(statementText);
      setCopiedSlip(true);
      setTimeout(() => setCopiedSlip(false), 2000);
    } catch {
      // ignore
    }
  };

  // Calendar cells
  const firstDayOfWeek = new Date(year, monthIndex, 1).getDay();
  const calendarCells: Array<{ day: number; key: string; dow: number } | null> = [];
  for (let i = 0; i < firstDayOfWeek; i++) calendarCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push({
      day: d,
      key: makeDateKey(year, monthIndex, d),
      dow: new Date(year, monthIndex, d).getDay(),
    });
  }

  const initials = (account.name || 'S')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const whatsappNumber = (account.ph || '').replace(/\D/g, '');
  const formattedWaPhone =
    whatsappNumber.length === 10 ? `91${whatsappNumber}` : whatsappNumber;

  return (
    <div
      onTouchStart={handlePullTouchStart}
      onTouchMove={handlePullTouchMove}
      onTouchEnd={handlePullTouchEnd}
      onTouchCancel={handlePullTouchEnd}
      className="flex min-h-dvh flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100"
    >
      {/* Minimal Mobile-Only Top Header (Desktop mode off) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-12 max-w-lg items-center justify-between gap-3 px-4">
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Attendance
            </span>
            <span className="hidden text-xs font-medium text-slate-500 sm:inline dark:text-slate-400">
              Payroll &amp; Staff Ledger
            </span>
          </div>

          {/* Right: Profile Avatar (Photo + Status), Account Switcher, Quick Create & Theme */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="relative flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-1 py-0.5 dark:border-slate-700 dark:bg-slate-800">
              <Avatar
                account={account}
                index={accountIndex}
                size="sm"
                showAddBadge
                onClick={() => setAvatarMenuOpen((v) => !v)}
              />
              <button
                type="button"
                onClick={() => {
                  setAvatarMenuOpen(false);
                  if (!canCreateAccount && onOpenEditProfile) {
                    onOpenEditProfile();
                  } else {
                    onOpenAccountList();
                  }
                }}
                title={
                  canCreateAccount
                    ? 'Switch or add account / staff'
                    : 'Edit your profile'
                }
                className="inline-flex min-h-[30px] items-center gap-0.5 rounded-lg px-1 py-1 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-200/60 dark:text-slate-100 dark:hover:bg-slate-700/60"
              >
                <span className="max-w-[70px] truncate sm:max-w-[115px]">{account.name}</span>
                {canCreateAccount && (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                )}
              </button>

              {avatarMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setAvatarMenuOpen(false)}
                  />
                  <div
                    role="menu"
                    className="absolute top-11 right-0 z-50 w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                  >
                    {hasLiveStory && onOpenStoryViewer && (
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarMenuOpen(false);
                          onOpenStoryViewer();
                        }}
                        className="mb-1 flex min-h-[40px] w-full items-center gap-2.5 rounded-xl bg-pink-50 px-3 py-1.5 text-left text-xs font-semibold text-pink-700 transition-colors hover:bg-pink-100 dark:bg-pink-950/60 dark:text-pink-300"
                      >
                        <Eye className="h-4 w-4 shrink-0" />
                        <span className="flex-1">View Status / Reels</span>
                        <span className="font-mono-num text-[11px] font-bold">
                          {liveStoriesCount}
                        </span>
                      </button>
                    )}

                    {onOpenStoryComposer && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setAvatarMenuOpen(false);
                            onOpenStoryComposer('photo');
                          }}
                          className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
                        >
                          <ImagePlus className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>Add Photo Status</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAvatarMenuOpen(false);
                            onOpenStoryComposer('reel');
                          }}
                          className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
                        >
                          <Clapperboard className="h-4 w-4 shrink-0 text-pink-600 dark:text-pink-400" />
                          <span>Add Video / Reel</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAvatarMenuOpen(false);
                            onOpenStoryComposer('text');
                          }}
                          className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
                        >
                          <Type className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                          <span>Add Text Status</span>
                        </button>
                      </>
                    )}

                    {onOpenEditProfile && (
                      <div className="mt-1 border-t border-slate-100 pt-1 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            setAvatarMenuOpen(false);
                            onOpenEditProfile();
                          }}
                          className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/50"
                        >
                          <Camera className="h-4 w-4 shrink-0" />
                          <span>Change Profile Photo</span>
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {canCreateAccount && (
              <button
                type="button"
                onClick={onOpenCreateAccount}
                aria-label="Add Staff"
                title="Add new staff to workplace"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
              >
                <UserPlus className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-slate-600" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Pull-to-Refresh Indicator */}
      <div
        aria-live="polite"
        className={`flex items-center justify-center overflow-hidden transition-all duration-200 ${
          pullPhase === 'idle'
            ? 'h-0 opacity-0'
            : pullPhase === 'pulling'
              ? 'h-9 opacity-100'
              : 'h-11 opacity-100'
        }`}
      >
        <div
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold shadow-2xs transition-colors ${
            pullPhase === 'ready' || pullPhase === 'refreshing'
              ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300'
              : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 transition-transform duration-200 ${
              pullPhase === 'refreshing'
                ? 'animate-spin'
                : pullPhase === 'ready'
                  ? 'rotate-180'
                  : ''
            }`}
          />
          <span>
            {pullPhase === 'refreshing'
              ? 'Refreshing...'
              : pullPhase === 'ready'
                ? 'Release to refresh'
                : 'Pull down to refresh'}
          </span>
        </div>
      </div>

      {/* Main Mobile-Only Staff Workspace (Desktop mode off) */}
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col px-4 pt-2 pb-[76px]">
        {/* Per-Day Data Lock & Red Mismatch Alert Banner (Always visible on Home & when locked) */}
        {dataLockBanner}

        {/* TAB 1: MY DUTY & ATTENDANCE */}
        {activeTab === 'duty' && (() => {
          const todayDisabledForStaff =
            isStaffCloud && (isStaffSystemLocked || isTodayLockedForStaff);
          const dutyHeroCard = (
            <section className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                <div>
                  <h1 className="font-display text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-white">
                    Today&apos;s Duty
                  </h1>
                  <p className="mt-0.5 font-mono-num text-xs text-slate-500 dark:text-slate-400">
                    {todayDayNum} {MONTH_NAMES[todayMonthIdx]} {todayYearNum}
                    {prefs.workplace ? ` · ${prefs.workplace}` : ''}
                  </p>
                </div>
                <div className="font-mono-num text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {todayRecord?.inTime
                    ? `In: ${todayRecord.inTime}`
                    : todayRecord?.s
                      ? `Today: ${STATUS_META[todayRecord.s].label}`
                      : 'Not marked yet'}
                  {todayRecord?.outTime ? ` · Out: ${todayRecord.outTime}` : ''}
                </div>
              </div>

              {todayDisabledForStaff && (
                <div className="mt-2.5 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300">
                  {isStaffSystemLocked
                    ? '🔒 System locked — resolve the ❌ data mismatch above before marking further attendance or advances.'
                    : '🔒 Today is locked — only your employer can edit this record.'}
                </div>
              )}

              {/* 2x2 Tactile Action Grid */}
              <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:gap-2.5">
                <button
                  type="button"
                  disabled={
                    todayDisabledForStaff ||
                    Boolean(readOnlyAttendance && !isStaffCloud)
                  }
                  onClick={() => {
                    onMarkTodayPresent();
                    setShowLeaveQuick(false);
                    showToast('Marked Present for today');
                  }}
                  className={`flex min-h-[46px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-[13.5px] font-semibold text-white transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[50px] sm:text-sm ${
                    isTodayPresent
                      ? 'bg-emerald-700 hover:bg-emerald-800'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{isTodayPresent ? 'Marked Present' : 'Mark Present'}</span>
                </button>

                <button
                  type="button"
                  disabled={
                    todayDisabledForStaff ||
                    Boolean(readOnlyAttendance && !isStaffCloud)
                  }
                  onClick={() => {
                    onPunchOutToday();
                    showToast('Punch Out time saved');
                  }}
                  className={`flex min-h-[46px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-[13.5px] font-semibold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[50px] sm:text-sm ${
                    hasPunchedOut
                      ? 'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <LogOut className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                  <span>{hasPunchedOut ? `Out: ${todayRecord?.outTime}` : 'Punch Out'}</span>
                </button>

                <button
                  type="button"
                  disabled={
                    todayDisabledForStaff ||
                    Boolean(readOnlyAttendance && !isStaffCloud)
                  }
                  onClick={() => {
                    setShowLeaveQuick((v) => !v);
                    setShowAdvanceQuick(false);
                  }}
                  className="flex min-h-[46px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-violet-200 bg-violet-50/70 px-3 py-2 text-[13.5px] font-semibold text-violet-800 transition-colors hover:bg-violet-100/80 disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[50px] sm:text-sm dark:border-violet-900/70 dark:bg-violet-950/35 dark:text-violet-300 dark:hover:bg-violet-950/60"
                >
                  <Clock className="h-4 w-4 shrink-0" />
                  <span>Half Day / Leave</span>
                </button>

                <button
                  type="button"
                  disabled={
                    Boolean(readOnlyFinance) ||
                    isStaffSystemLocked ||
                    Boolean(isStaffCloud && lockedDates?.has(todayKey))
                  }
                  onClick={() => {
                    setShowAdvanceQuick((v) => !v);
                    setShowLeaveQuick(false);
                  }}
                  className={`flex min-h-[46px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-[13.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-[50px] sm:text-sm ${
                    showAdvanceQuick
                      ? 'border-rose-300 bg-rose-100 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                      : 'border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100/80 dark:border-rose-900/70 dark:bg-rose-950/35 dark:text-rose-300 dark:hover:bg-rose-950/60'
                  }`}
                >
                  <IndianRupee className="h-4 w-4 shrink-0" />
                  <span>Advance (₹)</span>
                </button>
              </div>

              {/* Inline Half Day / Leave Selector */}
              {showLeaveQuick && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      onQuickTodayStatus('H');
                      setShowLeaveQuick(false);
                      showToast('Half Day saved for today');
                    }}
                    className="min-h-[40px] flex-1 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-200"
                  >
                    Half Day
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onQuickTodayStatus('L');
                      setShowLeaveQuick(false);
                      showToast('Leave saved for today');
                    }}
                    className="min-h-[40px] flex-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
                  >
                    Leave
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onQuickTodayStatus('A');
                      setShowLeaveQuick(false);
                      showToast('Absent saved for today');
                    }}
                    className="min-h-[40px] flex-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200"
                  >
                    Absent
                  </button>
                </div>
              )}

              {/* Inline Quick Today Advance Drawer */}
              {showAdvanceQuick && (
                <form
                  noValidate
                  onSubmit={handleAddTodayAdvance}
                  className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {[200, 500, 1000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setTodayAdvAmt(String(amt))}
                          className="rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1 font-mono-num text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-300"
                        >
                          +₹{amt}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAdvanceQuick(false)}
                      aria-label="Close"
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={todayAdvFrom}
                      onChange={(e) => setTodayAdvFrom(e.target.value)}
                      placeholder="Received from (e.g. Manager)"
                      className="min-h-[40px] w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                    <input
                      type="text"
                      value={todayAdvReason}
                      onChange={(e) => setTodayAdvReason(e.target.value)}
                      placeholder="Reason (e.g. Rent, Travel)"
                      className="min-h-[40px] w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={todayAdvAmt}
                      onChange={(e) => setTodayAdvAmt(e.target.value)}
                      placeholder="Advance Amount ₹"
                      className="min-h-[42px] flex-1 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono-num text-sm font-bold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                    <button
                      type="submit"
                      className="touch-manipulation min-h-[42px] shrink-0 rounded-xl bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700 active:scale-[0.98]"
                    >
                      Save
                    </button>
                  </div>
                </form>
              )}
            </section>
          );

          const earningsCard = (
            <section className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span>Monthly Earnings ·</span>
                    <button
                      type="button"
                      onClick={() => openJumpPicker('month')}
                      className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 dark:bg-slate-800 dark:text-indigo-300"
                    >
                      {MONTH_NAMES[monthIndex].slice(0, 3)} ▾
                    </button>
                    <button
                      type="button"
                      onClick={() => openJumpPicker('year')}
                      className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono-num text-[11px] font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {year} ▾
                    </button>
                  </div>
                  <div
                    className={`mt-0.5 font-mono-num text-[30px] leading-tight font-bold tracking-tight sm:text-3xl ${
                      calculation.netBalance < 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-indigo-600 dark:text-indigo-400'
                    }`}
                  >
                    {formatRs(calculation.netBalance)}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {calculation.salary > 0
                      ? `Net payable (up to ${formatDisplayDate(upToDate)}) · ${formatRs(calculation.perDayRate)}/day`
                      : 'Set monthly salary to view complete breakdown'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('salary')}
                  className="min-h-[32px] shrink-0 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Full Breakdown →
                </button>
              </div>

              <div className="mt-3 grid grid-cols-3 divide-x divide-slate-200 border-t border-slate-100 pt-2.5 text-center sm:mt-4 sm:pt-3 dark:divide-slate-800 dark:border-slate-800">
                <div>
                  <div className="font-mono-num text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    {calculation.counts.P}
                    {calculation.counts.O > 0 ? `+${calculation.counts.O}` : ''}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {calculation.counts.O > 0 ? 'Present + Off' : 'Present'}
                  </div>
                </div>
                <div>
                  <div className="font-mono-num text-lg font-bold text-amber-600 dark:text-amber-400">
                    {calculation.counts.H + calculation.counts.L + calculation.counts.A}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Absent / Leave
                  </div>
                </div>
                <div>
                  <div className="font-mono-num text-lg font-bold text-rose-600 dark:text-rose-400">
                    {formatRs(calculation.totalAdvance)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Advance
                  </div>
                </div>
              </div>

              <div className="mt-3 sm:mt-4">
                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  className="flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[13px] font-semibold text-emerald-800 hover:bg-emerald-100 sm:min-h-[46px] dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                  <Share2 className="h-4 w-4 shrink-0" />
                  <span>Share Salary Statement</span>
                </button>
              </div>
            </section>
          );

          const calendarCard = (
            <section className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={onPrevMonth}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 sm:h-10 sm:w-10 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                </button>

                <div className="text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button
                      type="button"
                      onClick={() => openJumpPicker('month')}
                      className="inline-flex items-center gap-0.5 rounded-lg bg-indigo-50/80 px-2 py-0.5 text-sm font-bold text-indigo-700 transition-colors hover:bg-indigo-100 sm:text-base dark:bg-indigo-950/60 dark:text-indigo-300"
                    >
                      <span>{MONTH_NAMES[monthIndex]}</span>
                      <span className="text-[10px] opacity-75">▾</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openJumpPicker('year')}
                      className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 px-2 py-0.5 font-mono-num text-sm font-bold text-slate-800 transition-colors hover:bg-slate-200 sm:text-base dark:bg-slate-800 dark:text-slate-100"
                    >
                      <span>{year}</span>
                      <span className="text-[10px] opacity-75">▾</span>
                    </button>
                    {onResetToCurrentMonth &&
                      (year !== todayYearNum || monthIndex !== todayMonthIdx) && (
                        <button
                          type="button"
                          onClick={onResetToCurrentMonth}
                          className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/70 dark:text-emerald-300"
                        >
                          Today
                        </button>
                      )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
                    Tap any date to mark attendance or record advance
                  </p>
                </div>

                <button
                  type="button"
                  aria-label="Next month"
                  onClick={onNextMonth}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 sm:h-10 sm:w-10 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
                </button>
              </div>

              <div className="mt-2 grid grid-cols-7 gap-1 sm:mt-4 sm:gap-2">
                {WEEKDAYS.map((w, i) => (
                  <div
                    key={w}
                    className={`py-0.5 text-center text-[11px] font-semibold sm:py-1 sm:text-xs ${
                      i === 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {w}
                  </div>
                ))}
              </div>

              <div className="mt-1 grid grid-cols-7 gap-1 sm:gap-2">
                {calendarCells.map((cell, idx) => {
                  if (!cell) return <div key={`e-${idx}`} className="h-[42px] sm:h-auto sm:aspect-square" />;
                  const hasOfficial = Boolean(account.days[cell.key]?.s);
                  const selfStatus = account.selfDays?.[cell.key]?.s || '';
                  const status: AttendanceStatus = hasOfficial
                    ? account.days[cell.key].s
                    : selfStatus || getEffectiveStatus(account, cell.key, cell.dow);
                  const isToday = cell.key === todayKey;
                  const hasMoney = hasMoneyOnDate(account, cell.key);
                  const holiday = getHolidayName(cell.key);
                  const isMismatched = Boolean(mismatchedDates?.has(cell.key));

                  const styleClass = isMismatched
                    ? 'bg-red-50 border-2 border-red-600 text-red-900 hover:bg-red-100 dark:bg-red-950/60 dark:border-red-500 dark:text-red-100'
                    : status
                      ? TILE_STYLES[status]
                      : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100 dark:bg-slate-800/70 dark:border-slate-700 dark:text-slate-100';

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      title={
                        isMismatched
                          ? '❌ Data mismatch — tap to send review request'
                          : holiday || undefined
                      }
                      onClick={() => setSelectedDateKey(cell.key)}
                      className={`relative flex h-[42px] flex-col items-center justify-center rounded-lg border p-0.5 transition-all active:scale-95 sm:h-auto sm:aspect-square sm:min-h-[48px] sm:rounded-xl sm:p-1 ${styleClass} ${
                        isToday
                          ? 'ring-2 ring-indigo-600 ring-offset-1 ring-offset-white sm:ring-offset-2 dark:ring-indigo-400 dark:ring-offset-slate-900'
                          : ''
                      }`}
                    >
                      {isMismatched && (
                        <span
                          aria-label="Data mismatch"
                          className="absolute -top-1.5 -right-1.5 z-10 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[9px] font-black text-white shadow-sm ring-1 ring-white sm:h-5 sm:w-5 sm:text-[10px] dark:ring-slate-900"
                        >
                          ❌
                        </span>
                      )}
                      {!isMismatched && hasMoney && (
                        <span
                          className={`absolute top-0.5 right-0.5 font-mono-num text-[9px] font-bold sm:right-1 sm:text-[10px] ${
                            status && status !== 'O'
                              ? 'text-white/95'
                              : 'text-indigo-600 dark:text-indigo-400'
                          }`}
                        >
                          ₹
                        </span>
                      )}
                      <span className="font-mono-num text-xs font-semibold leading-none sm:text-sm">
                        {cell.day}
                      </span>
                      <span className="mt-0.5 text-[9.5px] font-bold leading-none sm:mt-1 sm:text-[10.5px]">
                        {isMismatched ? '❌' : status === 'O' ? 'OFF' : status || '·'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Clean Legend */}
              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 sm:mt-4 sm:gap-x-4 sm:text-xs dark:text-slate-400">
                <span>P = Present</span>
                <span>·</span>
                <span>H = Half</span>
                <span>·</span>
                <span>L = Leave</span>
                <span>·</span>
                <span>A = Absent</span>
                <span>·</span>
                <span>OFF = Holiday (Paid)</span>
                <span>·</span>
                <span>₹ = Advance</span>
              </div>
            </section>
          );

          const shopConnectCard = (
            <section className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-slate-900 sm:text-sm dark:text-white">
                    Connect Workplace / Shop (Optional)
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
                    Join with a Shop Code, or track attendance &amp; payroll independently.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onOpenShopConnect}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 sm:min-h-[40px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Store className="h-3.5 w-3.5" />
                    <span>Shop Code</span>
                  </button>
                </div>
              </div>
            </section>
          );

          return (
            <div>
              {/* 2-Segment Slide Switcher (Mobile-only layout, Desktop mode off) */}
              <div
                role="tablist"
                aria-label="Switch attendance view"
                className="mb-2 grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={dutySlide === 0}
                  onClick={() => scrollToDutySlide(0)}
                  className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                    dutySlide === 0
                      ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-800 dark:text-indigo-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Today&apos;s Duty</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={dutySlide === 1}
                  onClick={() => scrollToDutySlide(1)}
                  className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
                    dutySlide === 1
                      ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-800 dark:text-indigo-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                  <span>Calendar</span>
                </button>
              </div>

              {/* Native Left/Right Swipeable Horizontal Snap Track */}
              <div
                ref={pagerRef}
                onScroll={handlePagerScroll}
                className="-mx-4 flex items-start snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {/* Slide 0 (Default): Today's Duty + Earnings */}
                <div className="w-full shrink-0 snap-start snap-always px-4">
                  <div className="space-y-2.5">
                    {dutyHeroCard}
                    {earningsCard}
                  </div>
                </div>

                {/* Slide 1 (Left Swipe): Calendar + Optional Shop Connect */}
                <div className="w-full shrink-0 snap-start snap-always px-4">
                  <div className="space-y-2.5">
                    {calendarCard}
                    {shopConnectCard}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* TAB 2: MY SALARY BREAKDOWN (Full Detailed HisabCard) */}
        {activeTab === 'salary' && (
          <div className="mx-auto w-full max-w-2xl space-y-3 sm:space-y-5">
            <HisabCard
              account={account}
              year={year}
              monthIndex={monthIndex}
              upToDate={upToDate}
              monthStart={monthStart}
              monthEnd={monthEnd}
              calculation={calculation}
              defaultSalaryRule={defaultSalaryRule}
              readOnlyFinance={readOnlyFinance || isStaffSystemLocked}
              readOnlyHint={
                isStaffSystemLocked
                  ? '🔒 Salary is locked due to a data mismatch — resolve with your employer'
                  : undefined
              }
              salaryMismatch={
                accountMismatches.find(
                  (m) =>
                    m.kind === 'salary' &&
                    m.ymKey === `${year}-${String(monthIndex + 1).padStart(2, '0')}`
                ) ||
                accountMismatches.find((m) => m.kind === 'salary') ||
                null
              }
              onSendMismatchReview={isStaffCloud ? onSendMismatchReview : undefined}
              isCurrentMonth={year === todayYearNum && monthIndex === todayMonthIdx}
              onOpenMonthPicker={() => openJumpPicker('month')}
              onOpenYearPicker={() => openJumpPicker('year')}
              onResetToCurrentMonth={onResetToCurrentMonth}
              onChangeUpToDate={onChangeUpToDate}
              onChangeSalary={onChangeSalary}
              onChangeSalaryRule={(rule, options) => {
                onChangeSalaryRule(rule, options);
                showToast(
                  options?.setAsDefault
                    ? 'Default salary rule saved'
                    : 'Salary calculation rule saved'
                );
              }}
              onShareLedger={() => setShareOpen(true)}
              onOpenLoanAccount={onOpenLoanAccount}
              onOpenTransactions={(filter) => {
                pendingLedgerFilterRef.current = filter;
                setActiveTab('ledger');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onJumpToMonthYear={onJumpToMonthYear}
            />
          </div>
        )}

        {/* TAB 3: CLEAN PASSBOOK-FIRST LEDGER (NO DUPLICATE TOGGLES, COLLAPSED ENTRY FORM) */}
        {activeTab === 'ledger' && (() => {
          const filteredMonthMoney =
            ledgerFilter === 'all'
              ? calculation.monthMoney
              : calculation.monthMoney.filter((m) => m.t === ledgerFilter);
          return (
          <div className="mx-auto w-full max-w-2xl space-y-3">
            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
              {/* Clean Single-Row Header + Month Switcher */}
              <div className="flex items-center justify-between gap-2">
                <h1 className="font-display truncate text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                  Transactions
                </h1>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={onPrevMonth}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openJumpPicker('month')}
                    className="whitespace-nowrap rounded-md bg-indigo-50/80 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                  >
                    {MONTH_NAMES[monthIndex].slice(0, 3)}
                  </button>
                  <button
                    type="button"
                    onClick={() => openJumpPicker('year')}
                    className="whitespace-nowrap rounded-md bg-slate-100 px-2 py-1 font-mono-num text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {year}
                  </button>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={onNextMonth}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Interactive Summary Cards: Default shows ALL; tap Advance or Payment to view only its details */}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={ledgerFilter === 'adv'}
                  onClick={() => {
                    setLedgerFilter((prev) => (prev === 'adv' ? 'all' : 'adv'));
                    setExpandedMoneyKey(null);
                    setEditingMoneyId(null);
                  }}
                  className={`touch-manipulation rounded-xl border px-3 py-2 text-left transition-all active:scale-[0.98] ${
                    ledgerFilter === 'adv'
                      ? 'border-rose-400 bg-rose-50/90 ring-2 ring-rose-200/70 dark:border-rose-700 dark:bg-rose-950/45 dark:ring-rose-900/50'
                      : ledgerFilter === 'pay'
                        ? 'border-slate-200/70 bg-slate-50/50 opacity-60 hover:opacity-100 dark:border-slate-800 dark:bg-slate-800/30'
                        : 'border-slate-200/90 bg-slate-50/80 hover:border-rose-200 hover:bg-rose-50/40 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-rose-900/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <span>Advance Taken</span>
                    {ledgerFilter === 'adv' && (
                      <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                        ✓ Active
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 font-mono-num text-base font-bold text-rose-600 dark:text-rose-400">
                    {formatRs(calculation.totalAdvance)}
                  </div>
                </button>
                <button
                  type="button"
                  aria-pressed={ledgerFilter === 'pay'}
                  onClick={() => {
                    setLedgerFilter((prev) => (prev === 'pay' ? 'all' : 'pay'));
                    setExpandedMoneyKey(null);
                    setEditingMoneyId(null);
                  }}
                  className={`touch-manipulation rounded-xl border px-3 py-2 text-left transition-all active:scale-[0.98] ${
                    ledgerFilter === 'pay'
                      ? 'border-emerald-400 bg-emerald-50/90 ring-2 ring-emerald-200/70 dark:border-emerald-700 dark:bg-emerald-950/45 dark:ring-emerald-900/50'
                      : ledgerFilter === 'adv'
                        ? 'border-slate-200/70 bg-slate-50/50 opacity-60 hover:opacity-100 dark:border-slate-800 dark:bg-slate-800/30'
                        : 'border-slate-200/90 bg-slate-50/80 hover:border-emerald-200 hover:bg-emerald-50/40 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-emerald-900/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <span>Payment Received</span>
                    {ledgerFilter === 'pay' && (
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        ✓ Active
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 font-mono-num text-base font-bold text-emerald-600 dark:text-emerald-400">
                    {formatRs(calculation.totalPayment)}
                  </div>
                </button>
              </div>

              {/* Advance / Payment Mismatch Red Alert */}
              {(() => {
                const moneyMismatches = accountMismatches.filter(
                  (m) => m.kind === 'advance' || m.kind === 'payment'
                );
                if (moneyMismatches.length === 0) return null;
                return (
                  <div className="mt-3 space-y-1.5 rounded-xl border-2 border-red-400 bg-red-50 p-2.5 text-xs dark:border-red-700 dark:bg-red-950/50">
                    <div className="font-extrabold text-red-700 dark:text-red-300">
                      ❌ Advance / Payment Mismatch ({moneyMismatches.length})
                    </div>
                    {moneyMismatches.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/90 px-2.5 py-1.5 text-[11px] dark:bg-slate-900/90"
                      >
                        <div>
                          <div className="font-bold text-red-700 dark:text-red-300">
                            {m.title}
                          </div>
                          <div className="text-slate-600 dark:text-slate-300">
                            Staff: <strong>{m.staffDisplay}</strong> · Employer:{' '}
                            <strong className="text-red-700 dark:text-red-300">
                              {m.ownerDisplay}
                            </strong>
                          </div>
                        </div>
                        {isStaffCloud && onSendMismatchReview && (
                          <button
                            type="button"
                            disabled={Boolean(ledgerReviewSentIds[m.id])}
                            onClick={async () => {
                              await onSendMismatchReview(
                                m,
                                'Please review and update the Advance/Payment entry'
                              );
                              setLedgerReviewSentIds((prev) => ({
                                ...prev,
                                [m.id]: true,
                              }));
                            }}
                            className="inline-flex min-h-[28px] items-center gap-1 rounded-lg bg-red-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-red-700 disabled:bg-amber-600"
                          >
                            <Send className="h-3 w-3" />
                            <span>
                              {ledgerReviewSentIds[m.id]
                                ? 'Review Sent'
                                : 'Send Review'}
                            </span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })()}

              {/* 1-Tap Action Buttons (Form stays neatly collapsed until user taps!) */}
              {!readOnlyFinance && !isStaffSystemLocked && (
                <div className="mt-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (ledgerFormOpen && quickMoneyType === 'adv') {
                          setLedgerFormOpen(false);
                        } else {
                          setQuickMoneyType('adv');
                          setLedgerFeedback(null);
                          setLedgerFormOpen(true);
                        }
                      }}
                      className={`touch-manipulation flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                        ledgerFormOpen && quickMoneyType === 'adv'
                          ? 'border-rose-300 bg-rose-100 text-rose-800 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-200'
                          : 'border-rose-200/90 bg-rose-50/70 text-rose-700 hover:bg-rose-100/80 dark:border-rose-900/70 dark:bg-rose-950/30 dark:text-rose-300'
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" />
                      <span>Add Advance</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (ledgerFormOpen && quickMoneyType === 'pay') {
                          setLedgerFormOpen(false);
                        } else {
                          setQuickMoneyType('pay');
                          setLedgerFeedback(null);
                          setLedgerFormOpen(true);
                        }
                      }}
                      className={`touch-manipulation flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                        ledgerFormOpen && quickMoneyType === 'pay'
                          ? 'border-emerald-400 bg-emerald-600 text-white dark:border-emerald-600 dark:bg-emerald-600'
                          : 'border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100/80 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-300'
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" />
                      <span>Add Payment</span>
                    </button>
                  </div>

                  {/* Sleek On-Demand Entry Form (Only visible when opened) */}
                  {ledgerFormOpen && (
                    <form
                      noValidate
                      onSubmit={handleAddMoney}
                      className="mt-2.5 space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-700/80 dark:bg-slate-800/50"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-bold ${
                            quickMoneyType === 'adv'
                              ? 'text-rose-700 dark:text-rose-300'
                              : 'text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {quickMoneyType === 'adv'
                            ? 'Record Advance Taken'
                            : 'Record Payment Received'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setLedgerFormOpen(false)}
                          aria-label="Close"
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          ref={ledgerAmtInputRef}
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          value={quickMoneyAmt}
                          onChange={(e) => {
                            setQuickMoneyAmt(e.target.value);
                            if (ledgerFeedback?.type === 'error') {
                              setLedgerFeedback(null);
                            }
                          }}
                          placeholder="Amount ₹"
                          className="min-h-[42px] w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 font-mono-num text-sm font-bold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                        <input
                          type="date"
                          value={quickMoneyDate}
                          onChange={(e) => setQuickMoneyDate(e.target.value)}
                          className="min-h-[42px] w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 font-mono-num text-xs text-slate-900 focus:border-indigo-500 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={quickMoneyFrom}
                          onChange={(e) => setQuickMoneyFrom(e.target.value)}
                          placeholder="Received from (optional)"
                          className="min-h-[40px] w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                        <input
                          type="text"
                          value={quickMoneyNote}
                          onChange={(e) => setQuickMoneyNote(e.target.value)}
                          placeholder={
                            quickMoneyType === 'adv'
                              ? 'Reason (optional)'
                              : 'Mode / Note (UPI, Cash)'
                          }
                          className="min-h-[40px] w-full min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                      </div>

                      {ledgerFeedback && (
                        <div
                          role="status"
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                            ledgerFeedback.type === 'error'
                              ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-300'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300'
                          }`}
                        >
                          {ledgerFeedback.text}
                        </div>
                      )}

                      <button
                        type="submit"
                        className={`touch-manipulation min-h-[42px] w-full rounded-xl py-2 text-xs font-bold text-white transition-all active:scale-[0.99] ${
                          quickMoneyType === 'adv'
                            ? 'bg-rose-600 hover:bg-rose-700'
                            : 'bg-emerald-600 hover:bg-emerald-700'
                        }`}
                      >
                        {quickMoneyType === 'adv'
                          ? 'Save Advance'
                          : 'Save Payment'}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* Clean Directional Passbook List (Immediately Visible Up Front) */}
              <div className="mt-3.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    <span>
                      {ledgerFilter === 'adv'
                        ? 'Advance History'
                        : ledgerFilter === 'pay'
                          ? 'Payment History'
                          : 'All Transactions'}
                    </span>
                    {ledgerFilter !== 'all' && (
                      <button
                        type="button"
                        onClick={() => {
                          setLedgerFilter('all');
                          setExpandedMoneyKey(null);
                          setEditingMoneyId(null);
                        }}
                        className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-400"
                      >
                        Show All
                      </button>
                    )}
                  </div>
                  <span className="font-mono-num">
                    {filteredMonthMoney.length}{' '}
                    {filteredMonthMoney.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>

                <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredMonthMoney.length === 0 ? (
                    <p className="py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                      {ledgerFilter === 'adv'
                        ? 'No advance entries recorded this month'
                        : ledgerFilter === 'pay'
                          ? 'No payment entries recorded this month'
                          : 'No transactions recorded this month'}
                    </p>
                  ) : (
                    filteredMonthMoney.map((entry, idx) => {
                      const entryKey = `${entry.id ?? idx}_${entry.d}_${entry.t}_${entry.a}`;
                      const isConfirm = confirmDeleteId === entry.id;
                      const isExpanded = expandedMoneyKey === entryKey;
                      const isAdv = entry.t === 'adv';
                      const reason = getMoneyEntryNote(account, entry);
                      const parsedPreview = parseMoneyNote(reason);
                      const inlineSummary = parsedPreview.isStructured
                        ? [parsedPreview.takenFrom, parsedPreview.reason]
                            .filter(Boolean)
                            .join(' · ')
                        : reason;
                      return (
                        <div key={entryKey} className="py-2.5 last:pb-0">
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedMoneyKey((prev) =>
                                  prev === entryKey ? null : entryKey
                                )
                              }
                              aria-expanded={isExpanded}
                              className="touch-manipulation flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl px-1 py-0.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60 dark:active:bg-slate-800"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <div
                                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                    isAdv
                                      ? 'bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400'
                                      : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                                  }`}
                                >
                                  {isAdv ? (
                                    <ArrowUpRight className="h-4 w-4" />
                                  ) : (
                                    <ArrowDownRight className="h-4 w-4" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                                    {isAdv ? 'Advance Taken' : 'Payment Received'}
                                  </div>
                                  <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                                    {formatDisplayDate(entry.d)}
                                    {inlineSummary ? ` · ${inlineSummary}` : ''}
                                  </div>
                                </div>
                              </div>
                              <span
                                className={`font-mono-num shrink-0 text-sm font-bold ${
                                  isAdv
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                              >
                                {isAdv ? '−' : '+'} {formatRs(entry.a)}
                              </span>
                            </button>

                            {!readOnlyFinance && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isConfirm) {
                                    onDeleteLedgerEntry(entry.id);
                                    setConfirmDeleteId(null);
                                    if (expandedMoneyKey === entryKey) {
                                      setExpandedMoneyKey(null);
                                    }
                                    showToast('Entry deleted');
                                  } else {
                                    setConfirmDeleteId(entry.id);
                                  }
                                }}
                                aria-label="Delete entry"
                                className={`touch-manipulation flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg px-2 text-xs font-semibold transition-colors ${
                                  isConfirm
                                    ? 'bg-red-600 text-white'
                                    : 'text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800'
                                }`}
                              >
                                {isConfirm ? (
                                  'Delete?'
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                              </button>
                            )}
                          </div>

                          {isExpanded && (
                            <div
                              className={`mt-2 rounded-xl border px-3 py-2.5 text-xs ${
                                isAdv
                                  ? 'border-rose-100 bg-rose-50/60 dark:border-rose-900/50 dark:bg-rose-950/25'
                                  : 'border-emerald-100 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/25'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`font-semibold ${
                                    isAdv
                                      ? 'text-rose-700 dark:text-rose-300'
                                      : 'text-emerald-700 dark:text-emerald-300'
                                  }`}
                                >
                                  {isAdv ? 'Advance Details' : 'Payment Details'}
                                </span>
                                <div className="flex items-center gap-3">
                                  {!readOnlyFinance &&
                                    !isStaffSystemLocked &&
                                    onUpdateLedgerEntry &&
                                    editingMoneyId !== entry.id && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const parsed = parseMoneyNote(reason);
                                          setEditMoneyFrom(parsed.takenFrom);
                                          setEditMoneyReason(parsed.reason);
                                          setEditingMoneyId(entry.id);
                                        }}
                                        className="touch-manipulation text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                                      >
                                        Edit
                                      </button>
                                    )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setExpandedMoneyKey(null);
                                      if (editingMoneyId === entry.id) {
                                        setEditingMoneyId(null);
                                      }
                                    }}
                                    className="touch-manipulation text-[11px] font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                                  >
                                    Hide
                                  </button>
                                </div>
                              </div>

                              {editingMoneyId === entry.id && onUpdateLedgerEntry ? (
                                <div className="mt-2 space-y-2">
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <input
                                      type="text"
                                      value={editMoneyFrom}
                                      onChange={(e) => setEditMoneyFrom(e.target.value)}
                                      placeholder="Received from"
                                      className="min-h-[36px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                                    />
                                    <input
                                      type="text"
                                      value={editMoneyReason}
                                      onChange={(e) => setEditMoneyReason(e.target.value)}
                                      placeholder={isAdv ? 'Reason' : 'Mode / Note'}
                                      className="min-h-[36px] w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                                    />
                                  </div>
                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setEditingMoneyId(null)}
                                      className="min-h-[32px] rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onUpdateLedgerEntry(
                                          entry.id,
                                          composeMoneyNote(editMoneyFrom, editMoneyReason)
                                        );
                                        setEditingMoneyId(null);
                                        showToast('Details updated');
                                      }}
                                      className="min-h-[32px] rounded-lg bg-indigo-600 px-3 text-[11px] font-bold text-white hover:bg-indigo-700"
                                    >
                                      Save
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="mt-1.5 space-y-1 text-slate-700 dark:text-slate-200">
                                  {(() => {
                                    const parsed = parseMoneyNote(reason);
                                    if (parsed.isStructured) {
                                      return (
                                        <>
                                          {parsed.takenFrom && (
                                            <div className="flex items-baseline justify-between gap-2">
                                              <span className="text-slate-500 dark:text-slate-400">
                                                From:
                                              </span>
                                              <span className="max-w-[65%] break-words text-right font-semibold text-slate-900 dark:text-white">
                                                {parsed.takenFrom}
                                              </span>
                                            </div>
                                          )}
                                          {parsed.reason && (
                                            <div className="flex items-baseline justify-between gap-2">
                                              <span className="text-slate-500 dark:text-slate-400">
                                                {isAdv ? 'Reason:' : 'Mode / Note:'}
                                              </span>
                                              <span className="max-w-[65%] break-words text-right font-semibold text-slate-900 dark:text-white">
                                                {parsed.reason}
                                              </span>
                                            </div>
                                          )}
                                        </>
                                      );
                                    }
                                    return (
                                      <div className="flex items-baseline justify-between gap-2">
                                        <span className="text-slate-500 dark:text-slate-400">
                                          Note:
                                        </span>
                                        <span className="max-w-[65%] break-words text-right font-semibold text-slate-900 dark:text-white">
                                          {reason || 'No note added'}
                                        </span>
                                      </div>
                                    );
                                  })()}
                                  <div className="flex items-baseline justify-between gap-2">
                                    <span className="text-slate-500 dark:text-slate-400">
                                      Date:
                                    </span>
                                    <span className="font-mono-num font-medium">
                                      {formatDisplayDate(entry.d)}
                                    </span>
                                  </div>
                                  <div className="flex items-baseline justify-between gap-2">
                                    <span className="text-slate-500 dark:text-slate-400">
                                      Amount:
                                    </span>
                                    <span
                                      className={`font-mono-num font-bold ${
                                        isAdv
                                          ? 'text-red-600 dark:text-red-400'
                                          : 'text-emerald-600 dark:text-emerald-400'
                                      }`}
                                    >
                                      {isAdv ? '−' : '+'} {formatRs(entry.a)}
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </section>

            {/* Quiet Compact Big Advance / Loan (EMI) Row Below Passbook */}
            {onOpenLoanAccount && (
              <button
                type="button"
                onClick={onOpenLoanAccount}
                className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-amber-200/90 bg-amber-50/75 px-4 py-2.5 text-left transition-colors hover:bg-amber-100/75 active:scale-[0.99] dark:border-amber-900/70 dark:bg-amber-950/35 dark:hover:bg-amber-950/60"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Wallet className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                  <span className="truncate text-xs font-bold text-amber-950 dark:text-amber-200">
                    {calculation.loanTotalAdded > 0
                      ? `Loan / Big Advance · Balance ${formatRs(calculation.loanRemaining)}`
                      : 'Loan / Big Advance (EMI Account)'}
                  </span>
                </span>
                <span className="shrink-0 whitespace-nowrap text-xs font-bold text-amber-800 dark:text-amber-300">
                  {calculation.loanRemaining > 0 ? 'EMI / Open →' : 'Add →'}
                </span>
              </button>
            )}
          </div>
          );
        })()}

        {/* TAB 4: PROFILE, SETTINGS, PRIVACY & SUPPORT */}
        {activeTab === 'profile' && (() => {
          const isPersonalStaff = userType === 'staff' || cloudRole === 'staff';
          const roleText = isPersonalStaff
            ? 'Personal Staff'
            : activeShopName
              ? `${activeShopName} · ${accountsCount} Team`
              : `Employer · ${accountsCount} Team`;
          const metaParts = [
            roleText,
            prefs.workplace.trim() && isPersonalStaff ? prefs.workplace.trim() : '',
            account.ph ? account.ph : '',
          ].filter(Boolean);

          return (
            <div className="mx-auto w-full max-w-2xl space-y-4">
              {/* 1. Unified Identity Hero Card */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-3.5">
                  <Avatar
                    account={account}
                    index={accountIndex}
                    size="lg"
                    showAddBadge
                    onClick={() => {
                      if (hasLiveStory && onOpenStoryViewer) {
                        onOpenStoryViewer();
                      } else if (onOpenEditProfile) {
                        onOpenEditProfile();
                      }
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <h1 className="font-display truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-white">
                      {account.name}
                    </h1>
                    <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                      {metaParts.join(' · ')}
                    </p>
                    {firebaseUserEmail && (
                      <p className="mt-0.5 truncate text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                        {firebaseUserEmail}
                      </p>
                    )}
                  </div>
                </div>

                {/* Primary Profile Actions */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setProfileEditOpen((v) => !v)}
                    className={`touch-manipulation inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                      profileEditOpen
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>{profileEditOpen ? 'Done Editing' : 'Edit Profile'}</span>
                  </button>

                  {onOpenEditProfile && (
                    <button
                      type="button"
                      onClick={onOpenEditProfile}
                      className="touch-manipulation inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>Photo</span>
                    </button>
                  )}

                  {onOpenStoryComposer && (
                    <button
                      type="button"
                      onClick={() =>
                        hasLiveStory && onOpenStoryViewer
                          ? onOpenStoryViewer()
                          : onOpenStoryComposer('photo')
                      }
                      className={`touch-manipulation inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                        hasLiveStory
                          ? 'bg-pink-600 text-white hover:bg-pink-700'
                          : 'bg-indigo-600 text-white hover:bg-indigo-700'
                      }`}
                    >
                      {hasLiveStory ? (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          <span>Status ({liveStoriesCount})</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          <span>Status</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Employer Quick Controls (only shown for Employer accounts) */}
                {!isPersonalStaff && (
                  <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={onOpenAccountList}
                      className="touch-manipulation inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>
                        Team / Shops{shopsCount > 1 ? ` (${shopsCount})` : ''}
                      </span>
                    </button>
                    {canCreateAccount && (
                      <button
                        type="button"
                        onClick={onOpenCreateAccount}
                        className="touch-manipulation inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>Add Staff</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Collapsible Inline Profile Editor (hidden by default to keep page clean) */}
                {profileEditOpen && (
                  <div className="mt-3.5 space-y-3 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="min-w-0">
                        <label
                          htmlFor="profile-name-input"
                          className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                        >
                          Full Name
                        </label>
                        <input
                          id="profile-name-input"
                          type="text"
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          onBlur={() => {
                            const trimmed = nameInput.trim();
                            if (trimmed && trimmed !== account.name) {
                              onUpdateProfile({ name: trimmed });
                              showToast('Name saved');
                            }
                          }}
                          className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        />
                      </div>
                      <div className="min-w-0">
                        <label
                          htmlFor="profile-workplace-input"
                          className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                        >
                          Workplace / Company
                        </label>
                        <input
                          id="profile-workplace-input"
                          type="text"
                          value={prefs.workplace}
                          onChange={(e) =>
                            setPrefs((p) => ({ ...p, workplace: e.target.value }))
                          }
                          placeholder="e.g. Balaji Store"
                          className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="profile-phone-input"
                        className="block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                      >
                        Mobile Number
                      </label>
                      <input
                        id="profile-phone-input"
                        type="tel"
                        inputMode="numeric"
                        maxLength={14}
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        onBlur={() => {
                          if (phoneInput.trim() !== (account.ph || '')) {
                            onUpdateProfile({ ph: phoneInput.trim() });
                            showToast('Mobile number saved');
                          }
                        }}
                        placeholder="10-digit mobile number"
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono-num text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>
                )}

                {/* Subtle Account Type Switcher (only when eligible in solo local mode) */}
                {!cloudRole &&
                  onChangeUserType &&
                  (isPersonalStaff || (accountsCount <= 1 && shopsCount <= 1)) && (
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800">
                      <span className="text-slate-500 dark:text-slate-400">
                        {isPersonalStaff
                          ? 'Managing a shop or team?'
                          : 'Using only for yourself?'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeUserType(isPersonalStaff ? 'shopkeeper' : 'staff')
                        }
                        className="shrink-0 font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        {isPersonalStaff ? 'Switch to Employer' : 'Switch to Staff'}
                      </button>
                    </div>
                  )}
              </section>

              {/* 2. Workspace, Sync & Security */}
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="px-4 pt-3.5 pb-1.5">
                  <h2 className="font-display text-xs font-bold text-slate-500 dark:text-slate-400">
                    Workspace &amp; Sync
                  </h2>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  <button
                    type="button"
                    onClick={onOpenShopConnect}
                    className="touch-manipulation flex min-h-[58px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
                      <Store className="h-4.5 w-4.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {firebaseUserEmail ? 'Cloud Shop & Team' : 'Google Sign-In & Shop Sync'}
                      </span>
                      <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                        {firebaseUserEmail
                          ? 'Manage branches, team members & sync'
                          : 'Back up to cloud or join via Shop Code'}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </button>

                  {onOpenSecurity && (
                    <button
                      type="button"
                      onClick={onOpenSecurity}
                      className="touch-manipulation flex min-h-[58px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400">
                        <Lock className="h-4.5 w-4.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                          App Lock &amp; Encryption
                        </span>
                        <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                          {hasEncryptionEnabled
                            ? 'End-to-end passcode lock enabled'
                            : 'Protect your payroll data with a passcode'}
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShareOpen(true)}
                    className="touch-manipulation flex min-h-[58px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      <Share2 className="h-4.5 w-4.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                        Export Monthly Statement
                      </span>
                      <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                        Download PDF or share via WhatsApp
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setInstallShareOpen(true)}
                    className="touch-manipulation flex min-h-[58px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      <Download className="h-4.5 w-4.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                        Install &amp; Share App
                      </span>
                      <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                        Add to home screen or invite colleagues
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </button>
                </div>
              </section>

              {/* 3. Preferences */}
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="px-4 pt-3.5 pb-1.5">
                  <h2 className="font-display text-xs font-bold text-slate-500 dark:text-slate-400">
                    Preferences
                  </h2>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  <div className="flex min-h-[58px] items-center justify-between gap-3 px-4 py-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                        <Bell className="h-4.5 w-4.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          Daily Reminder
                        </div>
                        <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {prefs.reminderEnabled
                            ? `Active at ${prefs.reminderTime}`
                            : 'Off'}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {prefs.reminderEnabled && (
                        <input
                          type="time"
                          aria-label="Reminder time"
                          value={prefs.reminderTime}
                          onChange={(e) =>
                            setPrefs((p) => ({ ...p, reminderTime: e.target.value }))
                          }
                          className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono-num text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        />
                      )}
                      <button
                        type="button"
                        role="switch"
                        aria-checked={prefs.reminderEnabled}
                        aria-label="Toggle daily reminder"
                        onClick={() => {
                          const nextEnabled = !prefs.reminderEnabled;
                          setPrefs((p) => ({ ...p, reminderEnabled: nextEnabled }));
                          showToast(
                            nextEnabled
                              ? `Daily reminder set for ${prefs.reminderTime}`
                              : 'Daily reminder turned off'
                          );
                        }}
                        className={`touch-manipulation relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                          prefs.reminderEnabled
                            ? 'bg-indigo-600'
                            : 'bg-slate-200 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                            prefs.reminderEnabled ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="touch-manipulation flex min-h-[58px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-amber-400">
                      {theme === 'dark' ? (
                        <Sun className="h-4.5 w-4.5" />
                      ) : (
                        <Moon className="h-4.5 w-4.5" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                        Appearance
                      </span>
                      <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                        {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      Switch
                    </span>
                  </button>
                </div>
              </section>

              {/* 4. Legal, Privacy & Developer Support */}
              {onOpenLegal && (
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                  <div className="px-4 pt-3.5 pb-1.5">
                    <h2 className="font-display text-xs font-bold text-slate-500 dark:text-slate-400">
                      Legal &amp; Support
                    </h2>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    <button
                      type="button"
                      onClick={() => onOpenLegal('privacy')}
                      className="touch-manipulation flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                        <ShieldCheck className="h-4.5 w-4.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                          Privacy Policy
                        </span>
                        <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                          Data protection, storage &amp; deletion rights
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenLegal('terms')}
                      className="touch-manipulation flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        <FileText className="h-4.5 w-4.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                          Terms of Use
                        </span>
                        <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                          Usage terms &amp; payroll verification guide
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenLegal('about')}
                      className="touch-manipulation flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        <BookOpen className="h-4.5 w-4.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                          About &amp; Salary Guide
                        </span>
                        <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                          How attendance &amp; salary rules are calculated
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenLegal('contact')}
                      className="touch-manipulation flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                        <Mail className="h-4.5 w-4.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                          Developer Contact &amp; Support
                        </span>
                        <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                          Email developer, report a bug or share feedback
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>
                  </div>
                </section>
              )}

              {/* Quiet Attribution Footer */}
              <footer className="px-2 pt-1 pb-2 text-center text-[11px] text-slate-400 dark:text-slate-500">
                <p>Attendance &amp; Payroll Ledger · Developed by Prince Orviel</p>
              </footer>
            </div>
          );
        })()}

        {/* Single stable in-flow bottom ad so tab switches & refreshes never stall */}
        <div className="mx-auto mt-3 w-full max-w-lg">
          <AdBanner variant="banner" format="horizontal" />
        </div>
      </main>

      {/* Always-On Mobile Staff-First Bottom Navigation (4 clean tabs, Desktop mode off) */}
      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe dark:border-slate-800 dark:bg-slate-900/95"
      >
        <div className="mx-auto grid h-14 max-w-lg grid-cols-4">
          {(
            [
              ['duty', 'Attendance', CalendarDays],
              ['salary', 'Salary', IndianRupee],
              ['ledger', 'Transactions', Clock],
              ['profile', 'Profile', UserCircle2],
            ] as Array<[StaffTab, string, React.ComponentType<{ className?: string }>]>
          ).map(([tabKey, label, Icon]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => {
                if (activeTab === tabKey) {
                  triggerPullRefresh();
                } else {
                  setActiveTab(tabKey);
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }
              }}
              className={`touch-manipulation flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold tracking-tight transition-colors ${
                activeTab === tabKey
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {tabKey === 'profile' && (account.photo || hasLiveStory) ? (
                <span
                  className={`flex h-5 w-5 items-center justify-center overflow-hidden rounded-full bg-indigo-600 text-[9px] font-bold text-white ${
                    hasLiveStory
                      ? 'ring-[1.5px] ring-pink-600 ring-offset-1 ring-offset-white dark:ring-offset-slate-900'
                      : activeTab === 'profile'
                        ? 'ring-[1.5px] ring-indigo-600'
                        : ''
                  }`}
                >
                  {account.photo ? (
                    <img
                      src={account.photo}
                      alt={account.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>{account.emo || initials || 'S'}</span>
                  )}
                </span>
              ) : (
                <Icon className="h-5 w-5" />
              )}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Full Animated Day Sheet Modal */}
      <DaySheetModal
        dateKey={selectedDateKey}
        account={account}
        cloudRole={cloudRole}
        canMarkAttendance={!readOnlyAttendance}
        canManageMoney={!readOnlyFinance}
        isDateLocked={Boolean(selectedDateKey && lockedDates?.has(selectedDateKey))}
        isStaffSystemLocked={isStaffSystemLocked}
        dateMismatches={
          selectedDateKey
            ? accountMismatches.filter((m) => m.dateKey === selectedDateKey)
            : []
        }
        ownerPhone={ownerPhone}
        onSendMismatchReview={isStaffCloud ? onSendMismatchReview : undefined}
        onClose={() => setSelectedDateKey(null)}
        onSaveStatus={(dk, st, nt, adv, pay, advNote, payNote) => {
          onSaveDayStatus(dk, st, nt, adv, pay, advNote, payNote);
          setSelectedDateKey(null);
          showToast(
            `${formatDisplayDate(dk)} · ${st ? STATUS_META[st].label : 'Update'} saved`
          );
        }}
        onSaveNoteAndMoneyOnly={(dk, nt, adv, pay, advNote, payNote) => {
          onSaveNoteAndMoneyOnly(dk, nt, adv, pay, advNote, payNote);
          setSelectedDateKey(null);
          showToast(`${formatDisplayDate(dk)} Advance / Payment saved`);
        }}
        onClearMoney={(dk) => {
          onClearDayMoney(dk);
          setSelectedDateKey(null);
          showToast(`${formatDisplayDate(dk)} money entry cleared`);
        }}
        onClearStatus={(dk) => {
          onClearDayStatus(dk);
          setSelectedDateKey(null);
          showToast(`${formatDisplayDate(dk)} status cleared`);
        }}
      />

      {/* Safe 1-Tap PWA Install & Share Modal */}
      <InstallShareModal
        isOpen={installShareOpen}
        onClose={() => setInstallShareOpen(false)}
      />

      {/* Quick Month & Year Jump Picker Modal */}
      <MonthYearPickerModal
        isOpen={jumpPicker.open}
        initialMode={jumpPicker.mode}
        year={year}
        monthIndex={monthIndex}
        todayYear={todayYearNum}
        todayMonthIndex={todayMonthIdx}
        onSelect={(nextYear, nextMonthIndex) => {
          onJumpToMonthYear?.(nextYear, nextMonthIndex);
        }}
        onJumpToday={() => {
          onResetToCurrentMonth?.();
        }}
        onClose={() => setJumpPicker((p) => ({ ...p, open: false }))}
      />

      {/* WhatsApp Salary Slip Preview Modal */}
      {shareOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setShareOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-5 pb-safe shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Salary Statement
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShareOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3.5 font-sans text-xs leading-relaxed text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {statementText}
            </pre>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopySlip()}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {copiedSlip ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                <span>{copiedSlip ? 'Copied' : 'Copy Text'}</span>
              </button>
              <a
                href={`https://wa.me/${formattedWaPhone}?text=${encodeURIComponent(statementText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Share2 className="h-4 w-4" />
                <span>Send on WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Save Confirmation Toast */}
      {toastMessage && (
        <div className="fixed inset-x-4 bottom-18 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-xl dark:border-slate-700 dark:bg-slate-800">
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
