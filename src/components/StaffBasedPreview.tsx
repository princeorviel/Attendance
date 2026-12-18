import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  BadgePercent,
  Banknote,
  Bluetooth,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock,
  Download,
  Eye,
  ImagePlus,
  IndianRupee,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  MonitorSmartphone,
  Moon,
  Pencil,
  Plus,
  Printer,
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
  BusinessSetupProfile,
  DataMismatchItem,
  MoneyEntry,
  SalaryRule,
  ShopCashCounterDay,
  ShopExpenseAccount,
  ShopRole,
  ShopTradeType,
  StoryMediaType,
  ThemeMode,
  UserAccountType,
} from '../types';
import { AdBanner } from './AdBanner';
import { Avatar } from './Avatar';
import { DaySheetModal } from './DaySheetModal';
import {
  FloatingProfileEditPopup,
  type FloatingProfileFieldValues,
  type UnifiedCloudProfileBridge,
} from './FloatingProfileEditPopup';
import { HisabCard } from './HisabCard';
import { LegalInquiryType, LegalTab } from './LegalInfoModal';
import { MonthYearPickerModal } from './MonthYearPickerModal';
import { InstallShareModal } from './PWAComponents';
import {
  RetailHomeGallaScreen,
  ShopkeeperAttendanceOverview,
  ShopkeeperCalendarOverview,
  ShopkeeperSalaryOverview,
  ShopkeeperTransactionsOverview,
  getShopStaffAccounts,
} from './ShopkeeperAllStaffView';
import { ShopExpensesPanel } from './ShopExpensesPanel';
import { StaffPersonalExpensesPanel } from './StaffPersonalExpensesPanel';
import { StaffTargetBonusSavePayload } from './SalesTargetBonusModal';
import { auth } from '../firebase';
import { resolveActiveDomain } from '../utils/businessDomain';
import {
  SHOP_TRADE_TYPE_OPTIONS,
  formatShopBusinessLabel,
  getShopTradeTypeLabel,
  isRetailShopMode,
} from '../utils/businessCatalog';
import { calculateStaffStatutoryPayroll } from '../utils/businessCompliance';
import { generateSalarySlipPdfBlob } from '../utils/pdfLedger';
import {
  BluetoothDeviceLike,
  PrintPaperSize,
  PrinterConnectionType,
  SavedPrinterConfig,
  SavedPrinterEntry,
  buildEscPosReceiptBytes,
  isRunningInIframe,
  isWebBluetoothAvailable,
  loadPrinterConfig,
  requestBluetoothPrinter,
  savePrinterConfig,
  sendBytesToBluetoothPrinter,
} from '../utils/printerSupport';
import {
  MONTH_NAMES,
  MonthCalculation,
  STATUS_META,
  WEEKDAYS,
  calculateMonthSummary,
  composeMoneyNote,
  formatDisplayDate,
  formatRs,
  getEffectiveStatus,
  getHolidayName,
  getLiveStories,
  getMoneyEntryNote,
  getMonthCommissionSummary,
  getMonthDailyTaSummary,
  hasMoneyOnDate,
  makeDateKey,
  parseMoneyNote,
} from '../utils/hazri';
import { parseTimeToMinutes } from '../utils/dataLock';

type StaffTab = 'duty' | 'galla' | 'salary' | 'ledger' | 'expenses' | 'profile';
type PagerSlide = 'calendar' | StaffTab;

const STAFF_PREFS_KEY = 'meri_hazri_staff_prefs_v1';
const ACTIVE_TAB_SESSION_KEY = 'meri_hazri_active_tab_v1';

function readInitialTabFromSession(
  isEmbedded: boolean,
  defaultTab: StaffTab = 'duty'
): StaffTab {
  if (isEmbedded) return defaultTab;
  try {
    const saved = sessionStorage.getItem(ACTIVE_TAB_SESSION_KEY);
    if (
      saved === 'duty' ||
      saved === 'galla' ||
      saved === 'salary' ||
      saved === 'ledger' ||
      saved === 'expenses' ||
      saved === 'profile'
    ) {
      return saved;
    }
  } catch {
    // ignore
  }
  return defaultTab;
}

function saveActiveTabToSession(tab: StaffTab, isEmbedded: boolean): void {
  if (isEmbedded) return;
  try {
    sessionStorage.setItem(ACTIVE_TAB_SESSION_KEY, tab);
  } catch {
    // ignore
  }
}

interface StaffPrefs {
  workplace: string;
  workplaceType: string;
  workplaceLocation: string;
  staffAddress: string;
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
        workplaceType:
          typeof parsed.workplaceType === 'string' ? parsed.workplaceType : '',
        workplaceLocation:
          typeof parsed.workplaceLocation === 'string'
            ? parsed.workplaceLocation
            : '',
        staffAddress:
          typeof parsed.staffAddress === 'string' ? parsed.staffAddress : '',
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
    workplaceType: '',
    workplaceLocation: '',
    staffAddress: '',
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
    options?: { setAsDefault?: boolean; applyToAllStaff?: boolean }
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
    payNote?: string,
    dailyTa?: number,
    dailyTaNote?: string,
    dailyComm?: number,
    dailySales?: number,
    dailyCommNote?: string
  ) => void;
  onSaveNoteAndMoneyOnly: (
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
  ) => void;
  onClearDayMoney: (dateKey: string) => void;
  onClearDayStatus: (dateKey: string) => void;
  onAddLedgerEntry: (
    entry: Omit<MoneyEntry, 'id'>
  ) => { ok: boolean; error?: string } | void;
  onUpdateLedgerEntry?: (id: number, note: string) => void;
  onDeleteLedgerEntry: (id: number) => void;
  onUpdateProfile: (patch: {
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
  }) => void;
  onToggleTheme: () => void;
  onExitPreview: () => void;
  onOpenShopConnect: () => void;
  onOpenDeveloperDemo?: () => void;
  onOpenLoanAccount?: () => void;
  onSaveDefaultLoanEmi?: (amount: number) => void;
  accountsCount: number;
  allAccounts?: Account[];
  firebaseUserEmail?: string;
  canCreateAccount?: boolean;
  userType?: UserAccountType;
  activeShopName?: string;
  cloudJoinCode?: string;
  isCloudConnected?: boolean;
  shopsCount?: number;
  onChangeUserType?: (nextType: UserAccountType) => void;
  accountIndex?: number;
  onOpenAccountList: () => void;
  shopViewMode?: 'all' | 'single';
  onChangeShopViewMode?: (mode: 'all' | 'single') => void;
  onSelectStaffAccount?: (accountId: string) => void;
  onMarkStaffTodayStatus?: (accountId: string, status: AttendanceStatus) => void;
  onMarkStaffDateStatus?: (accountId: string, dateKey: string, status: AttendanceStatus) => void;
  onMarkAllStaffPresent?: (dateKey?: string) => void;
  onAddStaffLedgerEntry?: (
    accountId: string,
    entry: Omit<MoneyEntry, 'id'>
  ) => { ok: boolean; error?: string };
  onSaveStaffCommission?: (
    accountId: string,
    dateKey: string,
    payload: {
      commission: number;
      sales: number;
      rate?: number;
      note: string;
      saveDefaultRate?: number;
    }
  ) => void;
  onSaveStaffMonthlyCommission?: (
    accountId: string,
    ymKey: string,
    payload: {
      commission: number;
      sales: number;
      rate?: number;
      note: string;
      saveDefaultRate?: number;
    }
  ) => void;
  onSaveStaffTargetBonus?: (payload: StaffTargetBonusSavePayload) => void;
  onOpenCreateAccount: () => void;
  onOpenEditProfile?: () => void;
  onOpenStoryComposer?: (mode?: StoryMediaType) => void;
  onOpenStoryViewer?: () => void;
  onOpenLegal?: (tab: LegalTab, inquiryType?: LegalInquiryType) => void;
  /** Per-Day Data Lock & Mismatch Integration */
  dataLockBanner?: React.ReactNode;
  ownerDataLockPanel?: React.ReactNode;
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
  onSignOut?: () => Promise<void> | void;
  businessProfile?: BusinessSetupProfile | null;
  onUpdateBusinessProfile?: (next: BusinessSetupProfile) => void;
  onSwitchBusiness?: () => void;
  cloudProfileBridge?: UnifiedCloudProfileBridge | null;
  targetTabRequest?: {
    tab: 'calendar' | StaffTab;
    dateKey?: string;
    openDaySheet?: boolean;
    seq: number;
  } | null;
  /** When rendered inside Developer Staff Inspector ('mobile' or 'desktop') */
  embeddedDeviceMode?: 'mobile' | 'desktop';
  /** Developer 1-tap Staff Live View trigger (opens Mobile/Desktop inspector) */
  onOpenStaffLiveView?: (staffId?: string) => void;
  /** Delete currently active Shop / Business (owner only) */
  onDeleteActiveShop?: () => Promise<void> | void;
  /** Delete currently active private Staff account (staff only) */
  onDeleteActiveStaffAccount?: () => Promise<void> | void;
  /** Remove / leave currently active synced Cloud Shop (staff only) */
  onLeaveActiveStaffShop?: () => Promise<void> | void;
  /** Per-shop daily expense & chai khata accounts (shopkeeper/manager) */
  shopExpenses?: ShopExpenseAccount[];
  onCreateShopExpenseAccount?: (account: ShopExpenseAccount) => void;
  onUpdateShopExpenseAccount?: (account: ShopExpenseAccount) => void;
  onDeleteShopExpenseAccount?: (accountId: string) => void;
  /** Daily Cash Counter / Galla Book records (keyed by YYYY-MM-DD) */
  cashCounterRecords?: Record<string, ShopCashCounterDay>;
  onSaveCashCounterDay?: (day: ShopCashCounterDay) => void;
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
  onExitPreview,
  onOpenShopConnect,
  onOpenDeveloperDemo,
  onOpenLoanAccount,
  accountsCount,
  allAccounts = [],
  firebaseUserEmail,
  canCreateAccount = true,
  userType = 'staff',
  activeShopName = '',
  cloudJoinCode = '',
  isCloudConnected = false,
  shopsCount = 1,
  onChangeUserType,
  accountIndex = 0,
  onOpenAccountList,
  shopViewMode: shopViewModeProp,
  onChangeShopViewMode,
  onSelectStaffAccount,
  onMarkStaffTodayStatus,
  onMarkStaffDateStatus,
  onMarkAllStaffPresent,
  onAddStaffLedgerEntry,
  onSaveStaffCommission,
  onSaveStaffMonthlyCommission,
  onSaveStaffTargetBonus,
  onOpenCreateAccount,
  onOpenEditProfile,
  onOpenStoryComposer,
  onOpenStoryViewer,
  onOpenLegal,
  dataLockBanner,
  ownerDataLockPanel,
  accountMismatches = [],
  mismatchedDates,
  lockedDates,
  isStaffSystemLocked = false,
  isTodayLockedForStaff = false,
  ownerPhone,
  onSendMismatchReview,
  onSignOut,
  businessProfile = null,
  onUpdateBusinessProfile,
  onSwitchBusiness,
  cloudProfileBridge = null,
  targetTabRequest = null,
  embeddedDeviceMode,
  onOpenStaffLiveView,
  onDeleteActiveShop,
  onDeleteActiveStaffAccount,
  onLeaveActiveStaffShop,
  shopExpenses = [],
  onCreateShopExpenseAccount,
  onUpdateShopExpenseAccount,
  onDeleteShopExpenseAccount,
  cashCounterRecords = {},
  onSaveCashCounterDay,
}) => {
  const isEmbedded = Boolean(embeddedDeviceMode);
  const isEmbeddedDesktop = embeddedDeviceMode === 'desktop';
  const [ledgerReviewSentIds, setLedgerReviewSentIds] = useState<
    Record<string, boolean>
  >({});
  const initialDefaultHomeTab: StaffTab =
    userType === 'shopkeeper' &&
    cloudRole !== 'staff' &&
    allAccounts.length > 0 &&
    Boolean(
      onCreateShopExpenseAccount &&
        onUpdateShopExpenseAccount &&
        onDeleteShopExpenseAccount &&
        onSaveCashCounterDay
    ) &&
    isRetailShopMode(businessProfile, userType, cloudRole)
      ? 'galla'
      : 'duty';
  const [activeTab, setActiveTab] = useState<StaffTab>(() =>
    readInitialTabFromSession(Boolean(embeddedDeviceMode), initialDefaultHomeTab)
  );
  const [currentSlide, setCurrentSlide] = useState<PagerSlide>(() =>
    readInitialTabFromSession(Boolean(embeddedDeviceMode), initialDefaultHomeTab)
  );
  const [expensesResetSeq, setExpensesResetSeq] = useState<number>(0);
  const initialSlideRef = useRef<PagerSlide>(currentSlide);
  const pendingLedgerFilterRef = useRef<'all' | 'adv' | 'pay' | null>(null);
  const [prefs, setPrefs] = useState<StaffPrefs>(() =>
    embeddedDeviceMode
      ? {
          workplace: activeShopName || '',
          workplaceType: account.workplaceType || '',
          workplaceLocation: account.workplaceLocation || '',
          staffAddress: account.staffAddress || '',
          reminderEnabled: false,
          reminderTime: '20:30',
        }
      : loadStaffPrefs()
  );
  const [profileEditOpen, setProfileEditOpen] = useState(false);
  const [profileEditSegment, setProfileEditSegment] = useState<
    'details' | 'rules'
  >('details');
  const [profileEditExpandJoin, setProfileEditExpandJoin] = useState(false);
  const [moreInfoOpen, setMoreInfoOpen] = useState(false);
  const [tradeSwitcherOpen, setTradeSwitcherOpen] = useState(false);
  const [signOutConfirm, setSignOutConfirm] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [deleteShopConfirm, setDeleteShopConfirm] = useState(false);
  const [deletingShop, setDeletingShop] = useState(false);
  const [internalShopViewMode, setInternalShopViewMode] = useState<'all' | 'single'>('all');
  const shopViewMode = shopViewModeProp ?? internalShopViewMode;
  const setShopViewMode = (mode: 'all' | 'single') => {
    setInternalShopViewMode(mode);
    onChangeShopViewMode?.(mode);
  };

  const isShopkeeperMulti =
    userType === 'shopkeeper' && cloudRole !== 'staff' && allAccounts.length > 0;
  const canShowShopExpenses = Boolean(
    isShopkeeperMulti &&
      onCreateShopExpenseAccount &&
      onUpdateShopExpenseAccount &&
      onDeleteShopExpenseAccount
  );
  const isRetailShop = useMemo(
    () => isRetailShopMode(businessProfile, userType, cloudRole),
    [businessProfile, userType, cloudRole]
  );
  const shopTradeTypeLabel = useMemo(
    () => getShopTradeTypeLabel(businessProfile?.shopTradeType),
    [businessProfile?.shopTradeType]
  );
  const showSeparateGalla = Boolean(
    canShowShopExpenses && isRetailShop && onSaveCashCounterDay
  );
  const [gallaActiveDate, setGallaActiveDate] = useState<string>(todayKey);
  useEffect(() => {
    setGallaActiveDate(todayKey);
  }, [todayKey]);
  const shopStaffList = useMemo(
    () => getShopStaffAccounts(allAccounts),
    [allAccounts]
  );
  const showShopAllStaff =
    isShopkeeperMulti && (shopViewMode === 'all' || shopStaffList.length === 0);
  const activeDomain = useMemo(() => {
    let roleSubType: string | null = null;
    try {
      roleSubType = localStorage.getItem('meri_hazri_role_subtype_v1');
    } catch {
      // ignore
    }
    return resolveActiveDomain(businessProfile, userType, roleSubType);
  }, [businessProfile, userType]);
  const isCollectionDomain =
    activeDomain.mode === 'landlord' || activeDomain.mode === 'coaching';
  const ownerProfileAccount = useMemo(
    () => allAccounts.find((a) => a.roleLabel === 'owner') || account,
    [allAccounts, account]
  );
  const ownerProfileIndex = useMemo(() => {
    const idx = allAccounts.findIndex((a) => a.id === ownerProfileAccount.id);
    return idx >= 0 ? idx : accountIndex;
  }, [allAccounts, ownerProfileAccount.id, accountIndex]);
  const shopProfileStats = useMemo(() => {
    if (!isShopkeeperMulti) {
      return { totalPayroll: 0, presentToday: 0, paidCount: 0, totalStaff: 0 };
    }
    const ymStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    let totalPayroll = 0;
    let presentToday = 0;
    let paidCount = 0;
    for (const st of shopStaffList) {
      const sCalc = calculateMonthSummary(
        st,
        year,
        monthIndex,
        upToDate,
        todayKey,
        defaultSalaryRule
      );
      if (isCollectionDomain) {
        const totalBilled = (sCalc.salary || 0) + (sCalc.totalAdvance || 0);
        const collected = sCalc.totalPayment || 0;
        const due = Math.max(0, totalBilled - collected);
        totalPayroll += due;
        if (totalBilled > 0 && due <= 0) paidCount += 1;
      } else {
        const dailyTa = getMonthDailyTaSummary(st, ymStr, upToDate);
        const commission = getMonthCommissionSummary(st, ymStr, upToDate);
        const stat = calculateStaffStatutoryPayroll(
          sCalc.salary,
          sCalc.grossEarned,
          businessProfile,
          st,
          dailyTa.total,
          dailyTa.daysCount,
          commission.total,
          commission.daysCount,
          commission.totalSales,
          ymStr
        );
        totalPayroll += sCalc.netBalance + stat.netAdjustment;
      }
      if (st.days?.[todayKey]?.s === 'P') presentToday += 1;
    }
    return {
      totalPayroll,
      presentToday,
      paidCount,
      totalStaff: shopStaffList.length,
    };
  }, [
    isShopkeeperMulti,
    isCollectionDomain,
    shopStaffList,
    year,
    monthIndex,
    upToDate,
    todayKey,
    defaultSalaryRule,
    businessProfile,
  ]);

  const handleDrillIntoStaff = (
    staffId: string,
    targetSlide?: 'duty' | 'calendar' | 'salary' | 'ledger'
  ) => {
    onSelectStaffAccount?.(staffId);
    setShopViewMode('single');
    if (targetSlide && targetSlide !== currentSlide) {
      goToSlide(targetSlide, true);
    }
  };

  const handleOpenStaffSalarySlip = (staffId: string) => {
    setSlipTargetId(staffId);
    setShareOpen(true);
  };

  useEffect(() => {
    if (activeTab === 'ledger' && pendingLedgerFilterRef.current) {
      setLedgerFilter(pendingLedgerFilterRef.current);
      pendingLedgerFilterRef.current = null;
    } else {
      setLedgerFilter('all');
    }
    setProfileEditOpen(false);
    setMoreInfoOpen(false);
    setLedgerFormOpen(false);
    setExpandedMoneyKey(null);
    setEditingMoneyId(null);
    setConfirmDeleteId(null);
    setLedgerFeedback(null);
  }, [activeTab]);

  const devTapRef = useRef<{ count: number; lastAt: number }>({
    count: 0,
    lastAt: 0,
  });

  const handleDeveloperFooterTap = () => {
    if (!onOpenDeveloperDemo) return;
    const now = Date.now();
    if (now - devTapRef.current.lastAt > 2500) {
      devTapRef.current.count = 1;
    } else {
      devTapRef.current.count += 1;
    }
    devTapRef.current.lastAt = now;
    if (devTapRef.current.count >= 5) {
      devTapRef.current.count = 0;
      onOpenDeveloperDemo();
    }
  };

  useEffect(() => {
    if (isEmbedded) return;
    try {
      localStorage.setItem(STAFF_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs, isEmbedded]);

  useEffect(() => {
    if (isEmbedded) {
      setPrefs({
        workplace: activeShopName || '',
        workplaceType: account.workplaceType || '',
        workplaceLocation: account.workplaceLocation || '',
        staffAddress: account.staffAddress || '',
        reminderEnabled: false,
        reminderTime: '20:30',
      });
    } else {
      setPrefs(loadStaffPrefs());
    }
    setLedgerFilter('all');
    setLedgerFormOpen(false);
    setExpandedMoneyKey(null);
    setEditingMoneyId(null);
  }, [account.id, isEmbedded, account.workplaceType, account.workplaceLocation, account.staffAddress, activeShopName]);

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
  const [selectedMoneyField, setSelectedMoneyField] = useState<
    'adv' | 'pay' | 'ta' | 'comm' | null
  >(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [slipTargetId, setSlipTargetId] = useState<string | number>(account.id);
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

  const resetToAttendanceHome = useCallback(() => {
    const homeSlide: StaffTab = showSeparateGalla ? 'galla' : 'duty';
    setCurrentSlide(homeSlide);
    setActiveTab(homeSlide);
    setExpensesResetSeq((n) => n + 1);
    setSelectedDateKey(null);
    setShareOpen(false);
    setMoreInfoOpen(false);
    setProfileEditOpen(false);
    setJumpPicker((p) => (p.open ? { ...p, open: false } : p));
    setQuickMoneyDate(todayKey);
    setGallaActiveDate(todayKey);
    setLedgerFilter('all');
    setLedgerFormOpen(false);
    setExpandedMoneyKey(null);
    setEditingMoneyId(null);
    setConfirmDeleteId(null);
    const snapHome = () => {
      const pager = tabPagerRef.current;
      if (pager && pager.clientWidth > 0) {
        isProgrammaticSlideRef.current = true;
        pager.scrollLeft = 1 * pager.clientWidth;
        window.setTimeout(() => {
          isProgrammaticSlideRef.current = false;
        }, 80);
      }
      if ((slideScrollRefs.current[homeSlide]?.scrollTop || 0) > 0) {
        slideScrollRefs.current[homeSlide]?.scrollTo({ top: 0, behavior: 'auto' });
      }
    };
    snapHome();
    window.requestAnimationFrame(snapHome);
  }, [todayKey, showSeparateGalla]);

  useEffect(() => {
    if (resumeTick > 0) {
      resetToAttendanceHome();
    }
  }, [resumeTick, resetToAttendanceHome]);

  // Reset back to Attendance home when backgrounding other tabs, while keeping Expenses Home Screen ready on refresh
  useEffect(() => {
    const handleAppExit = () => {
      if (document.visibilityState === 'hidden') {
        if (activeTab === 'expenses') {
          setExpensesResetSeq((n) => n + 1);
        } else {
          resetToAttendanceHome();
        }
      }
    };
    const handlePageHide = () => {
      if (activeTab === 'expenses') {
        setExpensesResetSeq((n) => n + 1);
      } else {
        resetToAttendanceHome();
      }
    };
    document.addEventListener('visibilitychange', handleAppExit);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleAppExit);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [activeTab, resetToAttendanceHome]);
  const [printerPanelOpen, setPrinterPanelOpen] = useState(false);
  const [addPrinterOpen, setAddPrinterOpen] = useState(false);
  const [newPrinterName, setNewPrinterName] = useState('');
  const [newPrinterType, setNewPrinterType] =
    useState<PrinterConnectionType>('wifi');
  const [newPrinterAddress, setNewPrinterAddress] = useState('');
  const [printerHint, setPrinterHint] = useState<string | null>(null);
  const [printerConfig, setPrinterConfig] = useState<SavedPrinterConfig>(() =>
    loadPrinterConfig()
  );
  const btDeviceMapRef = useRef<Record<string, BluetoothDeviceLike>>({});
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

  const PAGER_SLIDES = useMemo<PagerSlide[]>(
    () =>
      showSeparateGalla
        ? ['calendar', 'galla', 'duty', 'salary', 'ledger', 'expenses', 'profile']
        : ['calendar', 'duty', 'salary', 'ledger', 'expenses', 'profile'],
    [showSeparateGalla]
  );
  const tabPagerRef = useRef<HTMLDivElement | null>(null);
  const slideScrollRefs = useRef<Partial<Record<PagerSlide, HTMLElement | null>>>(
    {}
  );
  const isProgrammaticSlideRef = useRef(false);
  const programmaticSlideTimerRef = useRef<number | null>(null);
  const prevShowSeparateGallaRef = useRef<boolean>(showSeparateGalla);
  const currentSlideRef = useRef<PagerSlide>(currentSlide);
  currentSlideRef.current = currentSlide;

  useLayoutEffect(() => {
    const pager = tabPagerRef.current;
    if (!pager) return;
    const modeChanged = prevShowSeparateGallaRef.current !== showSeparateGalla;
    prevShowSeparateGallaRef.current = showSeparateGalla;
    const stayingOnProfile =
      modeChanged && currentSlideRef.current === 'profile';
    const targetSlide: PagerSlide = stayingOnProfile
      ? 'profile'
      : modeChanged
        ? showSeparateGalla
          ? 'galla'
          : 'duty'
        : initialSlideRef.current;
    const foundIdx = PAGER_SLIDES.indexOf(targetSlide);
    const fallbackHome: StaffTab = showSeparateGalla ? 'galla' : 'duty';
    const fallbackIdx = Math.max(0, PAGER_SLIDES.indexOf(fallbackHome));
    const initialIdx = foundIdx >= 0 ? foundIdx : fallbackIdx;
    const resolvedSlide: PagerSlide =
      foundIdx >= 0 ? targetSlide : fallbackHome;
    const resolvedTab: StaffTab =
      resolvedSlide === 'calendar' ? 'duty' : resolvedSlide;
    if (modeChanged || foundIdx < 0) {
      setCurrentSlide(resolvedSlide);
      setActiveTab(resolvedTab);
      initialSlideRef.current = resolvedSlide;
      saveActiveTabToSession(resolvedTab, isEmbedded);
    }
    const snapToInitial = () => {
      if (pager.clientWidth > 0) {
        isProgrammaticSlideRef.current = true;
        pager.scrollLeft = initialIdx * pager.clientWidth;
        window.setTimeout(() => {
          isProgrammaticSlideRef.current = false;
        }, 80);
      }
    };
    snapToInitial();
    const raf = window.requestAnimationFrame(snapToInitial);
    return () => window.cancelAnimationFrame(raf);
  }, [PAGER_SLIDES, showSeparateGalla, isEmbedded]);

  const goToSlide = useCallback(
    (slide: PagerSlide, scrollTop = false) => {
      const idx = PAGER_SLIDES.indexOf(slide);
      if (idx < 0) return;
      const nextTab: StaffTab = slide === 'calendar' ? 'duty' : slide;
      setCurrentSlide(slide);
      setActiveTab(nextTab);
      saveActiveTabToSession(nextTab, isEmbedded);
      const pager = tabPagerRef.current;
      if (pager && pager.clientWidth > 0) {
        isProgrammaticSlideRef.current = true;
        if (programmaticSlideTimerRef.current !== null) {
          window.clearTimeout(programmaticSlideTimerRef.current);
        }
        pager.scrollTo({
          left: idx * pager.clientWidth,
          behavior: 'smooth',
        });
        programmaticSlideTimerRef.current = window.setTimeout(() => {
          isProgrammaticSlideRef.current = false;
          programmaticSlideTimerRef.current = null;
        }, 450);
      }
      if (scrollTop) {
        slideScrollRefs.current[slide]?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [PAGER_SLIDES, isEmbedded]
  );

  const goToTab = useCallback(
    (tab: StaffTab, scrollTop = false) => {
      goToSlide(tab, scrollTop);
    },
    [goToSlide]
  );

  useEffect(() => {
    if (!targetTabRequest) return;
    const id = window.setTimeout(() => {
      goToSlide(targetTabRequest.tab, true);
      if (targetTabRequest.openDaySheet && targetTabRequest.dateKey) {
        setSelectedDateKey(targetTabRequest.dateKey);
      }
    }, 70);
    return () => window.clearTimeout(id);
  }, [targetTabRequest, goToSlide]);

  const openCalendarView = useCallback(() => {
    goToSlide('calendar', true);
  }, [goToSlide]);

  const handleTabPagerScroll = () => {
    const pager = tabPagerRef.current;
    if (!pager || pager.clientWidth <= 0 || isProgrammaticSlideRef.current) {
      return;
    }
    const idx = Math.max(
      0,
      Math.min(
        PAGER_SLIDES.length - 1,
        Math.round(pager.scrollLeft / pager.clientWidth)
      )
    );
    const nextSlide = PAGER_SLIDES[idx];
    setCurrentSlide((prev) => (prev === nextSlide ? prev : nextSlide));
    const nextTab: StaffTab = nextSlide === 'calendar' ? 'duty' : nextSlide;
    setActiveTab((prev) => (prev === nextTab ? prev : nextTab));
    saveActiveTabToSession(nextTab, isEmbedded);
  };

  useEffect(() => {
    const handleResize = () => {
      const pager = tabPagerRef.current;
      if (!pager || pager.clientWidth <= 0) return;
      const idx = PAGER_SLIDES.indexOf(currentSlide);
      if (idx >= 0) {
        pager.scrollTo({ left: idx * pager.clientWidth, behavior: 'auto' });
      }
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    window.visualViewport?.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
    };
  }, [currentSlide, PAGER_SLIDES]);

  const getScrollTop = () => {
    return slideScrollRefs.current[currentSlide]?.scrollTop || 0;
  };

  useEffect(() => {
    return () => {
      if (pullTimerRef.current !== null) {
        window.clearTimeout(pullTimerRef.current);
      }
      if (programmaticSlideTimerRef.current !== null) {
        window.clearTimeout(programmaticSlideTimerRef.current);
      }
    };
  }, []);

  const triggerPullRefresh = () => {
    setPullPhaseSync('refreshing');
    onResetToCurrentMonth?.();
    setSelectedDateKey(null);
    setConfirmDeleteId(null);
    setExpandedMoneyKey(null);
    setEditingMoneyId(null);
    setLedgerFilter('all');
    setLedgerFormOpen(false);
    setLedgerFeedback(null);
    setQuickMoneyDate(todayKey);
    if (currentSlide === 'expenses' || activeTab === 'expenses') {
      setExpensesResetSeq((n) => n + 1);
    }
    if (currentSlide === 'galla' || activeTab === 'galla') {
      setGallaActiveDate(todayKey);
    }
    if ((slideScrollRefs.current[currentSlide]?.scrollTop || 0) > 4) {
      slideScrollRefs.current[currentSlide]?.scrollTo({ top: 0, behavior: 'auto' });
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
      (target.closest('textarea, select, [role="dialog"]') ||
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

    // Yield immediately to native horizontal tab swipe
    if (dx > 10 && dx > dy) {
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
  const staffSelfToday = !isStaffCloud ? account.selfDays?.[todayKey] : undefined;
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

  const [slipBusy, setSlipBusy] = useState<'print' | 'pdf' | 'share' | 'bt' | null>(null);

  const slipOrgTitle =
    (activeShopName || '').trim() ||
    (prefs.workplace || '').trim() ||
    'Attendance & Payroll';

  const openSalarySlipModal = (targetId: string | number = account.id) => {
    setSlipTargetId(targetId);
    setShareOpen(true);
  };

  const hasMultipleStaffs = allAccounts.length > 1;

  const orderedSlipStaffs = useMemo(() => {
    if (!hasMultipleStaffs) return [account];
    return [
      ...allAccounts.filter((a) => a.id === account.id),
      ...allAccounts.filter((a) => a.id !== account.id),
    ];
  }, [hasMultipleStaffs, allAccounts, account]);

  const slipAccount = useMemo(() => {
    if (!shareOpen || !hasMultipleStaffs) return account;
    return allAccounts.find((a) => a.id === slipTargetId) || account;
  }, [shareOpen, hasMultipleStaffs, allAccounts, slipTargetId, account]);

  const slipCalculation = useMemo(() => {
    if (slipAccount.id === account.id) return calculation;
    return calculateMonthSummary(
      slipAccount,
      year,
      monthIndex,
      upToDate,
      todayKey,
      defaultSalaryRule
    );
  }, [slipAccount, account.id, calculation, year, monthIndex, upToDate, todayKey, defaultSalaryRule]);

  const slipYmKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const slipDailyTa = useMemo(
    () => getMonthDailyTaSummary(slipAccount, slipYmKey, upToDate),
    [slipAccount, slipYmKey, upToDate]
  );
  const slipCommission = useMemo(
    () => getMonthCommissionSummary(slipAccount, slipYmKey, upToDate),
    [slipAccount, slipYmKey, upToDate]
  );
  const slipStatutory = useMemo(
    () =>
      calculateStaffStatutoryPayroll(
        slipCalculation.salary,
        slipCalculation.grossEarned,
        businessProfile,
        slipAccount,
        slipDailyTa.total,
        slipDailyTa.daysCount,
        slipCommission.total,
        slipCommission.daysCount,
        slipCommission.totalSales,
        slipYmKey
      ),
    [slipCalculation, businessProfile, slipAccount, slipDailyTa, slipCommission, slipYmKey]
  );
  const slipNetPayable = slipCalculation.netBalance + slipStatutory.netAdjustment;

  const slipWhatsAppUrl = useMemo(() => {
    const attendanceParts = [
      `${slipCalculation.counts.P} Present`,
      `${slipCalculation.counts.A} Absent`,
    ];
    if (slipCalculation.counts.H > 0) attendanceParts.push(`${slipCalculation.counts.H} Half`);
    if (slipCalculation.counts.L > 0) attendanceParts.push(`${slipCalculation.counts.L} Leave`);
    if (slipCalculation.counts.O > 0) attendanceParts.push(`${slipCalculation.counts.O} Holiday`);

    const lines: string[] = [
      `*SALARY SLIP — ${MONTH_NAMES[monthIndex]} ${year}*`,
      `${slipOrgTitle}`,
      `Name: ${slipAccount.name}${slipAccount.post ? ` (${slipAccount.post})` : ''}`,
      `Period: ${formatDisplayDate(monthStart)} – ${formatDisplayDate(upToDate)}`,
      '',
      `Attendance: ${attendanceParts.join(' · ')} (${slipCalculation.payableDays}d payable)`,
    ];

    if (slipCalculation.salary > 0) {
      lines.push(
        `Monthly Salary: ${formatRs(slipCalculation.salary)} (${formatRs(slipCalculation.perDayRate)}/day)`
      );
    }
    if (Math.round(slipCalculation.openingBalance) !== 0) {
      const openingSign = slipCalculation.openingBalance > 0 ? '+' : '−';
      lines.push(
        `Opening Balance: ${openingSign} ${formatRs(Math.abs(slipCalculation.openingBalance))}`
      );
    }
    if (slipCalculation.grossEarned > 0) {
      lines.push(`This Month Earned: + ${formatRs(slipCalculation.grossEarned)}`);
    }
    if (slipStatutory.taAmount > 0) {
      const taLabel =
        slipStatutory.dailyTaAmount > 0 && slipStatutory.fixedTaAmount > 0
          ? `TA (Monthly + ${slipStatutory.dailyTaDays} Trips)`
          : slipStatutory.dailyTaAmount > 0
            ? `Trip TA (${slipStatutory.dailyTaDays} ${slipStatutory.dailyTaDays === 1 ? 'day' : 'days'})`
            : 'TA (Travel Allowance)';
      lines.push(`${taLabel}: + ${formatRs(slipStatutory.taAmount)}`);
      slipDailyTa.entries.forEach((item) => {
        lines.push(
          `  • ${formatDisplayDate(item.date)}${item.note ? ` (${item.note})` : ''}: ${formatRs(item.amount)}`
        );
      });
    }
    if (slipStatutory.daAmount > 0) {
      lines.push(`DA Allowance: + ${formatRs(slipStatutory.daAmount)}`);
    }
    if (slipStatutory.commissionAmount > 0) {
      const commModeLabel =
        slipCommission.monthlyEntry && slipCommission.entries.length === 0
          ? 'Monthly'
          : slipCommission.monthlyEntry
            ? `Monthly + ${slipStatutory.commissionDays} ${
                slipStatutory.commissionDays === 1 ? 'day' : 'days'
              }`
            : `${slipStatutory.commissionDays} ${
                slipStatutory.commissionDays === 1 ? 'day' : 'days'
              }`;
      const commHeader = `Sales Commission (${commModeLabel}${
        slipStatutory.totalSalesAmount > 0
          ? ` · Sales ${formatRs(slipStatutory.totalSalesAmount)}`
          : ''
      })`;
      lines.push(`${commHeader}: + ${formatRs(slipStatutory.commissionAmount)}`);
      if (slipCommission.monthlyEntry && slipCommission.entries.length > 0) {
        lines.push(
          `  • Monthly Lump Sum${
            slipCommission.monthlyEntry.sales > 0
              ? ` (Sales ${formatRs(slipCommission.monthlyEntry.sales)})`
              : ''
          }${
            slipCommission.monthlyEntry.note
              ? ` · ${slipCommission.monthlyEntry.note}`
              : ''
          }: ${formatRs(slipCommission.monthlyEntry.commission)}`
        );
      }
      slipCommission.entries.forEach((item) => {
        lines.push(
          `  • ${formatDisplayDate(item.date)}${
            item.sales > 0 ? ` (Sales ${formatRs(item.sales)})` : ''
          }${item.note ? ` · ${item.note}` : ''}: ${formatRs(item.amount)}`
        );
      });
    }
    if (slipStatutory.targetBonusAmount > 0) {
      lines.push(
        `Sales Target Bonus (Target ${formatRs(slipStatutory.salesTarget)} Achieved): + ${formatRs(slipStatutory.targetBonusAmount)}`
      );
    }
    if (slipStatutory.festivalBonusAmount > 0) {
      lines.push(
        `${slipStatutory.festivalBonusLabel}: + ${formatRs(slipStatutory.festivalBonusAmount)}`
      );
    }
    if (slipStatutory.totalStatutoryDeductions > 0) {
      lines.push(
        `Statutory Deductions (PF/ESIC/Tax): − ${formatRs(slipStatutory.totalStatutoryDeductions)}`
      );
    }
    if (slipCalculation.totalAdvance > 0) {
      lines.push(`Advance Taken: − ${formatRs(slipCalculation.totalAdvance)}`);
      const slipAdvItems = slipCalculation.monthMoney.filter(
        (m) => m.t === 'adv' && m.d <= upToDate
      );
      slipAdvItems.forEach((m) => {
        const reason = getMoneyEntryNote(slipAccount, m);
        lines.push(`  • ${formatDisplayDate(m.d)}${reason ? ` (${reason})` : ''}: ${formatRs(m.a)}`);
      });
    }
    if (slipCalculation.totalLoanEmi > 0) {
      lines.push(`Big Advance EMI: − ${formatRs(slipCalculation.totalLoanEmi)}`);
    }
    if (slipCalculation.totalPayment > 0) {
      lines.push(`Salary Paid: − ${formatRs(slipCalculation.totalPayment)}`);
    }

    lines.push('');
    lines.push(`*FINAL NET PAYABLE: ${formatRs(slipNetPayable)}*`);
    if (slipCalculation.loanTotalAdded > 0) {
      lines.push(`Big Advance Remaining: ${formatRs(slipCalculation.loanRemaining)}`);
    }

    const encoded = encodeURIComponent(lines.join('\n'));
    const useStaffDirectPhone =
      hasMultipleStaffs && (userType === 'shopkeeper' || slipAccount.id !== account.id);
    let targetPhone = '';
    if (useStaffDirectPhone) {
      const digits = (slipAccount.ph || '').replace(/\D/g, '');
      if (digits.length === 10) targetPhone = `91${digits}`;
      else if (digits.length === 11 && digits.startsWith('0')) targetPhone = `91${digits.slice(1)}`;
      else if (digits.length >= 11 && digits.length <= 15) targetPhone = digits;
    }

    return targetPhone
      ? `https://wa.me/${targetPhone}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
  }, [
    slipAccount,
    slipCalculation,
    slipStatutory,
    slipDailyTa,
    slipCommission,
    slipNetPayable,
    monthIndex,
    year,
    slipOrgTitle,
    monthStart,
    upToDate,
    hasMultipleStaffs,
    userType,
    account.id,
  ]);

  const buildSlipPdf = () => {
    const safeName =
      (slipAccount.name || 'staff')
        .replace(/[^a-z0-9]+/gi, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase() || 'staff';
    const mm = String(monthIndex + 1).padStart(2, '0');
    const fileName = `${safeName}-salary-slip-${mm}-${year}.pdf`;
    const blob = generateSalarySlipPdfBlob({
      account: slipAccount,
      calculation: slipCalculation,
      year,
      monthIndex,
      monthStart,
      upToDate,
      todayKey,
      shopName: activeShopName,
      workplace: prefs.workplace,
      statutory: slipStatutory,
    });
    return { blob, fileName };
  };

  const triggerSlipDownload = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleDownloadSlipPdf = () => {
    setSlipBusy('pdf');
    try {
      const { blob, fileName } = buildSlipPdf();
      triggerSlipDownload(blob, fileName);
      showToast('✓ Salary Slip PDF downloaded');
    } catch {
      showToast('Could not generate PDF');
    } finally {
      setSlipBusy(null);
    }
  };

  const handleSelectPaperSize = (paperSize: PrintPaperSize) => {
    const next = { ...printerConfig, paperSize };
    setPrinterConfig(next);
    savePrinterConfig(next);
  };

  const handleSelectSavedPrinter = (printerId: string) => {
    const next = { ...printerConfig, selectedPrinterId: printerId };
    setPrinterConfig(next);
    savePrinterConfig(next);
    setPrinterHint(null);
  };

  const handleSaveManualPrinter = () => {
    const trimmedName = newPrinterName.trim();
    if (!trimmedName) {
      setPrinterHint('Please enter a printer name (e.g. HP Shop Printer)');
      return;
    }
    const id = `printer-${Date.now()}`;
    const entry: SavedPrinterEntry = {
      id,
      name: trimmedName,
      type: newPrinterType,
      address: newPrinterAddress.trim() || undefined,
    };
    const next: SavedPrinterConfig = {
      ...printerConfig,
      selectedPrinterId: id,
      printers: [entry, ...printerConfig.printers],
    };
    setPrinterConfig(next);
    savePrinterConfig(next);
    setNewPrinterName('');
    setNewPrinterAddress('');
    setPrinterHint(null);
    setAddPrinterOpen(false);
    showToast(`✓ Printer added: ${trimmedName}`);
  };

  const handleRemoveSavedPrinter = (printerId: string) => {
    try {
      btDeviceMapRef.current[printerId]?.gatt?.disconnect();
    } catch {
      // ignore
    }
    delete btDeviceMapRef.current[printerId];
    const remaining = printerConfig.printers.filter((p) => p.id !== printerId);
    const nextSelected =
      printerConfig.selectedPrinterId === printerId
        ? 'system-default'
        : printerConfig.selectedPrinterId;
    const next: SavedPrinterConfig = {
      ...printerConfig,
      selectedPrinterId: nextSelected,
      printers: remaining,
    };
    setPrinterConfig(next);
    savePrinterConfig(next);
    showToast('Printer removed');
  };

  const handleSystemPrint = () => {
    try {
      document.body.classList.add('printing-salary-slip');
      if (printerConfig.paperSize === 'receipt') {
        document.body.classList.add('print-receipt');
      } else {
        document.body.classList.remove('print-receipt');
      }
      const cleanup = () => {
        document.body.classList.remove('printing-salary-slip', 'print-receipt');
      };
      window.addEventListener('afterprint', cleanup, { once: true });
      window.setTimeout(cleanup, 60000);
      window.print();
    } catch {
      document.body.classList.remove('printing-salary-slip', 'print-receipt');
      showToast('Print dialog could not open on this device');
    }
  };

  const handleScanBluetoothPrinter = async () => {
    setPrinterHint(null);
    if (isRunningInIframe() || !isWebBluetoothAvailable()) {
      setPrinterHint(
        'Direct Bluetooth scan works on the live Chrome/installed app (browser preview blocks Bluetooth). Enter your printer name above to save it, or use System Print.'
      );
      return;
    }
    setSlipBusy('bt');
    try {
      const { device, name, id } = await requestBluetoothPrinter();
      const entryId = `bt-${id}`;
      btDeviceMapRef.current[entryId] = device;
      const existing = printerConfig.printers.filter((p) => p.id !== entryId);
      const next: SavedPrinterConfig = {
        ...printerConfig,
        selectedPrinterId: entryId,
        printers: [{ id: entryId, name, type: 'bluetooth' }, ...existing],
      };
      setPrinterConfig(next);
      savePrinterConfig(next);
      setNewPrinterName('');
      setNewPrinterAddress('');
      setAddPrinterOpen(false);
      showToast(`✓ Bluetooth printer connected: ${name}`);
    } catch (err) {
      const errObj = err as Error;
      if (errObj?.name !== 'NotFoundError' && errObj?.name !== 'AbortError') {
        setPrinterHint(
          'Bluetooth scan is blocked by browser permissions here. Enter your printer name above to save it, or tap Print Now.'
        );
      }
    } finally {
      setSlipBusy(null);
    }
  };

  const handlePrintWithSelectedPrinter = async () => {
    const selected = printerConfig.printers.find(
      (p) => p.id === printerConfig.selectedPrinterId
    );
    if (selected?.type === 'bluetooth') {
      const liveDevice = btDeviceMapRef.current[selected.id];
      if (liveDevice) {
        setSlipBusy('bt');
        try {
          const bytes = buildEscPosReceiptBytes({
            account: slipAccount,
            calculation: slipCalculation,
            year,
            monthIndex,
            monthStart,
            upToDate,
            todayKey,
            orgTitle: slipOrgTitle,
          });
          await sendBytesToBluetoothPrinter(liveDevice, bytes);
          showToast(`✓ Printed on ${selected.name}`);
          return;
        } catch (err) {
          const errObj = err as Error;
          if (errObj?.name !== 'NotFoundError' && errObj?.name !== 'AbortError') {
            showToast('Direct Bluetooth print unavailable — opening System Print');
          }
        } finally {
          setSlipBusy(null);
        }
      }
    }
    handleSystemPrint();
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

  const slideContainerClass = isEmbeddedDesktop
    ? 'mx-auto flex w-full max-w-3xl flex-col px-6 pt-4 pb-8'
    : isEmbedded
      ? 'mx-auto flex w-full max-w-lg flex-col px-4 pt-2 pb-4'
      : 'mx-auto flex w-full max-w-lg flex-col px-4 pt-2 pb-[76px]';

  return (
    <div
      onTouchStart={handlePullTouchStart}
      onTouchMove={handlePullTouchMove}
      onTouchEnd={handlePullTouchEnd}
      onTouchCancel={handlePullTouchEnd}
      className={`${
        isEmbedded
          ? `relative flex h-full w-full overflow-hidden ${isEmbeddedDesktop ? 'flex-row' : 'flex-col'}`
          : 'fixed inset-0 flex flex-col overflow-hidden'
      } bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100`}
    >
      {/* Desktop Left Sidebar (shown in Developer Desktop Staff Preview) */}
      {isEmbeddedDesktop && (
        <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 p-4 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <Avatar account={account} index={accountIndex} size="md" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                  {account.name}
                </div>
                <div className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {account.post || 'Staff Member'}
                </div>
              </div>
            </div>
            {activeShopName && (
              <div className="mt-2.5 truncate rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800/80 dark:text-slate-300">
                {activeShopName}
              </div>
            )}
          </div>

          <nav className="flex-1 space-y-1 p-3" aria-label="Desktop staff navigation">
            {(
              [
                ...(showSeparateGalla
                  ? ([['galla', 'Cash Galla', Banknote]] as Array<
                      [PagerSlide, string, React.ComponentType<{ className?: string }>]
                    >)
                  : []),
                ['duty', activeDomain.tabs.duty, CalendarDays],
                ['calendar', 'Monthly Calendar', CalendarDays],
                ['salary', activeDomain.tabs.salary, IndianRupee],
                ['ledger', activeDomain.tabs.ledger, Clock],
                ['expenses', 'Expenses', Wallet],
                ['profile', activeDomain.tabs.profile, UserCircle2],
              ] as Array<[PagerSlide, string, React.ComponentType<{ className?: string }>]>
            ).map(([slideKey, label, Icon]) => {
              const isSelected = currentSlide === slideKey;
              const isGallaNav = slideKey === 'galla';
              return (
                <button
                  key={slideKey}
                  type="button"
                  onClick={() => goToSlide(slideKey, true)}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition-colors ${
                    isSelected
                      ? isGallaNav
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : `${activeDomain.theme.accentSoftBg} ${activeDomain.theme.accentSoftText}`
                      : isGallaNav
                        ? 'text-emerald-700 hover:bg-emerald-50/70 dark:text-emerald-300 dark:hover:bg-emerald-950/40'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Compact Live Monthly Summary in Desktop Sidebar */}
          <div className="border-t border-slate-100 p-3.5 dark:border-slate-800">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {MONTH_NAMES[monthIndex]} {year}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-emerald-50 px-2.5 py-1.5 dark:bg-emerald-950/40">
                <div className="font-mono-num text-sm font-extrabold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {calculation.counts.P}P
                </div>
                <div className="text-[10px] text-emerald-700/80 dark:text-emerald-300/80">
                  Present
                </div>
              </div>
              <div className="rounded-lg bg-rose-50 px-2.5 py-1.5 dark:bg-rose-950/40">
                <div className="font-mono-num text-sm font-extrabold text-rose-600 tabular-nums dark:text-rose-400">
                  {calculation.counts.A}A
                </div>
                <div className="text-[10px] text-rose-700/80 dark:text-rose-300/80">
                  Absent
                </div>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs font-bold">
              <span className="text-slate-500 dark:text-slate-400">Balance</span>
              <span className="font-mono-num text-slate-900 tabular-nums dark:text-white">
                {formatRs(calculation.netBalance)}
              </span>
            </div>
          </div>
        </aside>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      {/* Clean Single-Row Top Header */}
      <header
        className={`${isEmbedded ? '' : 'pt-safe'} z-30 shrink-0 border-b bg-white/95 backdrop-blur-md dark:bg-slate-900/95 ${activeDomain.theme.headerBorder}`}
      >
        <div
          className={`mx-auto flex h-13 items-center justify-between gap-3 ${
            isEmbeddedDesktop ? 'max-w-3xl px-6' : 'max-w-lg px-4'
          }`}
        >
          {onSwitchBusiness ? (
            <button
              type="button"
              onClick={onSwitchBusiness}
              title="Switch Business or Staff Shop"
              className="touch-manipulation inline-flex min-w-0 max-w-[175px] items-center gap-1 rounded-xl px-1.5 py-1 text-left transition-colors hover:bg-slate-100 active:scale-[0.98] dark:hover:bg-slate-800"
            >
              <span className="font-display truncate text-[16.5px] font-bold tracking-tight text-slate-900 dark:text-white">
                {activeShopName || activeDomain.brandTitle}
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
            </button>
          ) : (
            <span className="font-display shrink-0 whitespace-nowrap text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              {activeShopName || activeDomain.brandTitle}
            </span>
          )}

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (!canCreateAccount && !isShopkeeperMulti) {
                  goToTab('profile', true);
                } else {
                  onOpenAccountList();
                }
              }}
              title={
                showShopAllStaff
                  ? `Viewing ${activeDomain.allEntitiesLabel} — tap to switch`
                  : canCreateAccount || isShopkeeperMulti
                    ? `Switch ${activeDomain.entitySingular.toLowerCase()} or ${activeDomain.allEntitiesLabel}`
                    : 'View profile'
              }
              className={`touch-manipulation inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-2 py-1 text-xs font-semibold transition-colors ${
                showShopAllStaff
                  ? `${activeDomain.theme.accentSoftBorder} ${activeDomain.theme.accentSoftBg} ${activeDomain.theme.accentSoftText}`
                  : 'border-slate-200/90 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {showShopAllStaff ? (
                <>
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${activeDomain.theme.iconBg}`}
                  >
                    <Users className="h-3.5 w-3.5" />
                  </span>
                  <span className="max-w-[96px] truncate sm:max-w-[130px]">
                    {activeDomain.allEntitiesLabel} ({shopStaffList.length})
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75" />
                </>
              ) : (
                <>
                  <Avatar account={account} index={accountIndex} size="sm" />
                  <span className="max-w-[84px] truncate sm:max-w-[120px]">
                    {account.name}
                  </span>
                  {(canCreateAccount || isShopkeeperMulti) && (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  )}
                </>
              )}
            </button>

            {canCreateAccount && (
              <button
                type="button"
                onClick={onOpenCreateAccount}
                aria-label={activeDomain.addEntityLabel}
                title={activeDomain.addEntityLabel}
                className={`touch-manipulation inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${activeDomain.theme.accentSoftBorder} ${activeDomain.theme.accentSoftBg} ${activeDomain.theme.accentSoftText}`}
              >
                <UserPlus className="h-4 w-4" />
              </button>
            )}

            {!isEmbedded && onOpenStaffLiveView && userType === 'shopkeeper' && cloudRole !== 'staff' && (
              <button
                type="button"
                onClick={() =>
                  onOpenStaffLiveView(shopViewMode === 'single' ? account.id : undefined)
                }
                aria-label="Staff Live View (Mobile & Desktop)"
                title="Staff Live View (Mobile & Desktop)"
                className="touch-manipulation inline-flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200/90 bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
              >
                <MonitorSmartphone className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setInstallShareOpen(true)}
              aria-label="Share or Install App"
              title="Share & Install App"
              className="touch-manipulation inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Share2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="touch-manipulation inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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

      {/* Native 4-Tab Horizontal Scroll-Snap ViewPager (Attendance ↔ Salary ↔ Transactions ↔ Profile) */}
      <main
        ref={tabPagerRef}
        onScroll={handleTabPagerScroll}
        onTouchStart={() => {
          isProgrammaticSlideRef.current = false;
        }}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {/* SLIDE 0: CALENDAR (Swipe right from Attendance to open smoothly) */}
        <div
          ref={(el) => {
            slideScrollRefs.current.calendar = el;
          }}
          className="h-full w-full shrink-0 snap-start snap-always overflow-y-auto overscroll-y-contain"
        >
          <div className={slideContainerClass}>
            {dataLockBanner}
            {isShopkeeperMulti && shopViewMode === 'single' && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setShopViewMode('all')}
                  className={`touch-manipulation inline-flex items-center gap-1 text-xs font-bold hover:underline ${activeDomain.theme.accentText}`}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>{activeDomain.copy.calendarTitle}</span>
                </button>
                <span className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {account.name}
                </span>
              </div>
            )}
            {showShopAllStaff ? (
              <ShopkeeperCalendarOverview
                accounts={allAccounts}
                activeShopName={activeShopName}
                year={year}
                monthIndex={monthIndex}
                todayKey={todayKey}
                upToDate={upToDate}
                defaultSalaryRule={defaultSalaryRule}
                businessProfile={businessProfile}
                domain={activeDomain}
                readOnlyAttendance={readOnlyAttendance}
                canCreateAccount={canCreateAccount}
                onPrevMonth={onPrevMonth}
                onNextMonth={onNextMonth}
                onOpenMonthPicker={() => openJumpPicker('month')}
                onOpenYearPicker={() => openJumpPicker('year')}
                onResetToCurrentMonth={onResetToCurrentMonth}
                onOpenSummary={() => goToSlide('duty', true)}
                onSelectStaff={handleDrillIntoStaff}
                onOpenCreateAccount={onOpenCreateAccount}
                onOpenStaffSlip={handleOpenStaffSalarySlip}
                onMarkStaffDate={onMarkStaffDateStatus}
                onMarkAllPresent={onMarkAllStaffPresent}
                onToast={showToast}
              />
            ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => openSalarySlipModal()}
                  className="touch-manipulation inline-flex items-center gap-1.5 rounded-xl border border-emerald-200/90 bg-emerald-50/80 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100/80 active:scale-[0.98] dark:border-emerald-900/70 dark:bg-emerald-950/45 dark:text-emerald-300"
                >
                  <Share2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>WhatsApp Salary</span>
                </button>

                <button
                  type="button"
                  onClick={() => goToSlide('duty', true)}
                  className="touch-manipulation inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 active:scale-[0.98] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span>Summary</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>

              <section
                id="attendance-calendar-card"
                className="scroll-mt-16 rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={onPrevMonth}
                    className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openJumpPicker('month')}
                        className="font-display inline-flex items-center gap-0.5 text-[15px] font-bold text-slate-900 transition-colors hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                      >
                        <span>{MONTH_NAMES[monthIndex]}</span>
                        <span className="text-[11px] opacity-60">▾</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openJumpPicker('year')}
                        className="font-mono-num inline-flex items-center gap-0.5 text-[15px] font-bold text-slate-700 transition-colors hover:text-indigo-600 dark:text-slate-200 dark:hover:text-indigo-400"
                      >
                        <span>{year}</span>
                        <span className="text-[11px] opacity-60">▾</span>
                      </button>
                      {onResetToCurrentMonth &&
                        (year !== todayYearNum || monthIndex !== todayMonthIdx) && (
                          <button
                            type="button"
                            onClick={onResetToCurrentMonth}
                            className="ml-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            Today
                          </button>
                        )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-mono-num font-semibold text-emerald-600 dark:text-emerald-400">
                        {calculation.counts.P} Present
                      </span>
                      {calculation.counts.A > 0 && (
                        <>
                          {' · '}
                          <span className="font-mono-num font-semibold text-red-600 dark:text-red-400">
                            {calculation.counts.A} Absent
                          </span>
                        </>
                      )}
                      {calculation.counts.L > 0 && (
                        <>
                          {' · '}
                          <span className="font-mono-num font-semibold text-amber-600 dark:text-amber-400">
                            {calculation.counts.L} Leave
                          </span>
                        </>
                      )}
                      {calculation.counts.H > 0 && (
                        <>
                          {' · '}
                          <span className="font-mono-num font-semibold text-violet-600 dark:text-violet-400">
                            {calculation.counts.H} Half
                          </span>
                        </>
                      )}
                      {' · '}Tap any date to edit
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={onNextMonth}
                    className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-2.5 grid grid-cols-7 gap-1 sm:gap-1.5">
                  {WEEKDAYS.map((w, i) => (
                    <div
                      key={w}
                      className={`py-0.5 text-center text-[11px] font-semibold ${
                        i === 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {w}
                    </div>
                  ))}
                </div>

                <div className="mt-1 grid grid-cols-7 gap-1.5 sm:gap-2">
                  {calendarCells.map((cell, idx) => {
                    if (!cell) return <div key={`e-${idx}`} className="h-[46px] sm:h-auto sm:aspect-square" />;
                    const hasOfficial = Boolean(account.days[cell.key]?.s);
                    const selfStatus = account.selfDays?.[cell.key]?.s || '';
                    const status: AttendanceStatus = hasOfficial
                      ? account.days[cell.key].s
                      : selfStatus || getEffectiveStatus(account, cell.key, cell.dow);
                    const isToday = cell.key === todayKey;
                    const hasMoney = hasMoneyOnDate(account, cell.key);
                    const dayTa = Math.max(
                      0,
                      Math.round(
                        Number(
                          account.days[cell.key]?.ta ||
                            account.selfDays?.[cell.key]?.ta ||
                            0
                        )
                      )
                    );
                    const dayComm = Math.max(
                      0,
                      Math.round(
                        (Number(
                          account.days[cell.key]?.comm ||
                            account.selfDays?.[cell.key]?.comm ||
                            0
                        ) || 0) * 100
                      ) / 100
                    );
                    const holiday = getHolidayName(cell.key);
                    const isMismatched = Boolean(mismatchedDates?.has(cell.key));

                    const styleClass = isMismatched
                      ? 'bg-red-50 border-2 border-red-600 text-red-900 hover:bg-red-100 dark:bg-red-950/60 dark:border-red-500 dark:text-red-100'
                      : status
                        ? TILE_STYLES[status]
                        : 'bg-slate-50/80 border-slate-200/80 text-slate-800 hover:bg-slate-100 dark:bg-slate-800/60 dark:border-slate-700/80 dark:text-slate-100';

                    return (
                      <button
                        key={cell.key}
                        type="button"
                        title={
                          isMismatched
                            ? 'Data mismatch — tap to send review request'
                            : dayComm > 0
                              ? `Sales Commission ₹${dayComm}${account.days[cell.key]?.commNote ? ` · ${account.days[cell.key]?.commNote}` : ''}`
                              : dayTa > 0
                                ? `Trip TA ₹${dayTa}${account.days[cell.key]?.taNote ? ` · ${account.days[cell.key]?.taNote}` : ''}`
                                : holiday || undefined
                        }
                        onClick={() => {
                          setSelectedMoneyField(null);
                          setSelectedDateKey(cell.key);
                        }}
                        className={`touch-manipulation relative flex h-[46px] flex-col items-center justify-center rounded-xl border p-0.5 transition-all active:scale-95 sm:h-auto sm:aspect-square sm:min-h-[48px] sm:p-1 ${styleClass} ${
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
                            className={`absolute top-0.5 right-1 font-mono-num text-[9px] font-bold sm:text-[10px] ${
                              status && status !== 'O'
                                ? 'text-white/95'
                                : 'text-indigo-600 dark:text-indigo-400'
                            }`}
                          >
                            ₹
                          </span>
                        )}
                        {!isMismatched && dayTa > 0 && (
                          <span
                            aria-label={`Trip TA ₹${dayTa}`}
                            className={`absolute top-0.5 left-0.5 rounded px-1 text-[7.5px] font-black leading-tight sm:text-[8px] ${
                              status && status !== 'O'
                                ? 'bg-amber-300/95 text-amber-950'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-900/70 dark:text-amber-200'
                            }`}
                          >
                            TA
                          </span>
                        )}
                        {!isMismatched && dayComm > 0 && (
                          <span
                            aria-label={`Commission ₹${dayComm}`}
                            className={`absolute bottom-0.5 right-0.5 rounded px-1 text-[7.5px] font-black leading-tight sm:text-[8px] ${
                              status && status !== 'O'
                                ? 'bg-teal-200/95 text-teal-950'
                                : 'bg-teal-100 text-teal-800 dark:bg-teal-900/70 dark:text-teal-200'
                            }`}
                          >
                            %
                          </span>
                        )}
                        <span className="font-mono-num text-xs font-semibold leading-none sm:text-sm">
                          {cell.day}
                        </span>
                        <span className="mt-1 text-[9.5px] font-bold leading-none sm:text-[10.5px]">
                          {isMismatched ? '❌' : status === 'O' ? 'OFF' : status || '·'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Clean Legend */}
                <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <span>P Present</span>
                  <span aria-hidden="true">·</span>
                  <span>H Half</span>
                  <span aria-hidden="true">·</span>
                  <span>L Leave</span>
                  <span aria-hidden="true">·</span>
                  <span>A Absent</span>
                  <span aria-hidden="true">·</span>
                  <span>OFF Holiday</span>
                  <span aria-hidden="true">·</span>
                  <span>₹ Cash</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                    TA Trip
                  </span>
                </div>
              </section>
            </div>
            )}
            {!isEmbedded && currentSlide === 'calendar' && (
              <div className="mt-3">
                <AdBanner variant="banner" format="horizontal" />
              </div>
            )}
          </div>
        </div>

        {/* RETAIL HOME SCREEN SLIDE (Opens immediately on app launch ONLY for Retailers) */}
        {showSeparateGalla && onSaveCashCounterDay && (
          <div
            ref={(el) => {
              slideScrollRefs.current.galla = el;
            }}
            className="h-full w-full shrink-0 snap-start snap-always overflow-y-auto overscroll-y-contain"
          >
            <div className={slideContainerClass}>
              {dataLockBanner}
              <RetailHomeGallaScreen
                accounts={allAccounts}
                shopExpenses={shopExpenses}
                cashCounterRecords={cashCounterRecords}
                activeShopName={activeShopName}
                tradeTypeLabel={shopTradeTypeLabel}
                year={year}
                monthIndex={monthIndex}
                todayKey={todayKey}
                upToDate={upToDate}
                gallaActiveDate={gallaActiveDate}
                onChangeGallaActiveDate={setGallaActiveDate}
                defaultSalaryRule={defaultSalaryRule}
                businessProfile={businessProfile}
                readOnlyFinance={readOnlyFinance}
                onSaveCashCounterDay={onSaveCashCounterDay}
                onSaveStaffCommission={onSaveStaffCommission}
                onSaveStaffMonthlyCommission={onSaveStaffMonthlyCommission}
                onSaveStaffTargetBonus={onSaveStaffTargetBonus}
                onOpenAttendance={() => goToTab('duty', true)}
                onToast={showToast}
              />
            </div>
          </div>
        )}

        {/* SLIDE 1: ATTENDANCE */}
        <div
          ref={(el) => {
            slideScrollRefs.current.duty = el;
          }}
          className="h-full w-full shrink-0 snap-start snap-always overflow-y-auto overscroll-y-contain"
        >
          <div className={slideContainerClass}>
            {dataLockBanner}
            {isShopkeeperMulti && shopViewMode === 'single' && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setShopViewMode('all')}
                  className={`touch-manipulation inline-flex items-center gap-1 text-xs font-bold hover:underline ${activeDomain.theme.accentText}`}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>{activeDomain.allEntitiesLabel} Overview</span>
                </button>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {account.name}
                  </span>
                  {!isEmbedded && onOpenStaffLiveView && (
                    <button
                      type="button"
                      onClick={() => onOpenStaffLiveView(account.id)}
                      className="touch-manipulation inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                    >
                      <MonitorSmartphone className="h-3 w-3" />
                      <span>Live View</span>
                    </button>
                  )}
                </div>
              </div>
            )}
            {showShopAllStaff ? (
              <ShopkeeperAttendanceOverview
                accounts={allAccounts}
                activeShopName={activeShopName}
                year={year}
                monthIndex={monthIndex}
                todayKey={todayKey}
                upToDate={upToDate}
                defaultSalaryRule={defaultSalaryRule}
                businessProfile={businessProfile}
                domain={activeDomain}
                isRetailShop={isRetailShop}
                shopTradeTypeLabel={shopTradeTypeLabel}
                cashCounterRecords={cashCounterRecords}
                shopExpenses={shopExpenses}
                onOpenCashGalla={
                  showSeparateGalla ? () => goToTab('galla', true) : undefined
                }
                readOnlyAttendance={readOnlyAttendance}
                readOnlyFinance={readOnlyFinance}
                canCreateAccount={canCreateAccount}
                onPrevMonth={onPrevMonth}
                onNextMonth={onNextMonth}
                onOpenMonthPicker={() => openJumpPicker('month')}
                onOpenCalendar={() => goToSlide('calendar', true)}
                onSelectStaff={handleDrillIntoStaff}
                onInspectStaff={!isEmbedded ? onOpenStaffLiveView : undefined}
                onOpenCreateAccount={onOpenCreateAccount}
                onOpenStaffSlip={handleOpenStaffSalarySlip}
                onMarkStaffToday={onMarkStaffTodayStatus}
                onMarkAllPresent={onMarkAllStaffPresent}
                onAddStaffLedgerEntry={onAddStaffLedgerEntry}
                onSaveStaffCommission={onSaveStaffCommission}
                onSaveStaffMonthlyCommission={onSaveStaffMonthlyCommission}
                onSaveStaffTargetBonus={onSaveStaffTargetBonus}
                onToast={showToast}
              />
            ) : (() => {
          const todayDisabledForStaff =
            isStaffCloud && (isStaffSystemLocked || isTodayLockedForStaff);
          const todayWeekdayShort = new Date(
            todayYearNum,
            todayMonthIdx,
            todayDayNum
          ).toLocaleDateString('en-US', { weekday: 'short' });
          const todayStatusCode = todayRecord?.s || '';
          const todayStatusText = todayStatusCode
            ? STATUS_META[todayStatusCode].label
            : 'Not Marked';
          const todayStatusColorClass =
            todayStatusCode === 'P'
              ? 'text-emerald-600 dark:text-emerald-400'
              : todayStatusCode === 'A'
                ? 'text-red-600 dark:text-red-400'
                : todayStatusCode === 'L'
                  ? 'text-amber-600 dark:text-amber-400'
                  : todayStatusCode === 'H'
                    ? 'text-violet-600 dark:text-violet-400'
                    : 'text-slate-400 dark:text-slate-500';
          const hasOpeningBalance = Math.round(calculation.openingBalance) !== 0;

          const dutyHeroCard = (
            <section className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900">
              {/* Compact Single-Line Date, Status, Calendar & Salary Slip Header */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDateKey(todayKey)}
                  className="touch-manipulation flex min-w-0 items-center gap-1 text-left transition-opacity hover:opacity-80"
                >
                  <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    {todayWeekdayShort}, {todayDayNum} {MONTH_NAMES[todayMonthIdx].slice(0, 3)}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                    ·
                  </span>
                  <span className={`truncate text-xs font-semibold ${todayStatusColorClass}`}>
                    {todayRecord?.inTime
                      ? `${todayStatusText} ${todayRecord.inTime}`
                      : todayStatusText}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={openCalendarView}
                  className="touch-manipulation inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <CalendarDays className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                  <span>Calendar</span>
                </button>
              </div>

              {/* Staff Cloud Punch Info (only if staff punched separately) */}
              {(staffSelfToday?.inTime || staffSelfToday?.outTime) && (() => {
                const ownerInMin = parseTimeToMinutes(todayRecord?.inTime);
                const staffInMin = parseTimeToMinutes(staffSelfToday?.inTime);
                const diffMins =
                  ownerInMin !== null && staffInMin !== null
                    ? Math.abs(ownerInMin - staffInMin)
                    : 0;
                const diffLabel =
                  diffMins >= 60
                    ? `${Math.floor(diffMins / 60)}h ${diffMins % 60}m`
                    : `${diffMins}m`;

                return (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-2.5 py-1.5 text-[11px] dark:border-indigo-900/70 dark:bg-indigo-950/35">
                    <span className="flex items-center gap-1.5 text-indigo-900 dark:text-indigo-200">
                      <Clock className="h-3 w-3 shrink-0 text-indigo-600 dark:text-indigo-400" />
                      <span className="font-semibold">Staff Punch:</span>
                      <span className="font-mono-num font-bold">
                        {staffSelfToday.inTime ? `In ${staffSelfToday.inTime}` : 'Marked'}
                      </span>
                      {diffMins >= 15 && (
                        <span className="rounded bg-amber-100 px-1 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                          ±{diffLabel}
                        </span>
                      )}
                    </span>
                    <span className="font-mono-num font-semibold text-indigo-700 dark:text-indigo-300">
                      {staffSelfToday.outTime ? `Out ${staffSelfToday.outTime}` : 'On duty'}
                    </span>
                  </div>
                );
              })()}

              {todayDisabledForStaff && (
                <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-700 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-300">
                  {isStaffSystemLocked
                    ? '🔒 System locked — resolve the data mismatch above before marking further entries.'
                    : '🔒 Today is locked — only your employer can edit this record.'}
                </div>
              )}

              {/* Compact Primary Duty Action Row */}
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={
                    todayDisabledForStaff ||
                    Boolean(readOnlyAttendance && !isStaffCloud)
                  }
                  onClick={() => {
                    onMarkTodayPresent();
                    showToast('Marked Present for today');
                  }}
                  className={`touch-manipulation flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-[13px] font-semibold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${
                    isTodayPresent
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'bg-emerald-600 text-white shadow-xs shadow-emerald-600/15 hover:bg-emerald-700'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{isTodayPresent ? 'Present ✓' : 'Mark Present'}</span>
                </button>

                {userType !== 'staff' &&
                cloudRole !== 'staff' &&
                account.roleLabel === 'owner' ? (
                  <button
                    type="button"
                    disabled={
                      todayDisabledForStaff ||
                      Boolean(readOnlyAttendance && !isStaffCloud)
                    }
                    onClick={() => {
                      onQuickTodayStatus('A');
                      showToast('Marked Absent for today');
                    }}
                    className={`touch-manipulation flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-[13px] font-semibold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${
                      todayRecord?.s === 'A'
                        ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300'
                        : 'border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <X className="h-4 w-4 shrink-0 text-red-500" />
                    <span>{todayRecord?.s === 'A' ? 'Absent ✓' : 'Mark Absent'}</span>
                  </button>
                ) : (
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
                    className={`touch-manipulation flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-[13px] font-semibold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${
                      isTodayPresent && !hasPunchedOut
                        ? 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100'
                        : 'border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <LogOut className="h-3.5 w-3.5 shrink-0 opacity-80" />
                    <span>{hasPunchedOut ? `Out ${todayRecord?.outTime}` : 'Punch Out'}</span>
                  </button>
                )}
              </div>

              {/* Quick Commission + WhatsApp Salary Row */}
              <div className="mt-2 grid grid-cols-2 gap-2">
                {!readOnlyFinance && !todayDisabledForStaff ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMoneyField('comm');
                      setSelectedDateKey(todayKey);
                    }}
                    className="touch-manipulation flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-teal-200/90 bg-teal-50/80 px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100/80 active:scale-[0.99] dark:border-teal-900/70 dark:bg-teal-950/45 dark:text-teal-300 dark:hover:bg-teal-950/70"
                  >
                    <BadgePercent className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                    <span className="truncate">
                      {(todayRecord?.comm || 0) > 0
                        ? `Comm ₹${todayRecord?.comm}`
                        : '+ Commission'}
                    </span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => openSalarySlipModal()}
                  className={`touch-manipulation flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200/90 bg-emerald-50/75 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100/80 active:scale-[0.99] dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70 ${
                    readOnlyFinance || todayDisabledForStaff ? 'col-span-2' : ''
                  }`}
                >
                  <Share2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="truncate">WhatsApp Salary</span>
                </button>
              </div>
            </section>
          );

          const singleYmKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
          const singleDailyTa = getMonthDailyTaSummary(
            account,
            singleYmKey,
            upToDate
          );
          const singleComm = getMonthCommissionSummary(
            account,
            singleYmKey,
            upToDate
          );
          const singleStatutory = calculateStaffStatutoryPayroll(
            calculation.salary,
            calculation.grossEarned,
            userType === 'shopkeeper' && cloudRole !== 'staff'
              ? businessProfile
              : null,
            account,
            singleDailyTa.total,
            singleDailyTa.daysCount,
            singleComm.total,
            singleComm.daysCount,
            singleComm.totalSales,
            singleYmKey
          );
          const singleAdjustedNetBalance =
            calculation.netBalance + singleStatutory.netAdjustment;

          const earningsCard = (
            <section className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => goToTab('salary', true)}
                className="touch-manipulation -mx-1.5 -mt-1 block w-[calc(100%+0.75rem)] rounded-xl px-1.5 py-1 text-left transition-colors hover:bg-slate-50/80 active:scale-[0.99] dark:hover:bg-slate-800/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                    {MONTH_NAMES[monthIndex]}{' '}
                    <span className="font-mono-num">{year}</span>
                  </span>
                  {calculation.salary > 0 && (
                    <span className="font-mono-num text-[11px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                      {formatRs(calculation.perDayRate)} / day
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex flex-col items-center text-center">
                  <div
                    className={`font-mono-num text-[36px] leading-none font-extrabold tracking-tight tabular-nums ${
                      singleAdjustedNetBalance < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {formatRs(singleAdjustedNetBalance)}
                  </div>
                  {(singleStatutory.commissionAmount > 0 ||
                    singleStatutory.totalBonusAmount > 0) && (
                    <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
                      {singleStatutory.commissionAmount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 font-mono-num text-[11px] font-bold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                          Sales Comm +
                          {formatRs(singleStatutory.commissionAmount)}
                        </span>
                      )}
                      {singleStatutory.totalBonusAmount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-mono-num text-[11px] font-bold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                          Bonus +{formatRs(singleStatutory.totalBonusAmount)}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {calculation.salary > 0 ? (
                      <>
                        <span className="whitespace-nowrap">
                          {calculation.netBalance < 0
                            ? 'Extra advance taken'
                            : calculation.todayExcludedUnmarked
                              ? 'Net payable (excl. today)'
                              : `Net payable up to ${formatDisplayDate(upToDate)}`}
                        </span>
                        {hasOpeningBalance && (
                          <span className="font-mono-num whitespace-nowrap font-semibold text-slate-600 tabular-nums dark:text-slate-300">
                            · Opening{' '}
                            {calculation.openingBalance > 0
                              ? `+${formatRs(calculation.openingBalance)}`
                              : formatRs(calculation.openingBalance)}
                          </span>
                        )}
                      </>
                    ) : (
                      <span>Tap to set monthly salary</span>
                    )}
                  </div>
                </div>
              </button>

              {/* Structured 3-Column Metrics Grid */}
              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center dark:border-slate-800">
                <button
                  type="button"
                  onClick={openCalendarView}
                  className="touch-manipulation flex flex-col items-center justify-center rounded-xl border border-emerald-100/90 bg-emerald-50/50 px-2 py-2.5 transition-colors hover:bg-emerald-50 active:scale-[0.98] dark:border-emerald-900/40 dark:bg-emerald-950/25 dark:hover:bg-emerald-950/40"
                >
                  <span className="font-mono-num text-xl leading-none font-extrabold tracking-tight text-emerald-700 tabular-nums dark:text-emerald-400">
                    {calculation.counts.P}
                    {calculation.counts.O > 0 ? `+${calculation.counts.O}` : ''}
                  </span>
                  <span className="mt-1.5 text-[11px] leading-tight font-semibold text-slate-600 dark:text-slate-400">
                    {calculation.counts.O > 0 ? 'Present + Off' : 'Present'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={openCalendarView}
                  className="touch-manipulation flex flex-col items-center justify-center rounded-xl border border-amber-100/90 bg-amber-50/50 px-2 py-2.5 transition-colors hover:bg-amber-50 active:scale-[0.98] dark:border-amber-900/40 dark:bg-amber-950/25 dark:hover:bg-amber-950/40"
                >
                  <span className="font-mono-num text-xl leading-none font-extrabold tracking-tight text-amber-700 tabular-nums dark:text-amber-400">
                    {calculation.counts.H + calculation.counts.L + calculation.counts.A}
                  </span>
                  <span className="mt-1.5 text-[11px] leading-tight font-semibold text-slate-600 dark:text-slate-400">
                    Absent / Leave
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    pendingLedgerFilterRef.current = 'adv';
                    goToTab('ledger', true);
                  }}
                  className="touch-manipulation flex flex-col items-center justify-center rounded-xl border border-rose-100/90 bg-rose-50/50 px-2 py-2.5 transition-colors hover:bg-rose-50 active:scale-[0.98] dark:border-rose-900/40 dark:bg-rose-950/25 dark:hover:bg-rose-950/40"
                >
                  <span
                    className={`font-mono-num leading-none font-extrabold tracking-tight text-rose-600 tabular-nums dark:text-rose-400 ${
                      calculation.totalAdvance >= 100000 ? 'text-base' : 'text-xl'
                    }`}
                  >
                    {formatRs(calculation.totalAdvance)}
                  </span>
                  <span className="mt-1.5 text-[11px] leading-tight font-semibold text-slate-600 dark:text-slate-400">
                    Advance
                  </span>
                </button>
              </div>

              {calculation.loanRemaining > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenLoanAccount?.()}
                  className="touch-manipulation mt-2 flex w-full items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/60 px-3 py-1.5 text-left transition-colors hover:bg-amber-50 active:scale-[0.99] dark:border-amber-900/50 dark:bg-amber-950/30 dark:hover:bg-amber-950/50"
                >
                  <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                    <Wallet className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span className="truncate">Big Advance</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1 font-mono-num text-xs font-extrabold text-amber-900 tabular-nums dark:text-amber-200">
                    <span>{formatRs(calculation.loanRemaining)}</span>
                    {onOpenLoanAccount && (
                      <ChevronRight className="h-3.5 w-3.5 text-amber-600/80 dark:text-amber-400/80" />
                    )}
                  </span>
                </button>
              )}
            </section>
          );

          return (
            <div className="space-y-2.5">
              {dutyHeroCard}
              {earningsCard}
            </div>
          );
        })()}
            {!isEmbedded && currentSlide === 'duty' && (
              <div className="mt-3">
                <AdBanner variant="banner" format="horizontal" />
              </div>
            )}
          </div>
        </div>

        {/* SLIDE 2: SALARY */}
        <div
          ref={(el) => {
            slideScrollRefs.current.salary = el;
          }}
          className="h-full w-full shrink-0 snap-start snap-always overflow-y-auto overscroll-y-contain"
        >
          <div className={slideContainerClass}>
            {dataLockBanner}
            {isShopkeeperMulti && shopViewMode === 'single' && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setShopViewMode('all')}
                  className={`touch-manipulation inline-flex items-center gap-1 text-xs font-bold hover:underline ${activeDomain.theme.accentText}`}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>
                    {activeDomain.allEntitiesLabel} {activeDomain.tabs.salary}
                  </span>
                </button>
                <span className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {account.name}
                </span>
              </div>
            )}
            {showShopAllStaff ? (
              <ShopkeeperSalaryOverview
                accounts={allAccounts}
                activeShopName={activeShopName}
                year={year}
                monthIndex={monthIndex}
                todayKey={todayKey}
                upToDate={upToDate}
                defaultSalaryRule={defaultSalaryRule}
                businessProfile={businessProfile}
                domain={activeDomain}
                isRetailShop={isRetailShop}
                shopTradeTypeLabel={shopTradeTypeLabel}
                readOnlyAttendance={readOnlyAttendance}
                readOnlyFinance={readOnlyFinance}
                canCreateAccount={canCreateAccount}
                onPrevMonth={onPrevMonth}
                onNextMonth={onNextMonth}
                onOpenMonthPicker={() => openJumpPicker('month')}
                onSelectStaff={handleDrillIntoStaff}
                onOpenCreateAccount={onOpenCreateAccount}
                onOpenStaffSlip={handleOpenStaffSalarySlip}
                onAddStaffLedgerEntry={onAddStaffLedgerEntry}
                onSaveStaffCommission={onSaveStaffCommission}
                onSaveStaffMonthlyCommission={onSaveStaffMonthlyCommission}
                onSaveStaffTargetBonus={onSaveStaffTargetBonus}
                onChangeShopSalaryRule={
                  !readOnlyFinance
                    ? (rule) =>
                        onChangeSalaryRule(rule, {
                          setAsDefault: true,
                          applyToAllStaff: true,
                        })
                    : undefined
                }
                onToast={showToast}
              />
            ) : (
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
                businessProfile={
                  userType === 'shopkeeper' && cloudRole !== 'staff'
                    ? businessProfile
                    : null
                }
                domain={activeDomain}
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
                onShareLedger={() => openSalarySlipModal()}
                onOpenLoanAccount={onOpenLoanAccount}
                onOpenTransactions={(filter) => {
                  pendingLedgerFilterRef.current = filter;
                  goToTab('ledger', true);
                }}
                onJumpToMonthYear={onJumpToMonthYear}
                onEditStaffAllowances={
                  userType === 'shopkeeper' &&
                  cloudRole !== 'staff' &&
                  !readOnlyFinance
                    ? () => {
                        setProfileEditSegment('rules');
                        setProfileEditOpen(true);
                      }
                    : undefined
                }
              />
            </div>
            )}
            {!isEmbedded && activeTab === 'salary' && (
              <div className="mt-3">
                <AdBanner variant="banner" format="horizontal" />
              </div>
            )}
          </div>
        </div>

        {/* SLIDE 3: TRANSACTIONS */}
        <div
          ref={(el) => {
            slideScrollRefs.current.ledger = el;
          }}
          className="h-full w-full shrink-0 snap-start snap-always overflow-y-auto overscroll-y-contain"
        >
          <div className={slideContainerClass}>
            {dataLockBanner}
            {isShopkeeperMulti && shopViewMode === 'single' && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setShopViewMode('all')}
                  className={`touch-manipulation inline-flex items-center gap-1 text-xs font-bold hover:underline ${activeDomain.theme.accentText}`}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>
                    {activeDomain.allEntitiesLabel} {activeDomain.tabs.ledger}
                  </span>
                </button>
                <span className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {account.name}
                </span>
              </div>
            )}
            {showShopAllStaff ? (
              <ShopkeeperTransactionsOverview
                accounts={allAccounts}
                activeShopName={activeShopName}
                year={year}
                monthIndex={monthIndex}
                todayKey={todayKey}
                upToDate={upToDate}
                defaultSalaryRule={defaultSalaryRule}
                businessProfile={businessProfile}
                domain={activeDomain}
                readOnlyAttendance={readOnlyAttendance}
                readOnlyFinance={readOnlyFinance}
                canCreateAccount={canCreateAccount}
                onPrevMonth={onPrevMonth}
                onNextMonth={onNextMonth}
                onOpenMonthPicker={() => openJumpPicker('month')}
                onSelectStaff={handleDrillIntoStaff}
                onOpenCreateAccount={onOpenCreateAccount}
                onOpenStaffSlip={handleOpenStaffSalarySlip}
                onAddStaffLedgerEntry={onAddStaffLedgerEntry}
                shopExpenses={shopExpenses}
                onCreateShopExpenseAccount={onCreateShopExpenseAccount}
                onUpdateShopExpenseAccount={onUpdateShopExpenseAccount}
                onDeleteShopExpenseAccount={onDeleteShopExpenseAccount}
                onToast={showToast}
              />
            ) : (() => {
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
                  {activeDomain.tabs.ledger}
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
                    <span>
                      {isCollectionDomain
                        ? activeDomain.copy.chargeOrAdvanceLabel
                        : 'Advance Taken'}
                    </span>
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
                    <span>
                      {isCollectionDomain
                        ? activeDomain.copy.paymentEntryLabel
                        : 'Payment Received'}
                    </span>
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

            {/* Quiet Compact Big Advance (EMI) Row Below Passbook */}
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
                      ? `Big Advance · Balance ${formatRs(calculation.loanRemaining)}`
                      : 'Big Advance (EMI Account)'}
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
            {!isEmbedded && activeTab === 'ledger' && (
              <div className="mt-3">
                <AdBanner variant="banner" format="horizontal" />
              </div>
            )}
          </div>
        </div>

        {/* SLIDE 4: EXPENSES (Shop Expenses for Shopkeeper, Private Personal Expenses & Udhar for Staff) */}
        <div
          ref={(el) => {
            slideScrollRefs.current.expenses = el;
          }}
          className="h-full w-full shrink-0 snap-start snap-always overflow-y-auto overscroll-y-contain"
        >
          <div className={slideContainerClass}>
            {dataLockBanner}
            {canShowShopExpenses ? (
              <ShopExpensesPanel
                accounts={shopExpenses}
                staffAccounts={allAccounts}
                cashCounterRecords={cashCounterRecords}
                onSaveCashCounterDay={onSaveCashCounterDay}
                activeShopName={activeShopName}
                todayKey={todayKey}
                ymKey={`${year}-${String(monthIndex + 1).padStart(2, '0')}`}
                readOnly={readOnlyFinance}
                resetSignal={expensesResetSeq}
                hideGallaTab={showSeparateGalla}
                onOpenCashGalla={
                  showSeparateGalla ? () => goToTab('galla', true) : undefined
                }
                onCreateAccount={onCreateShopExpenseAccount!}
                onUpdateAccount={onUpdateShopExpenseAccount!}
                onDeleteAccount={onDeleteShopExpenseAccount!}
                onToast={showToast}
              />
            ) : (
              <StaffPersonalExpensesPanel
                scopeKey={
                  !isEmbedded &&
                  auth.currentUser?.uid &&
                  auth.currentUser.emailVerified
                    ? `uid_${auth.currentUser.uid}`
                    : `acct_${account.id}`
                }
                cloudUid={
                  !isEmbedded &&
                  auth.currentUser?.uid &&
                  auth.currentUser.emailVerified
                    ? auth.currentUser.uid
                    : null
                }
                staffName={account.name}
                todayKey={todayKey}
                ymKey={`${year}-${String(monthIndex + 1).padStart(2, '0')}`}
                resetSignal={expensesResetSeq}
                onToast={showToast}
              />
            )}
          </div>
        </div>

        {/* SLIDE 5: PROFILE */}
        <div
          ref={(el) => {
            slideScrollRefs.current.profile = el;
          }}
          className="h-full w-full shrink-0 snap-start snap-always overflow-y-auto overscroll-y-contain"
        >
          <div className={slideContainerClass}>
            {dataLockBanner}
            {isShopkeeperMulti && !showShopAllStaff && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setShopViewMode('all')}
                  className="touch-manipulation inline-flex items-center gap-1 text-xs font-bold text-sky-600 hover:underline dark:text-sky-400"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>All {activeDomain.entityPlural} Profile</span>
                </button>
                <span className="truncate text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {account.name}
                </span>
              </div>
            )}
            {(() => {
          const isPersonalStaff = userType === 'staff' || cloudRole === 'staff';
          const profileAcct = showShopAllStaff ? ownerProfileAccount : account;
          const profileIdx = showShopAllStaff ? ownerProfileIndex : accountIndex;
          const monthlySal = calculation.salary || calculation.lastKnownSalary || 0;
          const displayBusinessTitle = showShopAllStaff
            ? (isCloudConnected && activeShopName.trim()
                ? activeShopName.trim()
                : businessProfile?.businessDisplayName?.trim() ||
                  activeShopName ||
                  profileAcct.name)
            : profileAcct.name;
          const businessSubLabel =
            businessProfile?.businessSubType ||
            businessProfile?.businessTypeLabel ||
            '';
          const businessLocationText = [
            businessProfile?.district,
            businessProfile?.stateName,
          ]
            .filter(Boolean)
            .join(', ');
          const autoRuleTags: string[] = [];
          if (businessProfile?.enableEsic) autoRuleTags.push('ESIC');
          if (businessProfile?.enablePf) autoRuleTags.push('EPF');
          if (businessProfile?.enablePt)
            autoRuleTags.push(`${businessProfile.stateCode} PT`);
          if (businessProfile?.enableTds) autoRuleTags.push('TDS');
          if (businessProfile?.enableTa)
            autoRuleTags.push(
              businessProfile.defaultTaAmount > 0
                ? `TA ₹${businessProfile.defaultTaAmount}`
                : 'TA'
            );
          if (businessProfile?.enableDa)
            autoRuleTags.push(
              businessProfile.defaultDaPercent > 0
                ? `DA ${businessProfile.defaultDaPercent}%`
                : 'DA'
            );
          const isTradeShopProfile =
            showShopAllStaff &&
            (!businessProfile?.businessTypeId ||
              businessProfile.businessTypeId === 'shopkeeper' ||
              businessProfile.businessTypeId === 'company');
          const formattedBusinessType = isTradeShopProfile
            ? formatShopBusinessLabel(
                businessSubLabel,
                businessProfile?.shopTradeType,
                businessProfile?.businessTypeId
              )
            : businessSubLabel || activeDomain.brandTitle;
          const roleText = isPersonalStaff
            ? prefs.workplace.trim()
              ? `${profileAcct.post ? `${profileAcct.post} · ` : 'Staff · '}${prefs.workplace.trim()}`
              : profileAcct.post || 'Staff Account'
            : showShopAllStaff
              ? formattedBusinessType
                ? `${activeDomain.placeSingular} Profile · ${formattedBusinessType}`
                : activeShopName
                  ? `${activeDomain.placeSingular} Profile · ${activeShopName}`
                  : `${activeDomain.placeSingular} Profile`
              : activeShopName
                ? `${profileAcct.post || activeDomain.entitySingular} · ${activeShopName}`
                : profileAcct.post || activeDomain.entitySingular;
          const metaParts = [roleText, profileAcct.ph ? profileAcct.ph : ''].filter(Boolean);

          const handlePopupSave = (vals: FloatingProfileFieldValues) => {
            if (showShopAllStaff && businessProfile && onUpdateBusinessProfile) {
              const trimmedBizName = vals.primaryName.trim();
              const trimmedSubType = (vals.businessType || '').trim();
              const trimmedDistrict = (vals.city || '').trim();
              onUpdateBusinessProfile({
                ...businessProfile,
                ...(vals.rulesPatch || {}),
                businessDisplayName:
                  trimmedBizName || businessProfile.businessDisplayName,
                businessSubType:
                  trimmedSubType || businessProfile.businessSubType,
                shopTradeType:
                  vals.shopTradeType ?? businessProfile.shopTradeType,
                district: trimmedDistrict,
                updatedAt: Date.now(),
              });
              const patch: { name?: string; ph?: string } = {};
              if (trimmedBizName && trimmedBizName !== profileAcct.name) {
                patch.name = trimmedBizName;
              }
              const trimmedPhone = (vals.phone || '').trim();
              if (trimmedPhone !== (profileAcct.ph || '')) {
                patch.ph = trimmedPhone;
              }
              if (Object.keys(patch).length > 0) {
                onUpdateProfile(patch);
              }
              setProfileEditOpen(false);
              showToast('Business profile updated');
              return;
            }
            const patch: {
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
            } = {};
            const trimmedName = vals.primaryName.trim();
            const trimmedPhone = (vals.phone || '').trim();
            if (trimmedName && trimmedName !== account.name) {
              patch.name = trimmedName;
            }
            if (trimmedPhone !== (account.ph || '')) {
              patch.ph = trimmedPhone;
            }
            if (typeof vals.post === 'string' && vals.post !== (account.post || '')) {
              patch.post = vals.post;
            }
            if (
              typeof vals.staffAddress === 'string' &&
              vals.staffAddress !== (account.staffAddress || prefs.staffAddress || '')
            ) {
              patch.staffAddress = vals.staffAddress;
            }
            if (typeof vals.workplace === 'string') {
              patch.workplace = vals.workplace;
            }
            if (typeof vals.workplaceType === 'string') {
              patch.workplaceType = vals.workplaceType;
            }
            if (typeof vals.workplaceLocation === 'string') {
              patch.workplaceLocation = vals.workplaceLocation;
            }
            if (vals.staffAllowancePatch) {
              patch.taEnabled = vals.staffAllowancePatch.taEnabled;
              patch.taAmount = vals.staffAllowancePatch.taAmount;
              patch.taMode = vals.staffAllowancePatch.taMode;
              patch.daEnabled = vals.staffAllowancePatch.daEnabled;
              patch.daPercent = vals.staffAllowancePatch.daPercent;
              patch.commissionEnabled =
                vals.staffAllowancePatch.commissionEnabled;
              patch.commissionRate = vals.staffAllowancePatch.commissionRate;
            }
            if (
              typeof vals.workplace === 'string' ||
              typeof vals.workplaceType === 'string' ||
              typeof vals.workplaceLocation === 'string' ||
              typeof vals.staffAddress === 'string'
            ) {
              setPrefs((p) => ({
                ...p,
                workplace:
                  typeof vals.workplace === 'string' ? vals.workplace : p.workplace,
                workplaceType:
                  typeof vals.workplaceType === 'string'
                    ? vals.workplaceType
                    : p.workplaceType,
                workplaceLocation:
                  typeof vals.workplaceLocation === 'string'
                    ? vals.workplaceLocation
                    : p.workplaceLocation,
                staffAddress:
                  typeof vals.staffAddress === 'string'
                    ? vals.staffAddress
                    : p.staffAddress,
              }));
            }
            if (Object.keys(patch).length > 0) {
              onUpdateProfile(patch);
            }
            setProfileEditOpen(false);
            showToast(
              vals.staffAllowancePatch
                ? `${trimmedName || account.name} updated`
                : 'Profile updated'
            );
          };

          return (
            <div className="mx-auto w-full max-w-xl space-y-3.5">
              {/* 1. Sleek Elevated Business / Profile Hero Card */}
              <section className="relative overflow-hidden rounded-[28px] border border-slate-200/90 bg-white p-5 shadow-[0_14px_38px_-24px_rgba(15,23,42,0.18)] dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-3.5">
                  <div className="relative shrink-0">
                    <div className="rounded-full p-[2px] ring-2 ring-[#ff2b7a]/20 dark:ring-[#ff2b7a]/35">
                      <Avatar
                        account={{ ...profileAcct, name: displayBusinessTitle }}
                        index={profileIdx}
                        size="lg"
                        onClick={() => setProfileEditOpen(true)}
                      />
                    </div>
                    {onOpenEditProfile && !showShopAllStaff && (
                      <button
                        type="button"
                        onClick={onOpenEditProfile}
                        aria-label="Change profile photo"
                        className="touch-manipulation absolute -right-0.5 -bottom-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-slate-900 text-white shadow-xs transition-transform active:scale-95 dark:border-slate-900 dark:bg-[#ff2b7a]"
                      >
                        <Camera className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h1 className="font-display truncate text-[20px] font-bold tracking-tight text-slate-900 dark:text-white">
                        {displayBusinessTitle}
                      </h1>
                      {showShopAllStaff &&
                        (!businessProfile?.businessTypeId ||
                          businessProfile.businessTypeId === 'shopkeeper' ||
                          businessProfile.businessTypeId === 'company') && (
                          <span
                            className={`shrink-0 rounded-md px-2 py-0.5 text-[10.5px] font-extrabold ${
                              isRetailShop
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {shopTradeTypeLabel}
                          </span>
                        )}
                    </div>
                    <p className="mt-0.5 truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                      {metaParts.join(' · ')}
                    </p>
                    {isCloudConnected && cloudJoinCode ? (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileEditSegment('details');
                          setProfileEditOpen(true);
                        }}
                        className="mt-1 flex items-center gap-1 truncate text-[11px] font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate font-mono">
                          Online · {cloudJoinCode}
                        </span>
                      </button>
                    ) : firebaseUserEmail ? (
                      <p className="mt-1 flex items-center gap-1 truncate text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{firebaseUserEmail}</span>
                      </p>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileEditSegment('details');
                      setProfileEditExpandJoin(false);
                      setProfileEditOpen(true);
                    }}
                    aria-label={
                      showShopAllStaff ? 'Edit business details' : 'Edit profile'
                    }
                    className="touch-manipulation inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-slate-200/90 bg-slate-50/90 px-3.5 text-xs font-bold text-slate-800 shadow-2xs transition-all hover:bg-slate-100 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#ff2b7a]" />
                    <span>Edit</span>
                  </button>
                </div>

                {/* Clean Hairline Business Identity Summary (zero nested box clutter) */}
                {showShopAllStaff && (
                  <div className="mt-4 border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800">
                    {businessProfile && (
                      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Business Type
                          </div>
                          <div className="mt-0.5 truncate text-[13.5px] font-bold text-slate-900 dark:text-white">
                            {formattedBusinessType}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Location
                          </div>
                          <div className="mt-0.5 truncate text-[13.5px] font-bold text-slate-900 dark:text-white">
                            {businessLocationText || 'Tap Edit to add city'}
                          </div>
                        </div>
                      </div>
                    )}

                    {businessProfile && (
                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800/80">
                        <div className="min-w-0 truncate text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                          {autoRuleTags.length > 0
                            ? `Auto-Applied: ${autoRuleTags.join(' · ')}`
                            : `Clean ${activeDomain.brandTitle} · No PF/ESIC/Tax`}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setProfileEditSegment('rules');
                            setProfileEditOpen(true);
                          }}
                          className="touch-manipulation shrink-0 text-[11.5px] font-bold text-[#ff2b7a] hover:underline"
                        >
                          Edit / Rules
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Clean Hairline Staff Identity & Workplace Summary (mirrors Business Profile!) */}
                {isPersonalStaff && !showShopAllStaff && (() => {
                  const staffWorkplaceDisplay =
                    (isCloudConnected && activeShopName.trim()) ||
                    prefs.workplace.trim() ||
                    '';
                  const staffWorkplaceTypeDisplay =
                    account.workplaceType?.trim() ||
                    prefs.workplaceType.trim() ||
                    '';
                  const staffWorkplaceLocDisplay =
                    account.workplaceLocation?.trim() ||
                    prefs.workplaceLocation.trim() ||
                    '';
                  const staffAddrDisplay =
                    account.staffAddress?.trim() ||
                    prefs.staffAddress.trim() ||
                    '';
                  const staffPostDisplay = account.post?.trim() || 'Staff Member';
                  return (
                    <div className="mt-4 border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800">
                      <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Post / काम
                          </div>
                          <div className="mt-0.5 truncate text-[13px] font-bold text-slate-900 dark:text-white">
                            {staffPostDisplay}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Shop / Office Type
                          </div>
                          <div className="mt-0.5 truncate text-[13px] font-bold text-slate-900 dark:text-white">
                            {staffWorkplaceTypeDisplay || 'Tap Edit to add'}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Shop / Company
                          </div>
                          <div className="mt-0.5 truncate text-[13px] font-bold text-slate-900 dark:text-white">
                            {staffWorkplaceDisplay || 'Tap Edit to add'}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Shop / Company Location
                          </div>
                          <div className="mt-0.5 truncate text-[13px] font-bold text-slate-900 dark:text-white">
                            {staffWorkplaceLocDisplay || 'Tap Edit to add'}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Staff Address / पता
                          </div>
                          <div className="mt-0.5 truncate text-[13px] font-bold text-slate-900 dark:text-white">
                            {staffAddrDisplay || 'Tap Edit to add'}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Mobile Number
                          </div>
                          <div className="mt-0.5 truncate text-[13px] font-bold text-slate-900 dark:text-white">
                            {account.ph || 'Tap Edit to add'}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Per-Staff TA / DA / Commission Quick Strip when owner views an individual staff */}
                {!showShopAllStaff && !isPersonalStaff && !readOnlyFinance && (
                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                    <div className="min-w-0 truncate text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {(() => {
                        const parts: string[] = [];
                        if (account.taEnabled && account.taMode === 'per_day') {
                          parts.push(
                            `Trip TA${
                              (account.taAmount || 0) > 0
                                ? ` ₹${account.taAmount}/trip`
                                : ' (Per-Day)'
                            }`
                          );
                        } else if (
                          account.taEnabled &&
                          (account.taAmount || 0) > 0
                        ) {
                          parts.push(`TA ₹${account.taAmount}/mo`);
                        }
                        if (account.daEnabled && (account.daPercent || 0) > 0) {
                          parts.push(`DA ${account.daPercent}%`);
                        }
                        if (account.commissionEnabled) {
                          parts.push(
                            (account.commissionRate || 0) > 0
                              ? `Comm ${account.commissionRate}%`
                              : 'Commission ON'
                          );
                        }
                        return parts.length > 0
                          ? parts.join(' · ')
                          : 'No TA / DA / Comm on this staff';
                      })()}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileEditSegment('rules');
                        setProfileEditOpen(true);
                      }}
                      className="touch-manipulation shrink-0 text-[11.5px] font-bold text-[#ff2b7a] hover:underline"
                    >
                      {account.taEnabled ||
                      account.daEnabled ||
                      account.commissionEnabled
                        ? 'Edit TA / Comm'
                        : '+ Set TA / Comm'}
                    </button>
                  </div>
                )}

                {/* Integrated 3-Column Live Attendance & Pay Strip */}
                <div className="mt-4 grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 pt-3.5 dark:divide-slate-800 dark:border-slate-800">
                  {showShopAllStaff ? (
                    <>
                      <button
                        type="button"
                        onClick={() => goToTab('salary', true)}
                        className="touch-manipulation px-1.5 text-center transition-opacity active:opacity-70"
                      >
                        <span className="font-mono-num block truncate text-[15px] font-bold text-slate-900 tabular-nums dark:text-white">
                          {formatRs(shopProfileStats.totalPayroll)}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                          {activeDomain.mode === 'landlord'
                            ? 'Rent Pending'
                            : activeDomain.mode === 'coaching'
                              ? 'Fees Pending'
                              : 'Total Payable'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => goToTab('duty', true)}
                        className="touch-manipulation px-1.5 text-center transition-opacity active:opacity-70"
                      >
                        <span className="font-mono-num block truncate text-[15px] font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                          {activeDomain.mode === 'landlord'
                            ? `${shopProfileStats.paidCount}/${shopProfileStats.totalStaff}`
                            : `${shopProfileStats.presentToday}/${shopProfileStats.totalStaff}`}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                          {activeDomain.mode === 'landlord'
                            ? 'Rent Paid'
                            : 'Present Today'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={onOpenAccountList}
                        className="touch-manipulation px-1.5 text-center transition-opacity active:opacity-70"
                      >
                        <span
                          className={`font-mono-num block truncate text-[15px] font-bold tabular-nums ${activeDomain.theme.accentText}`}
                        >
                          {shopProfileStats.totalStaff}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                          Total {activeDomain.entityPlural}
                        </span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => goToTab('salary', true)}
                        className="touch-manipulation px-1.5 text-center transition-opacity active:opacity-70"
                      >
                        <span className="font-mono-num block truncate text-[15px] font-bold text-slate-900 tabular-nums dark:text-white">
                          {monthlySal > 0 ? formatRs(monthlySal) : 'Set'}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                          Monthly Salary
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => goToTab('duty', true)}
                        className="touch-manipulation px-1.5 text-center transition-opacity active:opacity-70"
                      >
                        <span className="font-mono-num block truncate text-[15px] font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                          {calculation.counts.P}P
                          {calculation.counts.A > 0 ? (
                            <span className="text-rose-500 dark:text-rose-400">
                              {' '}· {calculation.counts.A}A
                            </span>
                          ) : calculation.counts.H > 0 ? (
                            <span className="text-amber-500 dark:text-amber-400">
                              {' '}· {calculation.counts.H}H
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                          {MONTH_NAMES[monthIndex].slice(0, 3)} Attendance
                        </span>
                      </button>

                      {isPersonalStaff ? (
                        <button
                          type="button"
                          onClick={() => goToTab('salary', true)}
                          className="touch-manipulation px-1.5 text-center transition-opacity active:opacity-70"
                        >
                          <span
                            className={`font-mono-num block truncate text-[15px] font-bold tabular-nums ${
                              calculation.netBalance < 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-indigo-600 dark:text-indigo-400'
                            }`}
                          >
                            {formatRs(calculation.netBalance)}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                            Net Payable
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onOpenAccountList}
                          className="touch-manipulation px-1.5 text-center transition-opacity active:opacity-70"
                        >
                          <span className="font-mono-num block truncate text-[15px] font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
                            {shopStaffList.length}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                            Total Staff
                          </span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </section>

              {/* Floating 3rd-Pic Frosted-Glass Edit Popup rendered in full-viewport portal */}
              {typeof document !== 'undefined' &&
                createPortal(
                  <FloatingProfileEditPopup
                    open={profileEditOpen}
                    onClose={() => setProfileEditOpen(false)}
                    mode={
                      showShopAllStaff && businessProfile && onUpdateBusinessProfile
                        ? 'business'
                        : 'personal'
                    }
                    initialSegment={profileEditSegment}
                    businessTypeId={businessProfile?.businessTypeId}
                    primaryLabel={
                      showShopAllStaff
                        ? `${activeDomain.placeSingular} / Business Name`
                        : 'Full Name'
                    }
                    primaryPlaceholder={
                      showShopAllStaff
                        ? 'जैसे: Sharma Garments / Laxmi Bartan'
                        : 'Enter your full name'
                    }
                    typeLabel="Business Type"
                    typePlaceholder="जैसे: कपड़े / Garments, बर्तन दुकान, CA Office"
                    cityLabel="City / District"
                    workplaceLabel={
                      isPersonalStaff
                        ? 'Workplace / Company'
                        : 'Shop / Business Name'
                    }
                    initialValues={{
                      primaryName: showShopAllStaff
                        ? displayBusinessTitle
                        : account.name,
                      businessType: businessSubLabel,
                      shopTradeType: businessProfile?.shopTradeType,
                      city: businessProfile?.district || '',
                      phone: profileAcct.ph || '',
                      workplace: prefs.workplace || '',
                      post: account.post || '',
                      staffAddress:
                        account.staffAddress || prefs.staffAddress || '',
                      workplaceType:
                        account.workplaceType || prefs.workplaceType || '',
                      workplaceLocation:
                        account.workplaceLocation ||
                        prefs.workplaceLocation ||
                        '',
                    }}
                    businessProfile={showShopAllStaff ? businessProfile : null}
                    showStaffAllowanceTab={
                      !showShopAllStaff && !isPersonalStaff && !readOnlyFinance
                    }
                    staffAllowance={
                      !showShopAllStaff && !isPersonalStaff
                        ? {
                            taEnabled: account.taEnabled,
                            taAmount: account.taAmount,
                            taMode: account.taMode,
                            daEnabled: account.daEnabled,
                            daPercent: account.daPercent,
                            commissionEnabled: account.commissionEnabled,
                            commissionRate: account.commissionRate,
                          }
                        : null
                    }
                    showType={showShopAllStaff}
                    showCity={showShopAllStaff}
                    showPhone={true}
                    showWorkplace={!showShopAllStaff && isPersonalStaff}
                    onSave={handlePopupSave}
                    onChangePhoto={
                      onOpenEditProfile && !showShopAllStaff
                        ? onOpenEditProfile
                        : undefined
                    }
                    onSwitchBusiness={
                      showShopAllStaff || isPersonalStaff
                        ? onSwitchBusiness
                        : undefined
                    }
                    cloudBridge={
                      showShopAllStaff || isPersonalStaff
                        ? cloudProfileBridge
                        : null
                    }
                    initialExpandJoinCode={profileEditExpandJoin}
                    saveButtonLabel="Save Changes"
                  />,
                  document.body
                )}

              {/* 1.2 Quick Add Entity Action (Domain-Adaptive Pill CTA) */}
              {!isPersonalStaff && canCreateAccount && (
                <button
                  type="button"
                  onClick={onOpenCreateAccount}
                  className="touch-manipulation inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#ff2a78] via-[#ec22a1] to-[#c026d3] px-5 text-[14px] font-bold text-white shadow-[0_14px_30px_-10px_rgba(236,34,161,0.48)] transition-transform active:scale-[0.98]"
                >
                  <UserPlus className="h-4.5 w-4.5" />
                  <span>{activeDomain.addEntityLabel}</span>
                </button>
              )}

              {/* 1.2b Multi-Shop Switcher & Join Another Shop CTA for ALL Staff (connected or unconnected) */}
              {isPersonalStaff &&
                (onSwitchBusiness || cloudProfileBridge?.onJoinShopByCode) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (onSwitchBusiness) {
                        onSwitchBusiness();
                      } else {
                        setProfileEditSegment('details');
                        setProfileEditExpandJoin(true);
                        setProfileEditOpen(true);
                      }
                    }}
                    className="touch-manipulation inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-600 px-5 text-[14px] font-bold text-white shadow-[0_14px_30px_-10px_rgba(16,185,129,0.45)] transition-transform active:scale-[0.98]"
                  >
                    <Store className="h-4.5 w-4.5" />
                    <span>
                      {isCloudConnected
                        ? 'Switch Shop / दूसरी Shop से जुड़ें'
                        : 'Shop Code से जुड़ें · Switch / Join Shop'}
                    </span>
                  </button>
                )}

              {/* 1.5 Owner / Authorized Manager Live Data Lock & Mismatch Panel */}
              {!isPersonalStaff && ownerDataLockPanel && (
                <div>{ownerDataLockPanel}</div>
              )}

              {/* 2.5 Owner Quick Tools (Manage Team & Big Advance) */}
              {!isPersonalStaff && (
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    <button
                      type="button"
                      onClick={onOpenAccountList}
                      className="touch-manipulation flex min-h-[54px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${activeDomain.theme.accentSoftBg} ${activeDomain.theme.accentSoftText}`}
                      >
                        <Users className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {activeDomain.copy.manageTeamTitle}
                        </span>
                        <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                          {activeDomain.copy.manageTeamSub}
                        </span>
                      </span>
                      <span className="font-mono-num shrink-0 text-xs font-semibold text-slate-400 dark:text-slate-500">
                        {showShopAllStaff ? shopStaffList.length : accountsCount}
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>

                    {onOpenLoanAccount && !isCollectionDomain && (
                      <button
                        type="button"
                        onClick={onOpenLoanAccount}
                        className="touch-manipulation flex min-h-[54px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                          <Wallet className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                            Big Advance (EMI)
                          </span>
                          <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                            {calculation.loanRemaining > 0
                              ? `Active balance ${formatRs(calculation.loanRemaining)}`
                              : 'Track big advances & monthly EMI'}
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                      </button>
                    )}

                    {onSwitchBusiness && (
                      <button
                        type="button"
                        onClick={onSwitchBusiness}
                        className="touch-manipulation flex min-h-[54px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                          <RefreshCw className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                            Switch Business System
                          </span>
                          <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                            Landlord, Coaching, Hotel, Contractor, Shop & more
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                      </button>
                    )}

                    {Boolean(onOpenDeveloperDemo) &&
                      isTradeShopProfile &&
                      onUpdateBusinessProfile &&
                      !readOnlyFinance && (
                        <div>
                          <button
                            type="button"
                            onClick={() => setTradeSwitcherOpen((v) => !v)}
                            className="touch-manipulation flex min-h-[54px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                              <Store className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {isRetailShop
                                  ? 'Switch to Wholesaler / Trader'
                                  : 'Switch to Retailer / Others'}
                              </span>
                              <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                                {formattedBusinessType} · Retailer, Wholesaler, Trader &amp; more
                              </span>
                            </span>
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                                tradeSwitcherOpen ? 'rotate-180' : ''
                              }`}
                            />
                          </button>

                          {tradeSwitcherOpen && (
                            <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/40">
                              <div className="flex flex-wrap gap-1.5">
                                {SHOP_TRADE_TYPE_OPTIONS.map((opt) => {
                                  const currentTrade: ShopTradeType =
                                    businessProfile?.shopTradeType || 'retailer';
                                  const active = currentTrade === opt.id;
                                  const optIsRetail =
                                    opt.id === 'retailer' ||
                                    opt.id === 'retail_wholesale';
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() => {
                                        if (
                                          active &&
                                          businessProfile?.shopTradeType
                                        ) {
                                          return;
                                        }
                                        const baseProfile: BusinessSetupProfile =
                                          businessProfile || {
                                            businessTypeId: 'shopkeeper',
                                            businessTypeLabel: 'Shop / Store',
                                            staffRangeId: '1_9',
                                            maxStaffCount: Math.max(
                                              1,
                                              allAccounts.length
                                            ),
                                            salaryRangeId: 'up_to_10k',
                                            maxStaffSalary: 10000,
                                            stateCode: 'BR',
                                            stateName: 'Bihar',
                                            district: '',
                                            enableEsic: false,
                                            enablePf: false,
                                            enablePt: false,
                                            enableTds: false,
                                            enableTa: false,
                                            enableDa: false,
                                            defaultTaAmount: 0,
                                            defaultDaPercent: 0,
                                            businessDisplayName:
                                              displayBusinessTitle,
                                            updatedAt: Date.now(),
                                          };
                                        onUpdateBusinessProfile({
                                          ...baseProfile,
                                          shopTradeType: opt.id,
                                          updatedAt: Date.now(),
                                        });
                                        setTradeSwitcherOpen(false);
                                        showToast(
                                          `Switched to ${formatShopBusinessLabel(
                                            businessSubLabel,
                                            opt.id,
                                            businessProfile?.businessTypeId
                                          )}`
                                        );
                                      }}
                                      className={`touch-manipulation min-h-[36px] rounded-full border px-3 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                                        active
                                          ? optIsRetail
                                            ? 'border-emerald-600 bg-emerald-600 text-white shadow-2xs'
                                            : 'border-slate-900 bg-slate-900 text-white shadow-2xs dark:border-white dark:bg-white dark:text-slate-900'
                                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                  </div>
                </section>
              )}

              {/* 2.75 Direct Delete Shop / Business (Owner only) */}
              {!isEmbedded &&
                onDeleteActiveShop &&
                userType === 'shopkeeper' &&
                cloudRole !== 'staff' && (
                  <section className="overflow-hidden rounded-2xl border border-rose-200/80 bg-white dark:border-rose-900/60 dark:bg-slate-900">
                    {deleteShopConfirm ? (
                      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-rose-50/70 px-4 py-3 dark:bg-rose-950/30">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-rose-800 dark:text-rose-200">
                            "{activeShopName || activeDomain.placeSingular}" को हमेशा के लिए Delete करें?
                          </p>
                          <p className="mt-0.5 text-[11px] text-rose-700/80 dark:text-rose-300/80">
                            इस Shop का सारा स्टाफ और हाज़िरी डेटा हट जाएगा।
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={deletingShop}
                            onClick={() => setDeleteShopConfirm(false)}
                            className="touch-manipulation rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={deletingShop}
                            onClick={async () => {
                              setDeletingShop(true);
                              try {
                                await onDeleteActiveShop();
                              } finally {
                                setDeletingShop(false);
                                setDeleteShopConfirm(false);
                              }
                            }}
                            className="touch-manipulation inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>{deletingShop ? 'Deleting…' : 'Delete Shop'}</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeleteShopConfirm(true)}
                        className="touch-manipulation flex min-h-[54px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-rose-50/70 active:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                          <Trash2 className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-rose-600 dark:text-rose-400">
                            Delete {activeDomain.placeSingular}
                          </span>
                          <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                            {activeShopName
                              ? `"${activeShopName}" को हमेशा के लिए हटाएँ`
                              : 'इस Shop और इसका डेटा हटाएँ'}
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-rose-400" />
                      </button>
                    )}
                  </section>
                )}

              {/* 2.76 Direct Delete / Remove Shop for Staff section (Profile Tab) */}
              {!isEmbedded &&
                (userType === 'staff' || cloudRole === 'staff') &&
                (onLeaveActiveStaffShop || onDeleteActiveStaffAccount) && (
                  <section className="overflow-hidden rounded-2xl border border-rose-200/80 bg-white dark:border-rose-900/60 dark:bg-slate-900">
                    {deleteShopConfirm ? (
                      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-rose-50/70 px-4 py-3 dark:bg-rose-950/30">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-rose-800 dark:text-rose-200">
                            {onLeaveActiveStaffShop
                              ? `"${activeShopName || 'इस Shop'}" को अपनी लिस्ट से हटाएँ?`
                              : `"${activeShopName || prefs.workplace || account.name}" account को हमेशा के लिए Delete करें?`}
                          </p>
                          <p className="mt-0.5 text-[11px] text-rose-700/80 dark:text-rose-300/80">
                            {onLeaveActiveStaffShop
                              ? 'यह Shop आपके Staff Account की लिस्ट से हट जाएगा।'
                              : 'इस Private Account की हाज़िरी और हिसाब हट जाएगा।'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={deletingShop}
                            onClick={() => setDeleteShopConfirm(false)}
                            className="touch-manipulation rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={deletingShop}
                            onClick={async () => {
                              setDeletingShop(true);
                              try {
                                if (onLeaveActiveStaffShop) {
                                  await onLeaveActiveStaffShop();
                                } else if (onDeleteActiveStaffAccount) {
                                  await onDeleteActiveStaffAccount();
                                }
                              } finally {
                                setDeletingShop(false);
                                setDeleteShopConfirm(false);
                              }
                            }}
                            className="touch-manipulation inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>
                              {deletingShop
                                ? 'Removing…'
                                : onLeaveActiveStaffShop
                                  ? 'Remove Shop'
                                  : 'Delete Account'}
                            </span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeleteShopConfirm(true)}
                        className="touch-manipulation flex min-h-[54px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-rose-50/70 active:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                          <Trash2 className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-rose-600 dark:text-rose-400">
                            {onLeaveActiveStaffShop
                              ? 'Remove / Leave Shop'
                              : 'Delete Staff Account'}
                          </span>
                          <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                            {onLeaveActiveStaffShop
                              ? `"${activeShopName || 'इस Shop'}" को अपनी Staff लिस्ट से हटाएँ`
                              : `"${activeShopName || prefs.workplace || account.name}" को हमेशा के लिए हटाएँ`}
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-rose-400" />
                      </button>
                    )}
                  </section>
                )}

              {/* 2.8 Direct Account Sign Out */}
              {onSignOut && (
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                  {signOutConfirm ? (
                    <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          Sign out of this account?
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {firebaseUserEmail || 'Returns to Login & Category selection'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={signingOut}
                          onClick={() => setSignOutConfirm(false)}
                          className="touch-manipulation rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={signingOut}
                          onClick={async () => {
                            setSigningOut(true);
                            try {
                              await onSignOut();
                            } finally {
                              setSigningOut(false);
                              setSignOutConfirm(false);
                            }
                          }}
                          className="touch-manipulation inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          <span>{signingOut ? 'Signing out…' : 'Sign Out'}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSignOutConfirm(true)}
                      className="touch-manipulation flex min-h-[54px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-rose-50/70 active:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                        <LogOut className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-rose-600 dark:text-rose-400">
                          Sign Out
                        </span>
                        <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                          {firebaseUserEmail
                            ? `Signed in as ${firebaseUserEmail}`
                            : 'Switch account or category (Owner / Staff)'}
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-rose-400" />
                    </button>
                  )}
                </section>
              )}

              {/* 3. Subtle Collapsible More Menu (Hidden by default) */}
              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => setMoreInfoOpen((prev) => !prev)}
                  aria-expanded={moreInfoOpen}
                  className="touch-manipulation inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-slate-800/70 dark:hover:text-slate-300"
                >
                  <span>More</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform duration-200 ${
                      moreInfoOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {moreInfoOpen && (
                  <div className="mt-2 overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-left shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    {onOpenLegal && (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        <button
                          type="button"
                          onClick={() => onOpenLegal('contact', 'Suggestion')}
                          className="touch-manipulation flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
                            <MessageSquare className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">
                              Feedback &amp; Suggestions
                            </span>
                            <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                              Share ideas or experience to improve the app
                            </span>
                          </span>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onOpenLegal('contact', 'Report a Problem')
                          }
                          className="touch-manipulation flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                            <AlertCircle className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">
                              Report a Problem
                            </span>
                            <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                              Report a bug or issue with screenshot
                            </span>
                          </span>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenLegal('contact', 'Feedback')}
                          className="touch-manipulation flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                            <Mail className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">
                              Developer Contact &amp; Support
                            </span>
                            <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                              Direct email support &amp; help from developer
                            </span>
                          </span>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenLegal('privacy')}
                          className="touch-manipulation flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                            <ShieldCheck className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">
                              Privacy &amp; Legal
                            </span>
                            <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                              Privacy policy, terms of use &amp; about app
                            </span>
                          </span>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        </button>
                      </div>
                    )}

                    {/* Quiet Attribution Footer inside collapsible panel (Developer Sandbox strictly developer-gated) */}
                    <div className="border-t border-slate-100 bg-slate-50/80 px-3.5 py-2 text-center text-[11px] font-medium text-slate-400 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-500">
                      {onOpenDeveloperDemo ? (
                        <button
                          type="button"
                          onClick={handleDeveloperFooterTap}
                          className="select-none bg-transparent p-0.5 text-inherit focus:outline-none"
                        >
                          Developed by Prince Orviel
                        </button>
                      ) : (
                        <span className="inline-block select-none p-0.5">
                          Developed by Prince Orviel
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
            {!isEmbedded && activeTab === 'profile' && (
              <div className="mt-3">
                <AdBanner variant="banner" format="horizontal" />
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Always-On Mobile Staff-First Bottom Navigation (hidden in embedded Desktop mode) */}
      {!isEmbeddedDesktop && (
      <nav
        aria-label="Primary navigation"
        className={`${
          isEmbedded ? 'relative shrink-0' : 'fixed inset-x-0 bottom-0 pb-safe'
        } z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95`}
      >
        <div
          className={`mx-auto grid h-14 max-w-lg ${
            showSeparateGalla ? 'grid-cols-6' : 'grid-cols-5'
          }`}
        >
          {(
            [
              ...(showSeparateGalla
                ? ([['galla', 'Galla', Banknote]] as Array<
                    [StaffTab, string, React.ComponentType<{ className?: string }>]
                  >)
                : []),
              ['duty', activeDomain.tabs.duty, CalendarDays],
              ['salary', activeDomain.tabs.salary, IndianRupee],
              ['ledger', activeDomain.tabs.ledger, Clock],
              ['expenses', 'Expenses', Wallet],
              ['profile', activeDomain.tabs.profile, UserCircle2],
            ] as Array<[StaffTab, string, React.ComponentType<{ className?: string }>]>
          ).map(([tabKey, label, Icon]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => {
                if (tabKey === 'duty' && currentSlide === 'calendar') {
                  goToSlide('duty', true);
                } else if (activeTab === tabKey) {
                  triggerPullRefresh();
                } else {
                  goToTab(tabKey, true);
                }
              }}
              className={`touch-manipulation flex flex-col items-center justify-center gap-0.5 px-0.5 text-[10px] font-semibold tracking-tight transition-colors sm:text-[11px] ${
                activeTab === tabKey
                  ? tabKey === 'galla'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : activeDomain.theme.accentText
                  : tabKey === 'galla'
                    ? 'text-emerald-700/80 dark:text-emerald-400/80'
                    : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {tabKey === 'profile' && (account.photo || hasLiveStory) ? (
                <span
                  className={`flex h-5 w-5 items-center justify-center overflow-hidden rounded-full text-[9px] font-bold ${activeDomain.theme.iconBg} ${
                    hasLiveStory
                      ? 'ring-[1.5px] ring-pink-600 ring-offset-1 ring-offset-white dark:ring-offset-slate-900'
                      : activeTab === 'profile'
                        ? 'ring-[1.5px] ring-current'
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
              <span className="max-w-full truncate whitespace-nowrap">{label}</span>
            </button>
          ))}
        </div>
      </nav>
      )}
      </div>

      {/* Full Animated Day Sheet Modal */}
      <DaySheetModal
        dateKey={selectedDateKey}
        initialMoneyField={selectedMoneyField}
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
        onClose={() => {
          setSelectedDateKey(null);
          setSelectedMoneyField(null);
        }}
        onSaveStatus={(
          dk,
          st,
          nt,
          adv,
          pay,
          advNote,
          payNote,
          dailyTa,
          dailyTaNote,
          dailyComm,
          dailySales,
          dailyCommNote
        ) => {
          onSaveDayStatus(
            dk,
            st,
            nt,
            adv,
            pay,
            advNote,
            payNote,
            dailyTa,
            dailyTaNote,
            dailyComm,
            dailySales,
            dailyCommNote
          );
          setSelectedDateKey(null);
          setSelectedMoneyField(null);
          showToast(
            `${formatDisplayDate(dk)} · ${st ? STATUS_META[st].label : 'Update'}${
              dailyTa && dailyTa > 0 ? ` + TA ₹${dailyTa}` : ''
            }${dailyComm && dailyComm > 0 ? ` + Comm ₹${dailyComm}` : ''} saved`
          );
        }}
        onSaveNoteAndMoneyOnly={(
          dk,
          nt,
          adv,
          pay,
          advNote,
          payNote,
          dailyTa,
          dailyTaNote,
          dailyComm,
          dailySales,
          dailyCommNote
        ) => {
          onSaveNoteAndMoneyOnly(
            dk,
            nt,
            adv,
            pay,
            advNote,
            payNote,
            dailyTa,
            dailyTaNote,
            dailyComm,
            dailySales,
            dailyCommNote
          );
          setSelectedDateKey(null);
          setSelectedMoneyField(null);
          showToast(
            dailyComm &&
              dailyComm > 0 &&
              adv <= 0 &&
              pay <= 0 &&
              (!dailyTa || dailyTa <= 0)
              ? `${formatDisplayDate(dk)} Commission ₹${dailyComm} saved`
              : dailyTa && dailyTa > 0 && adv <= 0 && pay <= 0
                ? `${formatDisplayDate(dk)} Trip TA ₹${dailyTa} saved`
                : `${formatDisplayDate(dk)} Money / TA / Comm saved`
          );
        }}
        onClearMoney={(dk) => {
          onClearDayMoney(dk);
          setSelectedDateKey(null);
          setSelectedMoneyField(null);
          showToast(`${formatDisplayDate(dk)} money entry cleared`);
        }}
        onClearStatus={(dk) => {
          onClearDayStatus(dk);
          setSelectedDateKey(null);
          setSelectedMoneyField(null);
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

      {/* Printable Document Form Salary Slip Modal */}
      {shareOpen &&
        (() => {
          const hasOpening = Math.round(slipCalculation.openingBalance) !== 0;
          const advItems = slipCalculation.monthMoney.filter(
            (m) => m.t === 'adv' && m.d <= upToDate
          );
          const selectedPrinterObj = printerConfig.printers.find(
            (p) => p.id === printerConfig.selectedPrinterId
          );

          const renderPaperDocument = (forPrint = false) => (
            <div
              className={`overflow-hidden bg-white text-slate-900 ${
                forPrint
                  ? 'w-full border border-slate-300'
                  : 'rounded-xl border border-slate-300/90 shadow-sm'
              }`}
            >
              {/* Top Indigo Document Accent Bar */}
              <div className="h-1.5 w-full bg-indigo-600" />

              <div className={forPrint ? 'space-y-4 p-6' : 'space-y-2 p-3'}>
                {/* Document Title Header */}
                <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-2">
                  <div className="min-w-0">
                    <p
                      className={`truncate font-display font-extrabold text-slate-900 ${
                        forPrint ? 'text-lg' : 'text-sm'
                      }`}
                    >
                      {slipOrgTitle}
                    </p>
                    <p
                      className={`font-medium text-slate-500 ${
                        forPrint ? 'text-xs' : 'text-[10px]'
                      }`}
                    >
                      Monthly Employee Payslip Statement
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={`font-extrabold tracking-wider text-indigo-700 uppercase ${
                        forPrint ? 'text-base' : 'text-xs'
                      }`}
                    >
                      SALARY SLIP
                    </p>
                    <p
                      className={`font-semibold text-slate-700 ${
                        forPrint ? 'text-xs' : 'text-[11px]'
                      }`}
                    >
                      {MONTH_NAMES[monthIndex]} {year}
                    </p>
                  </div>
                </div>

                {/* Employee & Pay Period Form Box */}
                <div
                  className={`grid grid-cols-2 gap-x-3 gap-y-1 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 ${
                    forPrint ? 'text-xs' : 'text-[11px]'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block text-[9px] font-semibold tracking-wide text-slate-500 uppercase">
                      Employee Name
                    </span>
                    <span className="block truncate font-bold text-slate-900">
                      {slipAccount.name}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[9px] font-semibold tracking-wide text-slate-500 uppercase">
                      Pay Period
                    </span>
                    <span className="block truncate font-semibold text-slate-800">
                      {formatDisplayDate(monthStart)} – {formatDisplayDate(upToDate)}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[9px] font-semibold tracking-wide text-slate-500 uppercase">
                      Mobile No.
                    </span>
                    <span className="block truncate font-semibold text-slate-800">
                      {slipAccount.ph || '—'}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[9px] font-semibold tracking-wide text-slate-500 uppercase">
                      Monthly Salary
                    </span>
                    <span className="font-mono-num block truncate font-bold text-slate-900 tabular-nums">
                      {slipCalculation.salary > 0
                        ? `${formatRs(slipCalculation.salary)} (${formatRs(slipCalculation.perDayRate)}/d)`
                        : 'Not Set'}
                    </span>
                  </div>
                </div>

                {/* 1. Attendance Summary Table */}
                <div>
                  <p className="mb-1 text-[10px] font-bold tracking-wider text-slate-600 uppercase">
                    1. Attendance Summary
                  </p>
                  <div className="grid grid-cols-5 divide-x divide-slate-200 overflow-hidden rounded-lg border border-slate-200 text-center">
                    <div className="bg-emerald-50/70 py-1">
                      <span className="font-mono-num block text-xs font-extrabold text-emerald-700 tabular-nums">
                        {slipCalculation.counts.P}
                      </span>
                      <span className="text-[9px] font-semibold text-slate-600">
                        Present
                      </span>
                    </div>
                    <div className="bg-violet-50/70 py-1">
                      <span className="font-mono-num block text-xs font-extrabold text-violet-700 tabular-nums">
                        {slipCalculation.counts.H}
                      </span>
                      <span className="text-[9px] font-semibold text-slate-600">
                        Half Day
                      </span>
                    </div>
                    <div className="bg-slate-50 py-1">
                      <span className="font-mono-num block text-xs font-extrabold text-slate-700 tabular-nums">
                        {slipCalculation.counts.O}
                      </span>
                      <span className="text-[9px] font-semibold text-slate-600">
                        Holiday
                      </span>
                    </div>
                    <div className="bg-amber-50/70 py-1">
                      <span className="font-mono-num block text-xs font-extrabold text-amber-700 tabular-nums">
                        {slipCalculation.counts.L}
                      </span>
                      <span className="text-[9px] font-semibold text-slate-600">
                        Leave
                      </span>
                    </div>
                    <div className="bg-rose-50/70 py-1">
                      <span className="font-mono-num block text-xs font-extrabold text-rose-700 tabular-nums">
                        {slipCalculation.counts.A}
                      </span>
                      <span className="text-[9px] font-semibold text-slate-600">
                        Absent
                      </span>
                    </div>
                  </div>
                  <div className="mt-1 flex items-center justify-between rounded-md bg-slate-100 px-2.5 py-0.5 text-[10px]">
                    <span className="font-semibold text-slate-600">
                      Total Payable Days
                    </span>
                    <span className="font-mono-num font-extrabold text-slate-900 tabular-nums">
                      {slipCalculation.payableDays} days
                    </span>
                  </div>
                </div>

                {/* 2. Earnings & Deductions Formal Table */}
                <div>
                  <p className="mb-1 text-[10px] font-bold tracking-wider text-slate-600 uppercase">
                    2. Earnings &amp; Deductions
                  </p>
                  <div className="overflow-hidden rounded-lg border border-slate-200 text-[11px]">
                    <div className="flex items-center justify-between bg-slate-800 px-2.5 py-1 text-[10px] font-bold tracking-wide text-white uppercase">
                      <span>Particulars</span>
                      <span>Amount (₹)</span>
                    </div>

                    <div className="divide-y divide-slate-200">
                      {hasOpening && (
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                          <span className="font-medium text-slate-700">
                            Previous Balance (Opening)
                          </span>
                          <span
                            className={`font-mono-num shrink-0 font-bold tabular-nums ${
                              slipCalculation.openingBalance > 0
                                ? 'text-emerald-700'
                                : 'text-rose-700'
                            }`}
                          >
                            {slipCalculation.openingBalance > 0
                              ? `+ ${formatRs(slipCalculation.openingBalance)}`
                              : `− ${formatRs(Math.abs(slipCalculation.openingBalance))}`}
                          </span>
                        </div>
                      )}

                      {slipCalculation.grossEarned > 0 && (
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                          <span className="font-medium text-slate-700">
                            This Month Earned ({slipCalculation.payableDays}d)
                          </span>
                          <span className="font-mono-num shrink-0 font-bold text-emerald-700 tabular-nums">
                            + {formatRs(slipCalculation.grossEarned)}
                          </span>
                        </div>
                      )}

                      {slipStatutory.taAmount > 0 && (
                        <div className="px-2.5 py-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-700">
                              {slipStatutory.dailyTaAmount > 0 &&
                              slipStatutory.fixedTaAmount > 0
                                ? `TA (Monthly + ${slipStatutory.dailyTaDays} Trips)`
                                : slipStatutory.dailyTaAmount > 0
                                  ? `Trip TA (${slipStatutory.dailyTaDays} ${slipStatutory.dailyTaDays === 1 ? 'day' : 'days'})`
                                  : 'TA (Travel Allowance)'}
                            </span>
                            <span className="font-mono-num shrink-0 font-bold text-emerald-700 tabular-nums">
                              + {formatRs(slipStatutory.taAmount)}
                            </span>
                          </div>
                          {slipDailyTa.entries.length > 0 && (
                            <div className="mt-0.5 space-y-0.5 pl-3 text-[10px] text-slate-500">
                              {slipDailyTa.entries.map((item) => (
                                <div
                                  key={item.date}
                                  className="flex items-center justify-between gap-2"
                                >
                                  <span className="truncate">
                                    ↳ {formatDisplayDate(item.date)}
                                    {item.note ? ` · ${item.note}` : ''}
                                  </span>
                                  <span className="font-mono-num shrink-0 tabular-nums">
                                    {formatRs(item.amount)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {slipStatutory.daAmount > 0 && (
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                          <span className="font-medium text-slate-700">
                            DA Allowance
                          </span>
                          <span className="font-mono-num shrink-0 font-bold text-emerald-700 tabular-nums">
                            + {formatRs(slipStatutory.daAmount)}
                          </span>
                        </div>
                      )}

                      {slipStatutory.commissionAmount > 0 && (
                        <div className="px-2.5 py-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-700">
                              Sales Commission (
                              {slipCommission.monthlyEntry &&
                              slipCommission.entries.length === 0
                                ? 'Monthly'
                                : slipCommission.monthlyEntry
                                  ? `Monthly + ${slipStatutory.commissionDays} ${
                                      slipStatutory.commissionDays === 1
                                        ? 'day'
                                        : 'days'
                                    }`
                                  : `${slipStatutory.commissionDays} ${
                                      slipStatutory.commissionDays === 1
                                        ? 'day'
                                        : 'days'
                                    }`}
                              {slipStatutory.totalSalesAmount > 0
                                ? ` · Sales ${formatRs(slipStatutory.totalSalesAmount)}`
                                : ''}
                              )
                            </span>
                            <span className="font-mono-num shrink-0 font-bold text-teal-700 tabular-nums">
                              + {formatRs(slipStatutory.commissionAmount)}
                            </span>
                          </div>
                          {(slipCommission.monthlyEntry ||
                            slipCommission.entries.length > 0) && (
                            <div className="mt-0.5 space-y-0.5 pl-3 text-[10px] text-slate-500">
                              {slipCommission.monthlyEntry && (
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate">
                                    ↳ Monthly Lump Sum
                                    {slipCommission.monthlyEntry.sales > 0
                                      ? ` · Sales ${formatRs(slipCommission.monthlyEntry.sales)}`
                                      : ''}
                                    {slipCommission.monthlyEntry.rate
                                      ? ` @ ${slipCommission.monthlyEntry.rate}%`
                                      : ''}
                                    {slipCommission.monthlyEntry.note
                                      ? ` · ${slipCommission.monthlyEntry.note}`
                                      : ''}
                                  </span>
                                  <span className="font-mono-num shrink-0 tabular-nums">
                                    {formatRs(
                                      slipCommission.monthlyEntry.commission
                                    )}
                                  </span>
                                </div>
                              )}
                              {slipCommission.entries.map((item) => (
                                <div
                                  key={item.date}
                                  className="flex items-center justify-between gap-2"
                                >
                                  <span className="truncate">
                                    ↳ {formatDisplayDate(item.date)}
                                    {item.sales > 0
                                      ? ` · Sales ${formatRs(item.sales)}`
                                      : ''}
                                    {item.note ? ` · ${item.note}` : ''}
                                  </span>
                                  <span className="font-mono-num shrink-0 tabular-nums">
                                    {formatRs(item.amount)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {slipStatutory.targetBonusAmount > 0 && (
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                          <span className="font-medium text-slate-700">
                            Sales Target Bonus (Target{' '}
                            {formatRs(slipStatutory.salesTarget)} Hit)
                          </span>
                          <span className="font-mono-num shrink-0 font-bold text-emerald-700 tabular-nums">
                            + {formatRs(slipStatutory.targetBonusAmount)}
                          </span>
                        </div>
                      )}

                      {slipStatutory.festivalBonusAmount > 0 && (
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                          <span className="font-medium text-slate-700">
                            {slipStatutory.festivalBonusLabel}
                          </span>
                          <span className="font-mono-num shrink-0 font-bold text-amber-700 tabular-nums">
                            + {formatRs(slipStatutory.festivalBonusAmount)}
                          </span>
                        </div>
                      )}

                      {slipStatutory.totalStatutoryDeductions > 0 && (
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                          <span className="font-medium text-slate-700">
                            PF / ESIC / Tax
                          </span>
                          <span className="font-mono-num shrink-0 font-bold text-rose-700 tabular-nums">
                            − {formatRs(slipStatutory.totalStatutoryDeductions)}
                          </span>
                        </div>
                      )}

                      {slipCalculation.totalAdvance > 0 && (
                        <div className="px-2.5 py-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-700">
                              Advance Taken
                            </span>
                            <span className="font-mono-num shrink-0 font-bold text-rose-700 tabular-nums">
                              − {formatRs(slipCalculation.totalAdvance)}
                            </span>
                          </div>
                          {advItems.length > 0 && (
                            <div className="mt-0.5 space-y-0.5 pl-3 text-[10px] text-slate-500">
                              {advItems.map((m) => {
                                const reason = getMoneyEntryNote(slipAccount, m);
                                return (
                                  <div
                                    key={m.id}
                                    className="flex items-center justify-between gap-2"
                                  >
                                    <span className="truncate">
                                      ↳ {formatDisplayDate(m.d)}
                                      {reason ? ` · ${reason}` : ''}
                                    </span>
                                    <span className="font-mono-num shrink-0 tabular-nums">
                                      {formatRs(m.a)}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}

                      {slipCalculation.totalLoanEmi > 0 && (
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                          <span className="font-medium text-slate-700">
                            Big Advance EMI
                          </span>
                          <span className="font-mono-num shrink-0 font-bold text-amber-700 tabular-nums">
                            − {formatRs(slipCalculation.totalLoanEmi)}
                          </span>
                        </div>
                      )}

                      {slipCalculation.totalPayment > 0 && (
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
                          <span className="font-medium text-slate-700">
                            Salary Paid
                          </span>
                          <span className="font-mono-num shrink-0 font-bold text-rose-700 tabular-nums">
                            − {formatRs(slipCalculation.totalPayment)}
                          </span>
                        </div>
                      )}

                      {!hasOpening &&
                        slipCalculation.grossEarned <= 0 &&
                        slipStatutory.taAmount <= 0 &&
                        slipCalculation.totalAdvance <= 0 &&
                        slipCalculation.totalLoanEmi <= 0 &&
                        slipCalculation.totalPayment <= 0 && (
                          <div className="px-2.5 py-1.5 text-[11px] text-slate-500">
                            No salary or advance entries recorded yet.
                          </div>
                        )}
                    </div>
                  </div>
                </div>

                {/* Final Net Payable Highlight Box */}
                <div
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 ${
                    slipNetPayable < 0
                      ? 'border-rose-300 bg-rose-50'
                      : 'border-indigo-300 bg-indigo-50/90'
                  }`}
                >
                  <span className="text-xs font-extrabold tracking-wide text-slate-900 uppercase">
                    Final Net Payable
                  </span>
                  <span
                    className={`font-mono-num text-lg font-extrabold tabular-nums ${
                      slipNetPayable < 0
                        ? 'text-rose-700'
                        : 'text-indigo-800'
                    }`}
                  >
                    {formatRs(slipNetPayable)}
                  </span>
                </div>

                {slipCalculation.loanTotalAdded > 0 && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900">
                    <span>Big Advance Remaining</span>
                    <span className="font-mono-num tabular-nums">
                      {formatRs(slipCalculation.loanRemaining)}
                    </span>
                  </div>
                )}

                {/* Formal Signature Strip */}
                <div
                  className={`grid grid-cols-2 gap-6 text-[10px] text-slate-500 ${
                    forPrint ? 'pt-10' : 'pt-3.5'
                  }`}
                >
                  <div className="border-t border-slate-300 pt-1">
                    <span className="font-semibold text-slate-700">
                      Employer Signature
                    </span>
                  </div>
                  <div className="border-t border-slate-300 pt-1 text-right">
                    <span className="font-semibold text-slate-700">
                      Employee Signature
                    </span>
                  </div>
                </div>
                <p className="text-center text-[9px] text-slate-400">
                  Generated on {formatDisplayDate(todayKey)} · Computer-generated Payslip
                </p>
              </div>
            </div>
          );

          return (
            <>
              {typeof document !== 'undefined' &&
                createPortal(
                  <div id="salary-slip-print-root">
                    {renderPaperDocument(true)}
                  </div>,
                  document.body
                )}

              <div
                className="fixed inset-0 z-[110] flex flex-col bg-slate-100 sm:items-center sm:justify-center sm:bg-black/60 sm:p-4 sm:backdrop-blur-xs dark:bg-slate-950"
                onClick={() => {
                  setAddPrinterOpen(false);
                  setPrinterPanelOpen(false);
                  setShareOpen(false);
                }}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  onClick={(e) => e.stopPropagation()}
                  className="flex h-full w-full flex-col bg-slate-100 sm:h-auto sm:max-h-[94dvh] sm:max-w-lg sm:overflow-hidden sm:rounded-2xl sm:border sm:border-slate-200 sm:shadow-2xl dark:bg-slate-950 dark:sm:border-slate-800"
                >
                  {/* Compact Top Action Bar (Close Button + Multi-Staff Selector when applicable) */}
                  <div className="flex shrink-0 items-center justify-between gap-2 px-2.5 pt-2 pt-safe">
                    {hasMultipleStaffs ? (
                      <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
                        {orderedSlipStaffs.map((staffItem, idx) => {
                          const isSelected = staffItem.id === slipAccount.id;
                          return (
                            <button
                              key={staffItem.id}
                              type="button"
                              onClick={() => setSlipTargetId(staffItem.id)}
                              className={`touch-manipulation inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
                                isSelected
                                  ? 'border-indigo-600 bg-indigo-600 text-white'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                              }`}
                            >
                              <Avatar account={staffItem} index={idx} size="sm" className="!h-5 !w-5 !text-[10px]" />
                              <span className="max-w-[110px] truncate">{staffItem.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div />
                    )}
                    <button
                      type="button"
                      aria-label="Close"
                      onClick={() => {
                        setAddPrinterOpen(false);
                        setPrinterPanelOpen(false);
                        setShareOpen(false);
                      }}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-500 shadow-2xs hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Full-Height Printable Paper Sheet View */}
                  <div className="flex-1 overflow-y-auto px-2.5 pt-2 pb-2.5 sm:px-3.5 sm:pb-3.5">
                    {renderPaperDocument(false)}
                  </div>

                  {/* Sticky Bottom Controls & Printer Setup */}
                  <div className="shrink-0 border-t border-slate-200 bg-white px-3.5 py-2.5 pb-safe dark:border-slate-800 dark:bg-slate-900">
                  {/* Printer & Print Setup Panel */}
                  {printerPanelOpen && (
                    <div className="mb-2.5 max-h-[42vh] space-y-2.5 overflow-y-auto rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3 dark:border-indigo-900/70 dark:bg-indigo-950/40">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          Printer &amp; Paper Setup
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setPrinterHint(null);
                              setAddPrinterOpen((prev) => !prev);
                            }}
                            className="flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>{addPrinterOpen ? 'Close' : 'Add Printer'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAddPrinterOpen(false);
                              setPrinterPanelOpen(false);
                            }}
                            className="rounded-lg p-1 text-slate-400 hover:bg-white/70 hover:text-slate-700 dark:hover:bg-slate-800"
                            aria-label="Close printer setup"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Paper Format Choice */}
                      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-white/90 p-1 dark:bg-slate-900/80">
                        <button
                          type="button"
                          onClick={() => handleSelectPaperSize('a4')}
                          className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                            printerConfig.paperSize === 'a4'
                              ? 'bg-indigo-600 text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                          }`}
                        >
                          A4 Full Sheet
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectPaperSize('receipt')}
                          className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                            printerConfig.paperSize === 'receipt'
                              ? 'bg-indigo-600 text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                          }`}
                        >
                          Receipt (80mm / 58mm)
                        </button>
                      </div>

                      {/* Inline Add Printer Form */}
                      {addPrinterOpen && (
                        <div className="space-y-2 rounded-xl border border-indigo-200 bg-white p-2.5 dark:border-indigo-800 dark:bg-slate-900">
                          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                            {(
                              [
                                { id: 'wifi', label: 'Wi-Fi' },
                                { id: 'bluetooth', label: 'Bluetooth' },
                                { id: 'usb', label: 'USB' },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  setNewPrinterType(opt.id);
                                  setPrinterHint(null);
                                }}
                                className={`rounded-md py-1 text-[11px] font-semibold transition ${
                                  newPrinterType === opt.id
                                    ? 'bg-white text-indigo-700 shadow-2xs dark:bg-slate-900 dark:text-indigo-300'
                                    : 'text-slate-600 dark:text-slate-400'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>

                          <input
                            type="text"
                            value={newPrinterName}
                            onChange={(e) => {
                              setNewPrinterName(e.target.value);
                              if (printerHint) setPrinterHint(null);
                            }}
                            placeholder={
                              newPrinterType === 'bluetooth'
                                ? 'Printer Name (e.g. RPP02N Thermal)'
                                : newPrinterType === 'usb'
                                  ? 'Printer Name (e.g. Canon LBP2900)'
                                  : 'Printer Name (e.g. HP LaserJet Wi-Fi)'
                            }
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                          />

                          {newPrinterType === 'wifi' && (
                            <input
                              type="text"
                              value={newPrinterAddress}
                              onChange={(e) => setNewPrinterAddress(e.target.value)}
                              placeholder="Optional IP / Host (e.g. 192.168.1.50)"
                              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                            />
                          )}

                          {newPrinterType === 'bluetooth' && (
                            <button
                              type="button"
                              disabled={slipBusy !== null}
                              onClick={() => void handleScanBluetoothPrinter()}
                              className="flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                            >
                              <Bluetooth className="h-3.5 w-3.5" />
                              <span>
                                {slipBusy === 'bt'
                                  ? 'Scanning Nearby…'
                                  : 'Scan Nearby Bluetooth Printer'}
                              </span>
                            </button>
                          )}

                          {printerHint && (
                            <p className="rounded-lg bg-amber-50 px-2 py-1.5 text-[10px] leading-snug font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                              {printerHint}
                            </p>
                          )}

                          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setAddPrinterOpen(false);
                                setPrinterHint(null);
                              }}
                              className="rounded-lg border border-slate-200 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveManualPrinter}
                              className="rounded-lg bg-indigo-600 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                            >
                              Save Printer
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Saved Printers Selector List */}
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => handleSelectSavedPrinter('system-default')}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                            printerConfig.selectedPrinterId === 'system-default'
                              ? 'border-indigo-500 bg-white ring-1 ring-indigo-500/30 dark:bg-slate-900'
                              : 'border-slate-200/90 bg-white/80 hover:bg-white dark:border-slate-700 dark:bg-slate-900/70'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="block truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                              System Printer (Wi-Fi / USB / OS)
                            </span>
                            <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                              Uses phone/PC Print Manager
                            </span>
                          </div>
                          {printerConfig.selectedPrinterId === 'system-default' && (
                            <Check className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                          )}
                        </button>

                        {printerConfig.printers.map((pr) => {
                          const isSelected =
                            printerConfig.selectedPrinterId === pr.id;
                          const typeTag =
                            pr.type === 'bluetooth'
                              ? 'Bluetooth'
                              : pr.type === 'usb'
                                ? 'USB'
                                : 'Wi-Fi';
                          return (
                            <div
                              key={pr.id}
                              className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                                isSelected
                                  ? 'border-indigo-500 bg-white ring-1 ring-indigo-500/30 dark:bg-slate-900'
                                  : 'border-slate-200/90 bg-white/80 dark:border-slate-700 dark:bg-slate-900/70'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleSelectSavedPrinter(pr.id)}
                                className="min-w-0 flex-1 text-left"
                              >
                                <span className="block truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                                  {pr.name}
                                </span>
                                <span className="block truncate text-[10px] text-slate-500 dark:text-slate-400">
                                  {typeTag}
                                  {pr.address ? ` · ${pr.address}` : ''}
                                  {btDeviceMapRef.current[pr.id]
                                    ? ' · Live Connected'
                                    : ''}
                                </span>
                              </button>
                              <div className="flex shrink-0 items-center gap-1">
                                {isSelected && (
                                  <Check className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSavedPrinter(pr.id)}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                                  aria-label={`Remove ${pr.name}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Primary Print Trigger */}
                      <button
                        type="button"
                        disabled={slipBusy !== null}
                        onClick={() => void handlePrintWithSelectedPrinter()}
                        className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                      >
                        <Printer className="h-4 w-4 shrink-0" />
                        <span className="truncate">
                          {slipBusy === 'bt'
                            ? 'Printing…'
                            : selectedPrinterObj
                              ? `Print Now (${selectedPrinterObj.name})`
                              : 'Select Printer & Print'}
                        </span>
                      </button>
                    </div>
                  )}

                  {/* Clean 3-Button Action Row: Print | PDF | WhatsApp */}
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={slipBusy !== null}
                      onClick={() => {
                        setPrinterPanelOpen((prev) => {
                          if (prev) setAddPrinterOpen(false);
                          return !prev;
                        });
                      }}
                      className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition disabled:opacity-60 ${
                        printerPanelOpen
                          ? 'bg-indigo-700 text-white ring-2 ring-indigo-300 dark:ring-indigo-700'
                          : 'bg-indigo-600 text-white hover:bg-indigo-700'
                      }`}
                    >
                      <Printer className="h-4 w-4 shrink-0" />
                      <span>Print</span>
                    </button>
                    <button
                      type="button"
                      disabled={slipBusy !== null}
                      onClick={handleDownloadSlipPdf}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <Download className="h-4 w-4 shrink-0" />
                      <span>{slipBusy === 'pdf' ? 'Saving…' : 'PDF'}</span>
                    </button>
                    <a
                      href={slipWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="touch-manipulation flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 active:scale-[0.98]"
                    >
                      <Share2 className="h-4 w-4 shrink-0" />
                      <span>WhatsApp</span>
                    </a>
                  </div>
                  </div>
                </div>
              </div>
            </>
          );
        })()}

      {/* Save Confirmation Toast */}
      {toastMessage && (
        <div
          className={`${
            isEmbedded ? 'absolute' : 'fixed'
          } inset-x-4 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-xl dark:border-slate-700 dark:bg-slate-800 ${
            shareOpen ? 'top-4' : 'bottom-18'
          }`}
        >
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
