import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  CalendarDays,
  ChevronDown,
  Clapperboard,
  Eye,
  ImagePlus,
  IndianRupee,
  Lock,
  Moon,
  Send,
  ShieldCheck,
  Store,
  Sun,
  Type,
  UserCircle2,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { auth, googleProvider } from './firebase';
import { AccountModal } from './components/AccountModal';
import { AdBanner, initAdSense } from './components/AdBanner';
import { Avatar } from './components/Avatar';
import { BackupCard } from './components/BackupCard';
import { CalendarCard } from './components/CalendarCard';
import { DaySheetModal } from './components/DaySheetModal';
import { HisabCard } from './components/HisabCard';
import { LedgerCard } from './components/LedgerCard';
import {
  InAppShareRecipient,
  LedgerShareModal,
} from './components/LedgerShareModal';
import {
  LegalInfoModal,
  LegalInquiryType,
  LegalTab,
} from './components/LegalInfoModal';
import {
  OfflineIndicator,
  PWAUpdateToast,
} from './components/PWAComponents';
import { CloudShopDemoModal } from './components/CloudShopDemoModal';
import { DeveloperStaffInspectorModal } from './components/DeveloperStaffInspectorModal';
import { DataLockStatusCard } from './components/DataLockStatusCard';
import { LoanEmiModal } from './components/LoanEmiSection';
import { ShopTeamModal } from './components/ShopTeamModal';
import { StaffBasedPreview } from './components/StaffBasedPreview';
import { StaffTargetBonusSavePayload } from './components/SalesTargetBonusModal';
import {
  loadLocalCashCounter,
  saveLocalCashCounter,
  saveShopCashCounterDayInCloud,
  subscribeShopCashCounter,
} from './utils/cashCounterService';
import {
  accountsToInspectorEntries,
  sanitizeDaysMap,
  sanitizeMoneyEntries,
} from './utils/staffInspectorAdapter';
import { StaffSelfServiceCard } from './components/StaffSelfServiceCard';
import { StoryComposerModal } from './components/StoryComposerModal';
import { StoryViewerModal } from './components/StoryViewerModal';
import {
  Account,
  AttendanceStatus,
  BusinessSetupProfile,
  DataMismatchItem,
  DayEntry,
  LocalShop,
  MoneyEntry,
  PersonalStaffAccountDoc,
  RootState,
  SalaryRule,
  ShopCashCounterDay,
  ShopDoc,
  ShopExpenseAccount,
  ShopMemberDoc,
  ShopRequestDoc,
  ShopRole,
  ShopShareDoc,
  ShopTradeType,
  StaffDirectoryCard,
  Story,
  StoryMediaType,
  ThemeMode,
  UserAccountType,
  UserShopSummary,
} from './types';
import {
  loadBusinessProfile,
  saveBusinessProfile,
} from './utils/businessCompliance';
import {
  clearBusinessCloudShopId,
  clearCloudShopFromAllBusinesses,
  getBusinessCloudShopId,
  getBusinessWorkspaceKey,
  loadIsolatedPayrollRoot,
  saveIsolatedPayrollRoot,
  setBusinessCloudShopId,
  shouldIsolateFromLegacyCloudShop,
} from './utils/businessPayrollStore';
import { resolveActiveDomain } from './utils/businessDomain';
import {
  OnboardingGooglePayload,
  WelcomeSetupModal,
} from './components/WelcomeSetupModal';
import { LandlordWorkspace } from './components/workspaces/LandlordWorkspace';
import { CoachingWorkspace } from './components/workspaces/CoachingWorkspace';
import { HospitalityWorkspace } from './components/workspaces/HospitalityWorkspace';
import { ContractorWorkspace } from './components/workspaces/ContractorWorkspace';
import { TransportWorkspace } from './components/workspaces/TransportWorkspace';
import {
  ACTIVE_TENANT_UID_KEY,
  clearAllTenantLocalData,
  syncCoachingWorkspaceFromWizard,
  syncContractorWorkspaceFromWizard,
  syncHospitalityWorkspaceFromWizard,
  syncLandlordWorkspaceFromWizard,
  syncTransportWorkspaceFromWizard,
} from './utils/workspaceStore';
import {
  DEFAULT_26_SALARY_RULE,
  DEFAULT_SALARY_RULE_STORAGE_KEY,
  SAL_LOAN_DEFAULT_EMI_KEY,
  SAL_RULE_BASIS_KEY,
  SAL_RULE_DAYS_KEY,
  SAL_RULE_RATE_KEY,
  STORAGE_KEY,
  THEME_KEY,
  applySalaryRuleToSalMap,
  applyStaffSalaryInputToSalMap,
  buildLedgerStatementText,
  calculateMonthSummary,
  formatRs,
  formatTimeShort,
  getAccountSalaryRule,
  getFallbackRoot,
  getLiveStories,
  hasRecordsBeforeFreshStart,
  initOrLoadDefaultSalaryRule,
  isLegacyDefaultRuleFor26Migration,
  isLegacySalMapFor26Migration,
  isRegularMoneyEntry,
  isValidMobileNumber,
  loadRootAsync,
  makeDateKey,
  markShopSalaryRuleConfirmed,
  normalizeMobileNumber,
  pruneDaysBeforeDate,
  pruneMoneyBeforeYM,
  pruneSalBeforeYM,
  readStaffSalaryInputFromSalMap,
  resolveEffectivePermissions,
  sanitizeSalaryRule,
  saveDefaultSalaryRule,
  saveRootAsync,
} from './utils/hazri';
import { deleteMediaBlob } from './utils/mediaStore';
import {
  addShopStaff,
  createPersonalStaffAccount,
  createShopWorkspace,
  deleteInAppShare,
  deletePersonalStaffAccount,
  deleteShopRequest,
  deleteShopStaff,
  deleteShopWorkspace,
  deleteShopkeeperData,
  ensureUserDoc,
  joinShopByCode,
  leaveShopWorkspace,
  loadActiveShopContext,
  loadPersonalStaffAccounts,
  loadUserShops,
  lockShopDate,
  regenerateShopJoinCode,
  removeJoinedShopFromUser,
  renameShopBranch,
  reviewShopRequest,
  saveOwnerStaffPatch,
  saveStaffDirectoryProfile,
  saveStaffSelfAttendance,
  saveStaffSelfData,
  saveStaffSelfProfile,
  saveUserAccountCategory,
  saveUserBusinessProfile,
  sendInAppShare,
  setMemberRole,
  submitShopRequest,
  subscribeShopWorkspace,
  switchActiveShop,
  syncPersonalAccountToJoinedShop,
  toggleFollowTeammate,
  updateManagerPermissions,
  updatePendingPunchOut,
  updatePersonalStaffAccount,
  updateShopBusinessProfile,
  updateShopCloseTime,
  updateShopDefaultSalaryRule,
  updateShopOwnerPhone,
} from './utils/shopService';
import {
  createShopExpenseAccountCloud,
  deleteShopExpenseAccountCloud,
  loadLocalShopExpenses,
  saveLocalShopExpenses,
  subscribeShopExpenseAccounts,
  updateShopExpenseAccountCloud,
} from './utils/shopExpenseService';
import { WorkspaceSwitcherModal } from './components/WorkspaceSwitcherModal';
import { buildBusinessProfileFromWizard } from './utils/businessCompliance';
import {
  buildMismatchResolutionPatch,
  buildStaffEffectiveAccount,
  computeAccountMismatches,
  computeSmartClosingStatus,
  getNowHHMM,
  isDateLockedForShop,
  mismatchToRequestStatus,
} from './utils/dataLock';

type MobileTab = 'calendar' | 'hisab' | 'backup';

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  if (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

function pickNewerBusinessProfile(
  cloudBiz: BusinessSetupProfile | null | undefined,
  localBiz: BusinessSetupProfile | null | undefined
): BusinessSetupProfile | null {
  if (cloudBiz && localBiz) {
    const localTs = Number(localBiz.updatedAt) || 0;
    const cloudTs = Number(cloudBiz.updatedAt) || 0;
    if (localTs >= cloudTs) {
      return {
        ...cloudBiz,
        ...localBiz,
        cloudShopId: localBiz.cloudShopId || cloudBiz.cloudShopId,
      };
    }
    return {
      ...localBiz,
      ...cloudBiz,
      cloudShopId: cloudBiz.cloudShopId || localBiz.cloudShopId,
    };
  }
  return cloudBiz || localBiz || null;
}

function resolveBestOwnedShopId(
  ownedShops: UserShopSummary[],
  candidates: Array<string | null | undefined>,
  allowNewestFallback = true
): string {
  const ownedIds = new Set(ownedShops.map((s) => s.shop.shopId));
  for (const cand of candidates) {
    if (cand && (ownedIds.size === 0 || ownedIds.has(cand))) {
      return cand;
    }
  }
  return allowNewestFallback ? ownedShops[0]?.shop.shopId || '' : '';
}

export default function App() {
  const hadDeviceDefaultOnBootRef = useRef<boolean>(
    (() => {
      try {
        return Boolean(localStorage.getItem(DEFAULT_SALARY_RULE_STORAGE_KEY));
      } catch {
        return false;
      }
    })()
  );
  const [defaultSalaryRule, setDefaultSalaryRule] = useState<SalaryRule>(() =>
    initOrLoadDefaultSalaryRule()
  );
  const [root, setRoot] = useState<RootState>(() => getFallbackRoot());
  const [hydrated, setHydrated] = useState(false);
  const [publicTrackConfig, setPublicTrackConfig] = useState<{
    active: boolean;
    centerId: string;
    awb: string;
  }>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const trackParam = (params.get('track') || '').trim();
      const awbParam = (params.get('awb') || '').trim();
      if (trackParam || awbParam) {
        return { active: true, centerId: trackParam, awb: awbParam };
      }
    } catch {
      // ignore
    }
    return { active: false, centerId: '', awb: '' };
  });
  const [showWelcome, setShowWelcome] = useState<boolean>(() => {
    try {
      return (
        !localStorage.getItem(STORAGE_KEY) ||
        !localStorage.getItem('meri_hazri_welcome_auth_v2')
      );
    } catch {
      return true;
    }
  });
  const onboardingInFlightRef = useRef<boolean>(false);
  const [onboardingBusy, setOnboardingBusy] = useState<boolean>(false);
  const lastAuthUidRef = useRef<string | null>(null);
  const syncedLocalStaffKeysRef = useRef<Set<string>>(new Set());
  const activeShopIdRef = useRef<string>('');
  const lastLockedCloudKeyRef = useRef<string>('');
  const rootRef = useRef<RootState>(root);
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [mobileTab, setMobileTab] = useState<MobileTab>('calendar');
  const [shopViewMode, setShopViewMode] = useState<'all' | 'single'>('all');
  const [businessProfile, setBusinessProfile] =
    useState<BusinessSetupProfile | null>(() =>
      publicTrackConfig.active ? null : loadBusinessProfile()
    );
  const [isolatedBizKey, setIsolatedBizKey] = useState<string | null>(() => {
    if (publicTrackConfig.active) return null;
    try {
      const savedCat = localStorage.getItem('meri_hazri_role_category_v1');
      if (savedCat === 'staff') return null;
    } catch {
      // ignore
    }
    const saved = loadBusinessProfile();
    return shouldIsolateFromLegacyCloudShop(saved)
      ? getBusinessWorkspaceKey(saved)
      : null;
  });
  const [businessSwitcherMode, setBusinessSwitcherMode] = useState(false);
  const [workspaceSwitcherOpen, setWorkspaceSwitcherOpen] = useState(false);
  const [workspaceSwitcherTab, setWorkspaceSwitcherTab] = useState<
    'owner' | 'staff'
  >('owner');
  const [openDedicatedProfile, setOpenDedicatedProfile] = useState(false);
  const [targetTabRequest, setTargetTabRequest] = useState<{
    tab: 'calendar' | 'duty' | 'salary' | 'ledger' | 'profile';
    dateKey?: string;
    openDaySheet?: boolean;
    seq: number;
  } | null>(null);

  const openBusinessSwitcher = useCallback(() => {
    if (auth.currentUser) {
      const currentlyStaff = rootRef.current.userType === 'staff';
      setWorkspaceSwitcherTab(currentlyStaff ? 'staff' : 'owner');
      setWorkspaceSwitcherOpen(true);
      return;
    }
    setBusinessSwitcherMode(true);
    setShowWelcome(true);
  }, []);

  const activateIsolatedPayrollWorkspace = useCallback(
    (profile: BusinessSetupProfile, rule: SalaryRule) => {
      const bizKey = getBusinessWorkspaceKey(profile);
      if (!bizKey) return;
      // Detach any previously attached legacy Cloud Shop (e.g. Fashion Hub)
      setShop(null);
      setMember(null);
      setShopDirectory([]);
      setShopAccounts([]);
      setSelectedCloudStaffId('');
      setShopViewMode('all');
      const freshRoot = loadIsolatedPayrollRoot(bizKey, profile, rule);
      setIsolatedBizKey(bizKey);
      setRoot(freshRoot);
    },
    []
  );

  const handleUpdateBusinessProfile = useCallback(
    (next: BusinessSetupProfile) => {
      const prevTypeId = businessProfile?.businessTypeId;
      const isSameBusinessType =
        !prevTypeId || prevTypeId === next.businessTypeId;
      const liveShopId = isSameBusinessType ? activeShopIdRef.current : '';
      const preservedCloudShopId =
        liveShopId ||
        (isSameBusinessType
          ? getBusinessCloudShopId(next.businessTypeId) ||
            businessProfile?.cloudShopId ||
            next.cloudShopId
          : getBusinessCloudShopId(next.businessTypeId) || next.cloudShopId) ||
        undefined;
      const mergedNext: BusinessSetupProfile = preservedCloudShopId
        ? {
            ...next,
            cloudShopId: preservedCloudShopId,
            updatedAt: Date.now(),
          }
        : {
            ...next,
            updatedAt: Date.now(),
          };
      saveBusinessProfile(mergedNext);
      setBusinessProfile(mergedNext);
      if (auth.currentUser) {
        void saveUserBusinessProfile(auth.currentUser, mergedNext);
      }
      if (mergedNext.cloudShopId) {
        void updateShopBusinessProfile(mergedNext.cloudShopId, mergedNext);
        setUserShops((prev) =>
          prev.map((item) =>
            item.shop.shopId === mergedNext.cloudShopId
              ? {
                  ...item,
                  shop: {
                    ...item.shop,
                    businessProfile: mergedNext,
                  },
                }
              : item
          )
        );
      } else if (mergedNext.shopTradeType) {
        setRoot((prev) => {
          if (!prev.shops || prev.shops.length === 0) return prev;
          const targetId = prev.activeShopId || prev.shops[0]?.id;
          return {
            ...prev,
            shops: prev.shops.map((s) =>
              s.id === targetId
                ? { ...s, tradeType: mergedNext.shopTradeType }
                : s
            ),
          };
        });
      }

      if (shouldIsolateFromLegacyCloudShop(mergedNext)) {
        const nextBizKey = getBusinessWorkspaceKey(mergedNext);
        if (isSameBusinessType) {
          // NEVER detach active cloud shop or wipe staff when editing the current business profile!
          if (nextBizKey && isolatedBizKey !== nextBizKey) {
            setIsolatedBizKey(nextBizKey);
          }
          const nextName =
            (mergedNext.businessDisplayName || '').trim() ||
            (mergedNext.businessSubType || '').trim() ||
            (mergedNext.businessTypeLabel || '').trim();
          setRoot((prev) => ({
            ...prev,
            businessProfile: mergedNext,
            shops:
              nextName && prev.shops && prev.shops.length > 0
                ? prev.shops.map((s, idx) =>
                    idx === 0 || s.id === prev.activeShopId
                      ? { ...s, name: nextName }
                      : s
                  )
                : prev.shops,
            accts: nextName
              ? prev.accts.map((a) =>
                  a.roleLabel === 'owner' ? { ...a, name: nextName } : a
                )
              : prev.accts,
          }));
          return;
        }
        activateIsolatedPayrollWorkspace(mergedNext, defaultSalaryRule);
        return;
      }

      setIsolatedBizKey(null);
      setRoot((prev) => ({
        ...prev,
        businessProfile: mergedNext,
      }));
    },
    [
      activateIsolatedPayrollWorkspace,
      businessProfile?.businessTypeId,
      businessProfile?.cloudShopId,
      defaultSalaryRule,
      isolatedBizKey,
    ]
  );

  const getLiveToday = useCallback(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = d.getMonth();
    return {
      y,
      m,
      key: makeDateKey(y, m, d.getDate()),
    };
  }, []);

  const initialToday = useMemo(() => getLiveToday(), [getLiveToday]);
  const [todayKey, setTodayKey] = useState<string>(initialToday.key);
  const [year, setYear] = useState<number>(initialToday.y);
  const [monthIndex, setMonthIndex] = useState<number>(initialToday.m);
  const [manualUpToDate, setManualUpToDate] = useState<{
    accountId: string;
    ym: string;
    date: string;
  } | null>(null);
  const currentAccountIdRef = useRef<string>('');
  const [resumeTick, setResumeTick] = useState<number>(0);

  const resetToCurrentMonth = useCallback(() => {
    const live = getLiveToday();
    setTodayKey(live.key);
    setYear(live.y);
    setMonthIndex(live.m);
    setManualUpToDate(null);
    setSelectedDateKey(null);
  }, [getLiveToday]);

  const handleJumpToMonthYear = useCallback(
    (nextYear: number, nextMonthIndex: number) => {
      setYear(nextYear);
      setMonthIndex(nextMonthIndex);
      setManualUpToDate(null);
    },
    []
  );

  const handleChangeUpToDate = useCallback((nextDateKey: string) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(nextDateKey);
    if (match) {
      const parsedYear = parseInt(match[1], 10);
      const parsedMonth = parseInt(match[2], 10) - 1;
      if (
        parsedYear >= 1970 &&
        parsedYear <= 2100 &&
        parsedMonth >= 0 &&
        parsedMonth <= 11
      ) {
        setYear(parsedYear);
        setMonthIndex(parsedMonth);
        setManualUpToDate({
          accountId: currentAccountIdRef.current,
          ym: `${match[1]}-${match[2]}`,
          date: nextDateKey,
        });
        return;
      }
    }
    setManualUpToDate({
      accountId: currentAccountIdRef.current,
      ym: nextDateKey.slice(0, 7),
      date: nextDateKey,
    });
  }, []);

  // Whenever the app is exited/minimized and reopened (mobile PWA / browser resume),
  // always default back to the current real-world month and today's hisab date.
  useEffect(() => {
    let wasHidden = document.visibilityState === 'hidden';

    const handleResume = () => {
      resetToCurrentMonth();
      setResumeTick((t) => t + 1);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        wasHidden = true;
      } else if (document.visibilityState === 'visible' && wasHidden) {
        wasHidden = false;
        handleResume();
      }
    };

    const handlePageHide = () => {
      wasHidden = true;
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted || wasHidden) {
        wasHidden = false;
        handleResume();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [resetToCurrentMonth]);

  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [accountModal, setAccountModal] = useState<{
    open: boolean;
    mode: 'list' | 'add' | 'edit';
  }>({ open: false, mode: 'list' });
  const [storyComposerOpen, setStoryComposerOpen] = useState(false);
  const [storyComposerMode, setStoryComposerMode] =
    useState<StoryMediaType>('photo');
  const [storyViewerAccountId, setStoryViewerAccountId] = useState<
    string | null
  >(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [ledgerShareOpen, setLedgerShareOpen] = useState(false);
  const [shopTeamOpen, setShopTeamOpen] = useState(false);
  const [loanModalOpen, setLoanModalOpen] = useState(false);
  const [shopTeamInitialTab, setShopTeamInitialTab] = useState<
    'team' | 'share'
  >('team');
  const [, setViewedStoryIds] = useState<Record<string, boolean>>({});

  // Multi-user Shop Cloud State (Firebase Auth + Firestore RBAC)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const isDevPreviewHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.startsWith('ais-dev-'));
  const isVerifiedDeveloper = Boolean(
    firebaseUser?.emailVerified &&
      (firebaseUser.email || '').trim().toLowerCase() ===
        'princeorviel@gmail.com'
  );
  const canAccessDeveloperSandbox = isDevPreviewHost || isVerifiedDeveloper;

  const [devDemoOpen, setDevDemoOpen] = useState<boolean>(() => {
    if (!isDevPreviewHost) return false;
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('devdemo') === '1';
    } catch {
      return false;
    }
  });
  const [staffInspectorState, setStaffInspectorState] = useState<{
    open: boolean;
    staffId?: string;
  }>({ open: false });

  useEffect(() => {
    if (!canAccessDeveloperSandbox) {
      setDevDemoOpen(false);
      setStaffInspectorState({ open: false });
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === 'd'
      ) {
        e.preventDefault();
        setStaffInspectorState((prev) => ({ open: !prev.open }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canAccessDeveloperSandbox]);
  const [shop, setShop] = useState<ShopDoc | null>(null);
  const [member, setMember] = useState<ShopMemberDoc | null>(null);
  const [userShops, setUserShops] = useState<UserShopSummary[]>([]);
  const [personalStaffAccounts, setPersonalStaffAccounts] = useState<
    PersonalStaffAccountDoc[]
  >([]);
  const [activePersonalAccountId, setActivePersonalAccountId] =
    useState<string>('');
  const lastSavedPersonalSigRef = useRef<string>('');
  const [shopDirectory, setShopDirectory] = useState<StaffDirectoryCard[]>([]);
  const [shopAccounts, setShopAccounts] = useState<Account[]>([]);
  const [followedStaffIds, setFollowedStaffIds] = useState<Set<string>>(
    () => new Set()
  );
  const [shopShares, setShopShares] = useState<ShopShareDoc[]>([]);
  const [shopMembers, setShopMembers] = useState<ShopMemberDoc[]>([]);
  const [shopRequests, setShopRequests] = useState<ShopRequestDoc[]>([]);
  const [selectedCloudStaffId, setSelectedCloudStaffId] = useState<string>('');
  const [nowHHMM, setNowHHMM] = useState<string>(() => getNowHHMM());
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);
  const [legalInquiryType, setLegalInquiryType] =
    useState<LegalInquiryType>('Suggestion');
  const openLegalModal = useCallback(
    (tab: LegalTab, inquiryType?: LegalInquiryType) => {
      if (inquiryType) setLegalInquiryType(inquiryType);
      setLegalTab(tab);
    },
    []
  );
  const [staffPreviewMode, setStaffPreviewMode] = useState<boolean>(true);

  const setUiMode = (isStaff: boolean) => {
    setStaffPreviewMode(isStaff);
    try {
      localStorage.setItem('meri_hazri_ui_mode', isStaff ? 'staff' : 'owner');
    } catch {
      // ignore
    }
  };

  const openShopTeam = (tab: 'team' | 'share' = 'team') => {
    setShopTeamInitialTab(tab);
    setShopTeamOpen(true);
  };

  const lastTapRef = useRef<number>(0);
  const workspaceUnsubRef = useRef<(() => void) | null>(null);

  // Sync theme with <html> class and mobile status-bar theme-color
  useEffect(() => {
    const el = document.documentElement;
    if (theme === 'dark') {
      el.classList.add('dark');
    } else {
      el.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        theme === 'dark' ? '#0f172a' : '#4338ca'
      );
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Handle PWA Home Screen App Shortcuts (?tab=calendar|hisab|backup, ?open=shop, ?page=privacy|terms|about|contact)
  useEffect(() => {
    initAdSense();
    try {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get('tab');
      if (
        tabParam === 'calendar' ||
        tabParam === 'hisab' ||
        tabParam === 'backup'
      ) {
        setMobileTab(tabParam);
      }
      if (params.get('open') === 'shop') {
        openShopTeam('team');
      }
      const pageParam = params.get('page');
      if (
        pageParam === 'about' ||
        pageParam === 'privacy' ||
        pageParam === 'terms' ||
        pageParam === 'contact'
      ) {
        setLegalTab(pageParam);
      }
    } catch {
      // ignore
    }
  }, []);

  // Initial E2EE storage unseal + one-time migration of legacy working_days / 25-day default to salary/26
  useEffect(() => {
    let active = true;
    void loadRootAsync().then((loaded) => {
      if (!active) return;
      let resolvedDefault = defaultSalaryRule;
      if (
        !hadDeviceDefaultOnBootRef.current &&
        loaded.defaultSalaryRule &&
        !isLegacyDefaultRuleFor26Migration(loaded.defaultSalaryRule)
      ) {
        resolvedDefault = saveDefaultSalaryRule(loaded.defaultSalaryRule);
        setDefaultSalaryRule(resolvedDefault);
      }

      let migratedAccts = loaded.accts;
      try {
        const acctsMigKey = 'meri_hazri_accts_migrated_26_v2';
        if (localStorage.getItem(acctsMigKey) !== '1') {
          localStorage.setItem(acctsMigKey, '1');
          migratedAccts = migratedAccts.map((a) =>
            isLegacySalMapFor26Migration(a.sal)
              ? { ...a, sal: applySalaryRuleToSalMap(a.sal, DEFAULT_26_SALARY_RULE) }
              : a
          );
        }
        const freshNovKey = 'meri_hazri_fresh_start_2026_11_v1';
        if (localStorage.getItem(freshNovKey) !== '1') {
          localStorage.setItem(freshNovKey, '1');
          migratedAccts = migratedAccts.map((a) =>
            hasRecordsBeforeFreshStart(a)
              ? {
                  ...a,
                  days: pruneDaysBeforeDate(a.days),
                  money: pruneMoneyBeforeYM(a.money),
                  sal: pruneSalBeforeYM(a.sal),
                }
              : a
          );
        }
      } catch {
        // ignore storage errors
      }

      const unlockedAccts = migratedAccts.map((a) =>
        a.pin || a.e2ee ? { ...a, pin: '', e2ee: undefined } : a
      );

      const savedLocalRole = (() => {
        try {
          return localStorage.getItem('meri_hazri_role_category_v1');
        } catch {
          return null;
        }
      })();
      const savedBizOnBoot = loadBusinessProfile();
      if (
        savedLocalRole !== 'staff' &&
        savedBizOnBoot &&
        shouldIsolateFromLegacyCloudShop(savedBizOnBoot)
      ) {
        const bootBizKey = getBusinessWorkspaceKey(savedBizOnBoot);
        if (bootBizKey) {
          setIsolatedBizKey(bootBizKey);
          setRoot(
            loadIsolatedPayrollRoot(
              bootBizKey,
              savedBizOnBoot,
              resolvedDefault
            )
          );
          setHydrated(true);
          return;
        }
      }

      setRoot({
        ...loaded,
        accts: unlockedAccts,
        defaultSalaryRule: resolvedDefault,
      });
      setHydrated(true);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep a fresh ref to root for non-stale cloud<->local staff rescue
  useEffect(() => {
    rootRef.current = root;
  }, [root]);

  // Persist local root state to localStorage (isolated per business when active; never touch during public tracking view)
  useEffect(() => {
    if (!hydrated || publicTrackConfig.active) return;
    if (isolatedBizKey) {
      saveIsolatedPayrollRoot(isolatedBizKey, root);
      return;
    }
    void saveRootAsync(root, {});
  }, [root, hydrated, isolatedBizKey, publicTrackConfig.active]);

  // Firebase Auth listener + load active shop workspace (strictly clears prior user state on switch)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      const nextUid = user?.uid || null;
      const isSameSignedInUser =
        nextUid !== null && lastAuthUidRef.current === nextUid;
      let storedUid: string | null = null;
      try {
        storedUid = localStorage.getItem(ACTIVE_TENANT_UID_KEY);
      } catch {
        storedUid = null;
      }
      if (storedUid && nextUid && storedUid !== nextUid) {
        clearAllTenantLocalData();
        setRoot(getFallbackRoot());
        setBusinessProfile(null);
        setIsolatedBizKey(null);
      }
      if (nextUid) {
        try {
          localStorage.setItem(ACTIVE_TENANT_UID_KEY, nextUid);
        } catch {
          // ignore
        }
      }
      lastAuthUidRef.current = nextUid;
      setFirebaseUser(user);
      setAuthLoading(false);
      if (onboardingInFlightRef.current || isSameSignedInUser) {
        return;
      }
      setShop(null);
      setMember(null);
      setUserShops([]);
      setShopDirectory([]);
      setShopAccounts([]);
      setFollowedStaffIds(new Set());
      setShopShares([]);
      setShopMembers([]);
      setShopRequests([]);
      setSelectedCloudStaffId('');
      setSelectedDateKey(null);
      setLedgerShareOpen(false);
      setStoryViewerAccountId(null);
      if (!user) {
        setPersonalStaffAccounts([]);
        setActivePersonalAccountId('');
        lastSavedPersonalSigRef.current = '';
        return;
      }

      const isKnownSameDeviceTenant = Boolean(storedUid && storedUid === nextUid);

      void (async () => {
        try {
          const {
            activeShopId,
            shopIds,
            userType: savedCloudCategory,
            businessProfile: cloudBiz,
          } = await ensureUserDoc(user);
          const [shopsList, personalList] = await Promise.all([
            loadUserShops(user, shopIds),
            loadPersonalStaffAccounts(user),
          ]);
          setUserShops(shopsList);
          setPersonalStaffAccounts(personalList);

          const savedLocalCategory = (() => {
            if (!isKnownSameDeviceTenant && storedUid) return undefined;
            try {
              const raw = localStorage.getItem('meri_hazri_role_category_v1');
              return raw === 'shopkeeper' || raw === 'staff' ? raw : undefined;
            } catch {
              return undefined;
            }
          })();
          const allowShopkeeperAutoOpen = (() => {
            try {
              return (
                localStorage.getItem('meri_hazri_shopkeeper_active_v1') === '1'
              );
            } catch {
              return false;
            }
          })();
          const ownedShops = shopsList.filter(
            (s) => s.role === 'owner' || s.role === 'manager'
          );
          const staffShops = shopsList.filter((s) => s.role === 'staff');
          const hasOwnedShop = ownedShops.length > 0;
          const isCloudStaffAccount =
            !hasOwnedShop &&
            !cloudBiz &&
            (savedCloudCategory === 'staff' ||
              staffShops.length > 0 ||
              personalList.length > 0);

          const hasCloudAccountData =
            hasOwnedShop || Boolean(cloudBiz) || isCloudStaffAccount;
          // Only trust device-local business profile if it clearly belongs to this UID
          // or if a brand-new user with zero cloud data is signing in for the first time.
          const canUseLocalBiz =
            !isCloudStaffAccount &&
            (isKnownSameDeviceTenant || (!storedUid && !hasCloudAccountData));
          const localBiz = canUseLocalBiz ? loadBusinessProfile() : null;
          const savedBiz = isCloudStaffAccount
            ? undefined
            : pickNewerBusinessProfile(cloudBiz, localBiz);
          if (savedBiz) {
            saveBusinessProfile(savedBiz);
            setBusinessProfile(savedBiz);
            const cloudTs = Number(cloudBiz?.updatedAt) || 0;
            const localTs = Number(localBiz?.updatedAt) || 0;
            if (canUseLocalBiz && localBiz && (!cloudBiz || localTs > cloudTs)) {
              void saveUserBusinessProfile(user, savedBiz);
            }
          } else if (isCloudStaffAccount || savedLocalCategory === 'staff') {
            setBusinessProfile(null);
            setIsolatedBizKey(null);
          }

          const effectiveCategory: UserAccountType | undefined =
            isCloudStaffAccount || savedLocalCategory === 'staff'
              ? 'staff'
              : hasOwnedShop ||
                  Boolean(cloudBiz) ||
                  savedLocalCategory === 'shopkeeper' ||
                  Boolean(savedBiz)
                ? 'shopkeeper'
                : savedCloudCategory;

          if (effectiveCategory === 'shopkeeper') {
            setShopViewMode('all');
            setRoot((prev) =>
              prev.userType === 'shopkeeper'
                ? prev
                : { ...prev, userType: 'shopkeeper' }
            );
            if (savedCloudCategory !== 'shopkeeper') {
              void saveUserAccountCategory(user, 'shopkeeper');
            }
          } else if (effectiveCategory === 'staff') {
            setIsolatedBizKey(null);
            setBusinessProfile(null);
            setRoot((prev) =>
              prev.userType === 'staff'
                ? prev
                : { ...prev, userType: 'staff' }
            );
          }

          // If this is a returning signed-in account, ensure welcome wizard stays closed
          if (
            savedCloudCategory ||
            cloudBiz ||
            shopsList.length > 0 ||
            personalList.length > 0
          ) {
            try {
              localStorage.setItem('meri_hazri_welcome_auth_v2', '1');
              if (effectiveCategory) {
                localStorage.setItem(
                  'meri_hazri_role_category_v1',
                  effectiveCategory
                );
                if (effectiveCategory === 'shopkeeper') {
                  localStorage.setItem('meri_hazri_shopkeeper_active_v1', '1');
                }
              }
            } catch {
              // ignore
            }
            setShowWelcome(false);
          }

          const savedBizTypeId = savedBiz?.businessTypeId || 'shopkeeper';
          const isSavedDedicatedWorkspace =
            effectiveCategory !== 'staff' &&
            (savedBizTypeId === 'landlord' ||
              savedBizTypeId === 'coaching' ||
              savedBizTypeId === 'service' ||
              savedBizTypeId === 'contractor' ||
              savedBizTypeId === 'transport');
          const isSavedIsolatedPayroll =
            effectiveCategory !== 'staff' &&
            shouldIsolateFromLegacyCloudShop(savedBiz);

          if (!localBiz && cloudBiz && isSavedIsolatedPayroll) {
            activateIsolatedPayrollWorkspace(cloudBiz, defaultSalaryRule);
          }

          // First restore the exact Cloud Shop linked to THIS business workspace (strictly owner/manager only)
          const persistLinkedShopMeta = (
            bizProfileBase: BusinessSetupProfile | null | undefined,
            targetShop: ShopDoc
          ) => {
            setBusinessCloudShopId(savedBizTypeId, targetShop.shopId);
            if (bizProfileBase) {
              const targetDisplayName =
                targetShop.name && targetShop.name !== 'My Shop'
                  ? targetShop.name
                  : bizProfileBase.businessDisplayName;
              if (
                bizProfileBase.cloudShopId !== targetShop.shopId ||
                (targetDisplayName &&
                  bizProfileBase.businessDisplayName !== targetDisplayName)
              ) {
                const updatedBiz: BusinessSetupProfile = {
                  ...bizProfileBase,
                  cloudShopId: targetShop.shopId,
                  businessDisplayName: targetDisplayName,
                  updatedAt: Date.now(),
                };
                saveBusinessProfile(updatedBiz);
                setBusinessProfile(updatedBiz);
                void saveUserBusinessProfile(user, updatedBiz);
              }
            }
          };

          if (effectiveCategory !== 'staff') {
            const linkedShopId = resolveBestOwnedShopId(ownedShops, [
              activeShopId,
              savedBiz?.cloudShopId,
              getBusinessCloudShopId(savedBizTypeId),
            ]);
            if (linkedShopId) {
              const linkedCtx = await loadActiveShopContext(user, linkedShopId);
              if (linkedCtx && linkedCtx.member.role !== 'staff') {
                const shopBiz =
                  linkedCtx.shop.businessProfile || savedBiz;
                persistLinkedShopMeta(shopBiz, linkedCtx.shop);
                if (linkedCtx.shop.businessProfile) {
                  saveBusinessProfile(linkedCtx.shop.businessProfile);
                  setBusinessProfile(linkedCtx.shop.businessProfile);
                }
                setShop(linkedCtx.shop);
                setMember(linkedCtx.member);
                setSelectedCloudStaffId(linkedCtx.member.staffId || '');
                setShopViewMode('all');
                return;
              }
            }
          }

          if (isSavedDedicatedWorkspace || isSavedIsolatedPayroll) {
            return;
          }

          if (activeShopId) {
            const ctx = await loadActiveShopContext(user, activeShopId);
            if (ctx) {
              const matchesCategory =
                effectiveCategory === 'staff'
                  ? ctx.member.role === 'staff'
                  : effectiveCategory === 'shopkeeper'
                    ? ctx.member.role !== 'staff'
                    : ctx.member.role === 'staff' || allowShopkeeperAutoOpen;
              if (matchesCategory) {
                if (ctx.member.role !== 'staff') {
                  setBusinessCloudShopId(savedBizTypeId, ctx.shop.shopId);
                }
                setShop(ctx.shop);
                setMember(ctx.member);
                setSelectedCloudStaffId(ctx.member.staffId || '');
                if (ctx.member.role !== 'staff') {
                  setShopViewMode('all');
                }
                return;
              }
            }
          }

          if (effectiveCategory === 'shopkeeper' && ownedShops.length > 0) {
            const ownerEntry = ownedShops[0];
            const ctx = await loadActiveShopContext(
              user,
              ownerEntry.shop.shopId
            );
            if (ctx && ctx.member.role !== 'staff') {
              setBusinessCloudShopId(savedBizTypeId, ctx.shop.shopId);
              setShop(ctx.shop);
              setMember(ctx.member);
              setSelectedCloudStaffId(ctx.member.staffId || '');
              setShopViewMode('all');
            }
          } else if (effectiveCategory === 'staff' && staffShops.length > 0) {
            const staffEntry =
              (activeShopId
                ? staffShops.find((s) => s.shop.shopId === activeShopId)
                : undefined) || staffShops[0];
            if (staffEntry) {
              const ctx = await loadActiveShopContext(
                user,
                staffEntry.shop.shopId
              );
              if (ctx && ctx.member.role === 'staff') {
                setActivePersonalAccountId('');
                setShop(ctx.shop);
                setMember(ctx.member);
                setSelectedCloudStaffId(ctx.member.staffId || '');
              }
            }
          } else if (
            effectiveCategory === 'staff' &&
            personalList.length > 0
          ) {
            const savedPersonalId = (() => {
              try {
                return (
                  localStorage.getItem('meri_hazri_active_personal_acct_v1') ||
                  ''
                );
              } catch {
                return '';
              }
            })();
            const chosenPersonal =
              personalList.find((p) => p.accountId === savedPersonalId) ||
              personalList[0];
            setActivePersonalAccountId(chosenPersonal.accountId);
            lastSavedPersonalSigRef.current = JSON.stringify({
              id: chosenPersonal.accountId,
              name: chosenPersonal.name,
              ph: chosenPersonal.ph || '',
              days: chosenPersonal.days,
              money: chosenPersonal.money,
              sal: chosenPersonal.sal,
            });
            try {
              const rawPrefs = localStorage.getItem('meri_hazri_staff_prefs_v1');
              const parsedPrefs = rawPrefs
                ? (JSON.parse(rawPrefs) as Record<string, unknown>)
                : {};
              localStorage.setItem(
                'meri_hazri_staff_prefs_v1',
                JSON.stringify({
                  ...parsedPrefs,
                  workplace: chosenPersonal.workplace,
                })
              );
            } catch {
              // ignore
            }
            setRoot((prev) => {
              const mappedAcct: Account = {
                id: chosenPersonal.accountId,
                name: chosenPersonal.name,
                post: chosenPersonal.roleType,
                ph: chosenPersonal.ph || '',
                em: user.email || '',
                photo: user.photoURL || '',
                days: chosenPersonal.days || {},
                money: chosenPersonal.money || [],
                sal: chosenPersonal.sal || {},
                stories: [],
                roleLabel: 'staff',
              };
              const exists = prev.accts.some(
                (a) => a.id === chosenPersonal.accountId
              );
              return {
                ...prev,
                userType: 'staff',
                personalAccountId: chosenPersonal.accountId,
                cur: chosenPersonal.accountId,
                accts: exists
                  ? prev.accts.map((a) =>
                      a.id === chosenPersonal.accountId ? mappedAcct : a
                    )
                  : [mappedAcct, ...prev.accts],
              };
            });
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.includes('offline') || msg.includes('unavailable')) {
            console.warn(
              'Firestore is temporarily offline; continuing with local cached data.'
            );
          } else {
            console.error('Failed loading user shop context:', err);
          }
        }
      })();
    });
    return () => unsub();
  }, []);

  // Debounced auto-save for Private (No-Code) Staff Account edits -> users/{uid}/personalAccounts/{accountId}
  // Never syncs to any Owner's Shop; strictly isolated to this user until linked via Join Code.
  useEffect(() => {
    if (!firebaseUser || shop || !activePersonalAccountId) return;
    if (root.userType !== 'staff') return;
    const localAcct = root.accts.find((a) => a.id === activePersonalAccountId);
    if (!localAcct) return;

    const sig = JSON.stringify({
      id: activePersonalAccountId,
      name: localAcct.name,
      post: localAcct.post || '',
      ph: localAcct.ph || '',
      staffAddress: localAcct.staffAddress || '',
      workplaceType: localAcct.workplaceType || '',
      workplaceLocation: localAcct.workplaceLocation || '',
      days: localAcct.days,
      money: localAcct.money,
      sal: localAcct.sal,
    });
    if (sig === lastSavedPersonalSigRef.current) return;

    const timer = window.setTimeout(() => {
      lastSavedPersonalSigRef.current = sig;
      const latestSalVals = Object.values(localAcct.sal || {}).filter(
        (v) => typeof v === 'number' && v > 0
      );
      const latestMonthlySal =
        latestSalVals.length > 0 ? latestSalVals[latestSalVals.length - 1] : 0;
      setPersonalStaffAccounts((prev) =>
        prev.map((p) =>
          p.accountId === activePersonalAccountId
            ? {
                ...p,
                name: localAcct.name,
                post: localAcct.post || p.post || '',
                ph: localAcct.ph || '',
                staffAddress: localAcct.staffAddress ?? p.staffAddress ?? '',
                workplaceType: localAcct.workplaceType ?? p.workplaceType ?? '',
                workplaceLocation:
                  localAcct.workplaceLocation ?? p.workplaceLocation ?? '',
                monthlySalary: latestMonthlySal || p.monthlySalary || 0,
                days: localAcct.days,
                money: localAcct.money,
                sal: localAcct.sal,
              }
            : p
        )
      );
      void updatePersonalStaffAccount(firebaseUser, activePersonalAccountId, {
        name: localAcct.name,
        post: localAcct.post || '',
        ph: localAcct.ph || '',
        staffAddress: localAcct.staffAddress || '',
        workplaceType: localAcct.workplaceType || '',
        workplaceLocation: localAcct.workplaceLocation || '',
        monthlySalary: latestMonthlySal,
        days: localAcct.days,
        money: localAcct.money,
        sal: localAcct.sal,
      });
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [firebaseUser, shop, activePersonalAccountId, root.userType, root.accts]);

  // Subscribe to active Shop Workspace (Directory, isolated Private Staff, Follows, Shares, Requests, Live Permissions)
  useEffect(() => {
    if (!firebaseUser || !shop || !member || member.shopId !== shop.shopId) {
      return;
    }
    const unsub = subscribeShopWorkspace(shop, firebaseUser, member.role, {
      onShopChange: (updatedShop) => {
        setShop((prev) =>
          prev &&
          prev.name === updatedShop.name &&
          prev.joinCode === updatedShop.joinCode &&
          prev.ownerPhone === updatedShop.ownerPhone &&
          prev.shopCloseTime === updatedShop.shopCloseTime &&
          prev.lockStartDate === updatedShop.lockStartDate &&
          JSON.stringify(prev.lockedDates || {}) ===
            JSON.stringify(updatedShop.lockedDates || {}) &&
          JSON.stringify(prev.managerUids) ===
            JSON.stringify(updatedShop.managerUids)
            ? prev
            : updatedShop
        );
      },
      onDirectory: setShopDirectory,
      onPrivateAccounts: (accts) => {
        setShopAccounts(accts);
        if (accts.length > 0) {
          setSelectedCloudStaffId((prev) =>
            prev && accts.some((a) => a.id === prev) ? prev : accts[0].id
          );
        }

        // For Shop Owners/Managers: rescue any locally-created staff not yet in Firestore,
        // and mirror live Cloud staff into localStorage so data NEVER vanishes offline or on reload!
        if (member.role !== 'staff') {
          const localAccts = rootRef.current.accts || [];
          const cloudIds = new Set(accts.map((a) => a.id));
          const cloudFingerprints = new Set(
            accts.map(
              (a) =>
                `${(a.name || '').trim().toLowerCase()}|${normalizeMobileNumber(a.ph)}`
            )
          );

          const pendingLocalStaff = localAccts.filter((la) => {
            if (la.roleLabel === 'owner') return false;
            if (!/^a\d{6,}$/.test(la.id)) return false;
            if (cloudIds.has(la.id)) return false;
            const fp = `${(la.name || '').trim().toLowerCase()}|${normalizeMobileNumber(la.ph)}`;
            if (cloudFingerprints.has(fp)) return false;
            const syncKey = `${shop.shopId}::${la.id}`;
            return !syncedLocalStaffKeysRef.current.has(syncKey);
          });

          if (pendingLocalStaff.length > 0) {
            pendingLocalStaff.forEach((la) => {
              syncedLocalStaffKeysRef.current.add(`${shop.shopId}::${la.id}`);
              void addShopStaff(shop, {
                name: la.name || 'Staff',
                post: la.post || '',
                ph: la.ph || '',
                em: la.em || '',
                photo: la.photo || '',
                emo: la.emo || '',
                initialSalMap: la.sal || {},
                initialDays: la.days || {},
                initialMoney: la.money || [],
                taEnabled: la.taEnabled,
                taAmount: la.taAmount,
                taMode: la.taMode,
                daEnabled: la.daEnabled,
                daPercent: la.daPercent,
                commissionEnabled: la.commissionEnabled,
                commissionRate: la.commissionRate,
              }).catch((syncErr) => {
                syncedLocalStaffKeysRef.current.delete(
                  `${shop.shopId}::${la.id}`
                );
                console.warn('Could not auto-sync local staff to cloud:', syncErr);
              });
            });
          } else if (accts.length > 0) {
            const ownerAcct =
              accts.find((a) => a.roleLabel === 'owner') || accts[0];
            setRoot((prev) => {
              const prevSig = JSON.stringify({
                accts: prev.accts.map((a) => ({
                  id: a.id,
                  name: a.name,
                  post: a.post,
                  ph: a.ph,
                  days: a.days,
                  money: a.money,
                  sal: a.sal,
                  taEnabled: a.taEnabled,
                  taAmount: a.taAmount,
                  taMode: a.taMode,
                  daEnabled: a.daEnabled,
                  daPercent: a.daPercent,
                  commissionEnabled: a.commissionEnabled,
                  commissionRate: a.commissionRate,
                })),
                shopName: prev.shops?.[0]?.name || '',
                userType: prev.userType,
              });
              const nextSig = JSON.stringify({
                accts: accts.map((a) => ({
                  id: a.id,
                  name: a.name,
                  post: a.post,
                  ph: a.ph,
                  days: a.days,
                  money: a.money,
                  sal: a.sal,
                  taEnabled: a.taEnabled,
                  taAmount: a.taAmount,
                  taMode: a.taMode,
                  daEnabled: a.daEnabled,
                  daPercent: a.daPercent,
                  commissionEnabled: a.commissionEnabled,
                  commissionRate: a.commissionRate,
                })),
                shopName: shop.name || '',
                userType: 'shopkeeper',
              });
              if (prevSig === nextSig) return prev;
              return {
                ...prev,
                userType: 'shopkeeper',
                activeShopId: 'shop_1',
                personalAccountId: ownerAcct.id,
                cur: accts.some((a) => a.id === prev.cur)
                  ? prev.cur
                  : ownerAcct.id,
                shops: [
                  {
                    id: 'shop_1',
                    name: shop.name || prev.shops?.[0]?.name || 'My Shop',
                    ownerPhone: shop.ownerPhone || prev.shops?.[0]?.ownerPhone || '',
                    ownerAccountId: ownerAcct.id,
                  },
                ],
                accts: accts.map((a) => ({ ...a, shopId: 'shop_1' })),
              };
            });
          }
        }
      },
      onFollows: setFollowedStaffIds,
      onShares: setShopShares,
      onMembers: setShopMembers,
      onRequests: setShopRequests,
      onMemberChange: (updated) => {
        setMember((prev) =>
          prev &&
          prev.role === updated.role &&
          prev.staffId === updated.staffId &&
          JSON.stringify(prev.permissions || null) ===
            JSON.stringify(updated.permissions || null)
            ? prev
            : updated
        );
      },
      onMembershipRevoked: () => {
        setShop(null);
        setMember(null);
        setShopDirectory([]);
        setShopAccounts([]);
        setFollowedStaffIds(new Set());
        setShopShares([]);
        setShopMembers([]);
        setShopRequests([]);
        setSelectedCloudStaffId('');
      },
    });
    workspaceUnsubRef.current = unsub;
    return () => {
      if (workspaceUnsubRef.current === unsub) {
        workspaceUnsubRef.current = null;
      }
      unsub();
    };
  }, [firebaseUser, shop?.shopId, member?.shopId, member?.role]);

  // Keep activeShopIdRef and Firestore users/{uid} (activeShopId + businessProfile.cloudShopId + businessDisplayName)
  // locked to the live active owner shop so Logout -> Login ALWAYS restores this exact shop & staff!
  useEffect(() => {
    activeShopIdRef.current = shop?.shopId || '';
    if (!firebaseUser || !shop || !member || member.role === 'staff') {
      return;
    }
    const bizTypeId = businessProfile?.businessTypeId || 'shopkeeper';
    setBusinessCloudShopId(bizTypeId, shop.shopId);

    const lockKey = `${firebaseUser.uid}|${shop.shopId}|${shop.name}|${bizTypeId}`;
    if (lastLockedCloudKeyRef.current === lockKey) {
      return;
    }
    lastLockedCloudKeyRef.current = lockKey;

    void switchActiveShop(firebaseUser, shop.shopId).catch(() => {});

    if (businessProfile) {
      const nextDisplayName =
        shop.name && shop.name !== 'My Shop'
          ? shop.name
          : businessProfile.businessDisplayName;
      if (
        businessProfile.cloudShopId !== shop.shopId ||
        (nextDisplayName &&
          businessProfile.businessDisplayName !== nextDisplayName)
      ) {
        const syncedBiz: BusinessSetupProfile = {
          ...businessProfile,
          cloudShopId: shop.shopId,
          businessDisplayName: nextDisplayName,
          updatedAt: Date.now(),
        };
        saveBusinessProfile(syncedBiz);
        setBusinessProfile(syncedBiz);
        void saveUserBusinessProfile(firebaseUser, syncedBiz);
      }
    }
  }, [
    firebaseUser,
    shop?.shopId,
    shop?.name,
    member?.role,
    businessProfile?.businessTypeId,
    businessProfile?.cloudShopId,
    businessProfile?.businessDisplayName,
  ]);

  const isCloudActive = Boolean(firebaseUser && shop && member);
  const cloudRole: ShopRole | null =
    isCloudActive && member ? member.role : null;
  const isCloudStaff = cloudRole === 'staff';
  const isCloudOwnerOrManager =
    cloudRole === 'owner' || cloudRole === 'manager';
  const effectivePermissions = useMemo(
    () => resolveEffectivePermissions(cloudRole, member?.permissions),
    [cloudRole, member?.permissions]
  );

  const effectiveUserType: UserAccountType = useMemo(() => {
    if (isCloudActive) {
      return isCloudStaff ? 'staff' : 'shopkeeper';
    }
    if (root.userType === 'staff' || root.userType === 'shopkeeper') {
      return root.userType;
    }
    if (businessProfile) {
      return 'shopkeeper';
    }
    return root.accts.length > 1 ? 'shopkeeper' : 'staff';
  }, [isCloudActive, isCloudStaff, root.userType, root.accts.length, businessProfile]);

  const localShops = useMemo<LocalShop[]>(() => {
    if (isCloudActive || effectiveUserType !== 'shopkeeper') return [];
    if (root.shops && root.shops.length > 0) return root.shops;
    const ownerAcct =
      root.accts.find((a) => a.roleLabel === 'owner') || root.accts[0];
    return [
      {
        id: 'shop_1',
        name: 'My Shop',
        ownerPhone: ownerAcct?.ph || '',
        ownerAccountId: ownerAcct?.id || 'a1',
      },
    ];
  }, [isCloudActive, effectiveUserType, root.shops, root.accts]);

  const activeLocalShop = useMemo<LocalShop | null>(() => {
    if (localShops.length === 0) return null;
    return localShops.find((s) => s.id === root.activeShopId) || localShops[0];
  }, [localShops, root.activeShopId]);

  const resolvePersonalAccount = useCallback((state: RootState): Account | undefined => {
    if (state.personalAccountId) {
      const byPersonalId = state.accts.find((a) => a.id === state.personalAccountId);
      if (byPersonalId) return byPersonalId;
    }
    const primaryOwnerId = state.shops?.[0]?.ownerAccountId;
    if (primaryOwnerId) {
      const byPrimaryOwner = state.accts.find((a) => a.id === primaryOwnerId);
      if (byPrimaryOwner) return byPrimaryOwner;
    }
    const byOwnerRole = state.accts.find((a) => a.roleLabel === 'owner');
    if (byOwnerRole) return byOwnerRole;
    return state.accts[0] || state.accts.find((a) => a.id === state.cur);
  }, []);

  const activeAccounts = useMemo<Account[]>(() => {
    if (isCloudActive) {
      if (shopAccounts.length > 0) return shopAccounts;
      return [
        {
          id: member?.staffId || 'cloud_loading',
          name:
            member?.role === 'staff'
              ? member?.displayName || firebaseUser?.displayName || 'Staff'
              : shop?.name || member?.displayName || 'Shop',
          roleLabel: member?.role === 'staff' ? 'staff' : 'owner',
          days: {},
          selfDays: {},
          money: [],
          sal: {},
          stories: [],
        },
      ];
    }
    if (effectiveUserType === 'staff') {
      const personal = resolvePersonalAccount(root);
      return personal ? [personal] : root.accts;
    }
    if (activeLocalShop) {
      const scoped = root.accts.filter(
        (a) => (a.shopId || localShops[0]?.id) === activeLocalShop.id
      );
      if (scoped.length > 0) return scoped;
    }
    return root.accts;
  }, [
    isCloudActive,
    effectiveUserType,
    activeLocalShop,
    localShops,
    root,
    resolvePersonalAccount,
    shopAccounts,
    member,
    firebaseUser,
  ]);

  const currentAccount = useMemo(() => {
    if (isCloudActive) {
      return (
        activeAccounts.find((a) => a.id === selectedCloudStaffId) ||
        activeAccounts[0]
      );
    }
    return activeAccounts.find((a) => a.id === root.cur) || activeAccounts[0];
  }, [isCloudActive, activeAccounts, selectedCloudStaffId, root.cur]);

  const activeOwnerPhone = useMemo(() => {
    if (isCloudActive && shop) return shop.ownerPhone || '';
    if (activeLocalShop?.ownerPhone) return activeLocalShop.ownerPhone;
    const ownerAcct =
      activeAccounts.find(
        (a) =>
          a.id === activeLocalShop?.ownerAccountId || a.roleLabel === 'owner'
      ) || activeAccounts[0];
    return ownerAcct?.ph || '';
  }, [isCloudActive, shop, activeLocalShop, activeAccounts]);

  // Strictly per-shop independent default salary rule (changing Shop A NEVER affects Shop B)
  const activeShopDefaultSalaryRule = useMemo<SalaryRule>(() => {
    if (isCloudActive && shop) {
      if (shop.defaultSalaryRule) {
        return sanitizeSalaryRule(shop.defaultSalaryRule, DEFAULT_26_SALARY_RULE);
      }
      const staffWithRule = shopAccounts.find(
        (a) =>
          a.roleLabel !== 'owner' &&
          a.sal &&
          (a.sal[SAL_RULE_BASIS_KEY] !== undefined ||
            a.sal[SAL_RULE_DAYS_KEY] !== undefined ||
            a.sal[SAL_RULE_RATE_KEY] !== undefined) &&
          readStaffSalaryInputFromSalMap(a.sal, '').salaryType !== 'daily'
      );
      if (staffWithRule) {
        return getAccountSalaryRule(staffWithRule, DEFAULT_26_SALARY_RULE);
      }
      return DEFAULT_26_SALARY_RULE;
    }
    if (effectiveUserType === 'shopkeeper' && activeLocalShop) {
      if (activeLocalShop.defaultSalaryRule) {
        return sanitizeSalaryRule(
          activeLocalShop.defaultSalaryRule,
          DEFAULT_26_SALARY_RULE
        );
      }
      if (localShops.length === 1 && root.defaultSalaryRule) {
        return sanitizeSalaryRule(
          root.defaultSalaryRule,
          DEFAULT_26_SALARY_RULE
        );
      }
      return DEFAULT_26_SALARY_RULE;
    }
    return defaultSalaryRule;
  }, [
    isCloudActive,
    shop,
    shopAccounts,
    effectiveUserType,
    activeLocalShop,
    localShops.length,
    root.defaultSalaryRule,
    defaultSalaryRule,
  ]);

  const canCreateNewAccount = isCloudActive
    ? !isCloudStaff && effectivePermissions.canManageStaff
    : effectiveUserType === 'shopkeeper';

  // Strictly per-shop daily expense & Chai Khata accounts (Shop A never leaks into Shop B)
  const canUseShopExpenses = isCloudActive
    ? Boolean(shop && !isCloudStaff)
    : effectiveUserType === 'shopkeeper';

  const activeShopExpenseStorageKey = useMemo(() => {
    if (!canUseShopExpenses) return '';
    if (isCloudActive && shop) return `cloud:${shop.shopId}`;
    return `local:${activeLocalShop?.id || isolatedBizKey || 'default'}`;
  }, [canUseShopExpenses, isCloudActive, shop, activeLocalShop?.id, isolatedBizKey]);

  const [shopExpenses, setShopExpenses] = useState<ShopExpenseAccount[]>([]);

  useEffect(() => {
    if (!canUseShopExpenses || !activeShopExpenseStorageKey) {
      setShopExpenses([]);
      return;
    }
    if (isCloudActive && shop) {
      setShopExpenses([]);
      const unsub = subscribeShopExpenseAccounts(shop.shopId, (list) => {
        setShopExpenses(list);
      });
      return () => unsub();
    }
    setShopExpenses(loadLocalShopExpenses(activeShopExpenseStorageKey));
  }, [canUseShopExpenses, activeShopExpenseStorageKey, isCloudActive, shop]);

  const handleCreateShopExpenseAccount = useCallback(
    (newAccount: ShopExpenseAccount) => {
      if (!canUseShopExpenses || !activeShopExpenseStorageKey) return;
      setShopExpenses((prev) => {
        const next = [...prev.filter((a) => a.id !== newAccount.id), newAccount];
        if (!isCloudActive) {
          saveLocalShopExpenses(activeShopExpenseStorageKey, next);
        }
        return next;
      });
      if (isCloudActive && shop) {
        void createShopExpenseAccountCloud(
          shop.shopId,
          shop.ownerUid,
          newAccount
        );
      }
    },
    [canUseShopExpenses, activeShopExpenseStorageKey, isCloudActive, shop]
  );

  const handleUpdateShopExpenseAccount = useCallback(
    (updated: ShopExpenseAccount) => {
      if (!canUseShopExpenses || !activeShopExpenseStorageKey) return;
      setShopExpenses((prev) => {
        const next = prev.map((a) => (a.id === updated.id ? updated : a));
        if (!isCloudActive) {
          saveLocalShopExpenses(activeShopExpenseStorageKey, next);
        }
        return next;
      });
      if (isCloudActive && shop) {
        void updateShopExpenseAccountCloud(shop.shopId, updated);
      }
    },
    [canUseShopExpenses, activeShopExpenseStorageKey, isCloudActive, shop]
  );

  const handleDeleteShopExpenseAccount = useCallback(
    (accountId: string) => {
      if (!canUseShopExpenses || !activeShopExpenseStorageKey) return;
      setShopExpenses((prev) => {
        const next = prev.filter((a) => a.id !== accountId);
        if (!isCloudActive) {
          saveLocalShopExpenses(activeShopExpenseStorageKey, next);
        }
        return next;
      });
      if (isCloudActive && shop) {
        void deleteShopExpenseAccountCloud(shop.shopId, accountId);
      }
    },
    [canUseShopExpenses, activeShopExpenseStorageKey, isCloudActive, shop]
  );

  // Daily Cash Counter / Galla Book (mirrors Shop Expenses scope & cloud sync)
  const [cashCounterRecords, setCashCounterRecords] = useState<
    Record<string, ShopCashCounterDay>
  >({});

  useEffect(() => {
    if (!canUseShopExpenses || !activeShopExpenseStorageKey) {
      setCashCounterRecords({});
      return;
    }
    if (isCloudActive && shop) {
      setCashCounterRecords({});
      const unsub = subscribeShopCashCounter(shop.shopId, (map) => {
        setCashCounterRecords(map);
      });
      return () => unsub();
    }
    setCashCounterRecords(loadLocalCashCounter(activeShopExpenseStorageKey));
  }, [canUseShopExpenses, activeShopExpenseStorageKey, isCloudActive, shop]);

  const handleSaveCashCounterDay = useCallback(
    (day: ShopCashCounterDay) => {
      if (!canUseShopExpenses || !activeShopExpenseStorageKey) return;
      setCashCounterRecords((prev) => {
        const next = { ...prev, [day.dateKey]: day };
        if (!isCloudActive) {
          saveLocalCashCounter(activeShopExpenseStorageKey, next);
        }
        return next;
      });
      if (isCloudActive && shop) {
        void saveShopCashCounterDayInCloud(shop.shopId, shop.ownerUid, day);
      }
    },
    [canUseShopExpenses, activeShopExpenseStorageKey, isCloudActive, shop]
  );

  const currentAccountIndex = useMemo(() => {
    const idx = activeAccounts.findIndex((a) => a.id === currentAccount.id);
    return idx >= 0 ? idx : 0;
  }, [activeAccounts, currentAccount.id]);

  currentAccountIdRef.current = currentAccount.id;

  // Month boundaries
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const monthStart = makeDateKey(year, monthIndex, 1);
  const monthEnd = makeDateKey(year, monthIndex, daysInMonth);
  const viewYm = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const isCurrentMonthView = todayKey >= monthStart && todayKey <= monthEnd;

  // Keep live HH:MM clock fresh every 30s so shop closing Auto-Lock activates right on time
  useEffect(() => {
    const tick = () => setNowHHMM(getNowHHMM());
    const id = window.setInterval(tick, 30000);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', tick);
    };
  }, []);

  // One-time cloud migration: upgrade existing Firestore accounts still on old working_days / 25-day default to salary/26
  useEffect(() => {
    if (!isCloudActive || !shop || shopAccounts.length === 0) return;

    if (!isCloudStaff && effectivePermissions.canEditSalary) {
      const migKey = `meri_hazri_cloud_migrated_26_v2_${shop.shopId}`;
      try {
        if (localStorage.getItem(migKey) === '1') return;
        localStorage.setItem(migKey, '1');
      } catch {
        return;
      }
      shopAccounts.forEach((a) => {
        const salNeeds = isLegacySalMapFor26Migration(a.sal);
        const selfSalNeeds = isLegacySalMapFor26Migration(a.selfSal);
        if (!salNeeds && !selfSalNeeds) return;
        const patch: { sal?: Account['sal']; selfSal?: Record<string, number> } = {};
        if (salNeeds) {
          patch.sal = applySalaryRuleToSalMap(a.sal, DEFAULT_26_SALARY_RULE);
        }
        if (selfSalNeeds && a.selfSal) {
          patch.selfSal = applySalaryRuleToSalMap(a.selfSal, DEFAULT_26_SALARY_RULE);
        }
        void saveOwnerStaffPatch(shop.shopId, a.id, patch);
      });
      return;
    }

    if (
      isCloudStaff &&
      currentAccount &&
      currentAccount.id !== 'cloud_loading' &&
      isLegacySalMapFor26Migration(currentAccount.selfSal)
    ) {
      const staffMigKey = `meri_hazri_cloud_staff_migrated_26_v2_${shop.shopId}_${currentAccount.id}`;
      try {
        if (localStorage.getItem(staffMigKey) === '1') return;
        localStorage.setItem(staffMigKey, '1');
      } catch {
        return;
      }
      const nextSelfSal = applySalaryRuleToSalMap(
        currentAccount.selfSal || {},
        DEFAULT_26_SALARY_RULE
      );
      void saveStaffSelfData(shop.shopId, currentAccount.id, {
        selfSal: nextSelfSal,
      });
    }
  }, [
    isCloudActive,
    shop,
    isCloudStaff,
    effectivePermissions.canEditSalary,
    shopAccounts,
    currentAccount,
  ]);

  // One-time cloud fresh-start cleanup from November 2026 (removes stray pre-Nov 2026 April/May test entries)
  useEffect(() => {
    if (!isCloudActive || !shop || shopAccounts.length === 0) return;

    if (!isCloudStaff && effectivePermissions.canEditSalary) {
      const freshCloudKey = `meri_hazri_cloud_fresh_2026_11_v1_${shop.shopId}`;
      try {
        if (localStorage.getItem(freshCloudKey) === '1') return;
        localStorage.setItem(freshCloudKey, '1');
      } catch {
        return;
      }
      shopAccounts.forEach((a) => {
        if (!hasRecordsBeforeFreshStart(a)) return;
        void saveOwnerStaffPatch(shop.shopId, a.id, {
          days: pruneDaysBeforeDate(a.days),
          selfDays: pruneDaysBeforeDate(a.selfDays),
          money: pruneMoneyBeforeYM(a.money),
          selfMoney: pruneMoneyBeforeYM(a.selfMoney),
          sal: pruneSalBeforeYM(a.sal),
          selfSal: pruneSalBeforeYM(a.selfSal),
        });
      });
      return;
    }

    if (
      isCloudStaff &&
      currentAccount &&
      currentAccount.id !== 'cloud_loading'
    ) {
      const staffFreshKey = `meri_hazri_cloud_staff_fresh_2026_11_v1_${shop.shopId}_${currentAccount.id}`;
      try {
        if (localStorage.getItem(staffFreshKey) === '1') return;
        localStorage.setItem(staffFreshKey, '1');
      } catch {
        return;
      }
      const nextSelfDays = pruneDaysBeforeDate(currentAccount.selfDays);
      const nextSelfMoney = pruneMoneyBeforeYM(currentAccount.selfMoney);
      const nextSelfSal = pruneSalBeforeYM(currentAccount.selfSal);
      const changed =
        Object.keys(nextSelfDays).length !==
          Object.keys(currentAccount.selfDays || {}).length ||
        nextSelfMoney.length !== (currentAccount.selfMoney || []).length ||
        Object.keys(nextSelfSal).length !==
          Object.keys(currentAccount.selfSal || {}).length;
      if (changed) {
        void saveStaffSelfData(shop.shopId, currentAccount.id, {
          selfDays: nextSelfDays,
          selfMoney: nextSelfMoney,
          selfSal: nextSelfSal,
        });
      }
    }
  }, [
    isCloudActive,
    shop,
    isCloudStaff,
    effectivePermissions.canEditSalary,
    shopAccounts,
    currentAccount,
  ]);

  const smartClosingStatus = useMemo(() => {
    if (!isCloudActive || !shop || isCloudStaff) return null;
    return computeSmartClosingStatus(
      shopAccounts,
      todayKey,
      nowHHMM,
      shop.ownerUid
    );
  }, [isCloudActive, shop, isCloudStaff, shopAccounts, todayKey, nowHHMM]);

  const currentAccountMismatches = useMemo<DataMismatchItem[]>(() => {
    if (!isCloudActive || !shop) return [];
    return computeAccountMismatches(currentAccount, shop, todayKey, nowHHMM);
  }, [isCloudActive, shop, currentAccount, todayKey, nowHHMM]);

  const isStaffSystemLocked = isCloudStaff && currentAccountMismatches.length > 0;
  const isTodayLockedForStaff =
    isCloudStaff && isDateLockedForShop(shop, todayKey, todayKey, nowHHMM);

  const mismatchedDateSet = useMemo(() => {
    const set = new Set<string>();
    currentAccountMismatches.forEach((m) => {
      if (m.dateKey) set.add(m.dateKey);
    });
    return set;
  }, [currentAccountMismatches]);

  const lockedDateSet = useMemo(() => {
    const set = new Set<string>();
    if (!isCloudActive || !shop) return set;
    for (let d = 1; d <= daysInMonth; d++) {
      const dk = makeDateKey(year, monthIndex, d);
      if (isDateLockedForShop(shop, dk, todayKey, nowHHMM)) {
        set.add(dk);
      }
    }
    if (isDateLockedForShop(shop, todayKey, todayKey, nowHHMM)) {
      set.add(todayKey);
    }
    return set;
  }, [isCloudActive, shop, year, monthIndex, daysInMonth, todayKey, nowHHMM]);

  const displayAccount = useMemo<Account>(() => {
    if (isCloudActive && isCloudStaff && shop) {
      return buildStaffEffectiveAccount(currentAccount, shop, todayKey, nowHHMM);
    }
    return currentAccount;
  }, [isCloudActive, isCloudStaff, shop, currentAccount, todayKey, nowHHMM]);

  // In the current month, only include today in "Calculate Up To" once today's
  // attendance/punch or an advance/payment entry has actually been recorded.
  // Otherwise default to yesterday (clamped to the 1st on day 1 of the month).
  const todayHasEntry = useMemo(() => {
    if (!isCurrentMonthView) return false;
    if (displayAccount.days[todayKey]?.s) return true;
    return displayAccount.money.some(
      (m) => (m.t === 'adv' || m.t === 'pay') && m.d === todayKey
    );
  }, [isCurrentMonthView, displayAccount.days, displayAccount.money, todayKey]);

  const defaultMonthUpToDate = useMemo(() => {
    if (!isCurrentMonthView) return monthEnd;
    if (todayHasEntry) return todayKey;
    const todayDayNum = parseInt(todayKey.slice(8, 10), 10);
    if (Number.isFinite(todayDayNum) && todayDayNum > 1) {
      return makeDateKey(year, monthIndex, todayDayNum - 1);
    }
    return monthStart;
  }, [
    isCurrentMonthView,
    todayHasEntry,
    todayKey,
    year,
    monthIndex,
    monthStart,
    monthEnd,
  ]);

  const effectiveUpToDate =
    manualUpToDate &&
    manualUpToDate.accountId === currentAccount.id &&
    manualUpToDate.ym === viewYm &&
    manualUpToDate.date >= monthStart &&
    manualUpToDate.date <= monthEnd
      ? manualUpToDate.date
      : defaultMonthUpToDate;

  const calculation = useMemo(
    () =>
      calculateMonthSummary(
        displayAccount,
        year,
        monthIndex,
        effectiveUpToDate,
        todayKey,
        activeShopDefaultSalaryRule
      ),
    [
      displayAccount,
      year,
      monthIndex,
      effectiveUpToDate,
      todayKey,
      activeShopDefaultSalaryRule,
    ]
  );

  const updateCurrentAccount = (updater: (acct: Account) => Account) => {
    setRoot((prev) => ({
      ...prev,
      accts: prev.accts.map((a) =>
        a.id === currentAccount.id ? updater(a) : a
      ),
    }));
  };

  const applyMoneyForDate = (
    money: MoneyEntry[],
    dateKey: string,
    advance: number,
    payment: number,
    advNote = '',
    payNote = ''
  ): MoneyEntry[] => {
    const trimmedAdvNote = advNote.trim();
    const trimmedPayNote = payNote.trim();
    const existingAdv = money.filter((m) => m.d === dateKey && m.t === 'adv');
    const existingPay = money.filter((m) => m.d === dateKey && m.t === 'pay');
    const existingAdvSum = existingAdv.reduce((sum, m) => sum + m.a, 0);
    const existingPaySum = existingPay.reduce((sum, m) => sum + m.a, 0);
    const existingAdvNotes = Array.from(
      new Set(existingAdv.map((m) => (m.n || '').trim()).filter(Boolean))
    ).join(', ');
    const existingPayNotes = Array.from(
      new Set(existingPay.map((m) => (m.n || '').trim()).filter(Boolean))
    ).join(', ');

    const filtered = money.filter(
      (m) => !(m.d === dateKey && isRegularMoneyEntry(m))
    );
    const nowTs = Date.now();
    if (advance > 0) {
      if (
        existingAdv.length > 0 &&
        Math.abs(existingAdvSum - advance) < 0.001 &&
        trimmedAdvNote === existingAdvNotes
      ) {
        filtered.push(...existingAdv);
      } else {
        filtered.push({
          id: nowTs + 1,
          t: 'adv',
          a: advance,
          d: dateKey,
          n: trimmedAdvNote,
        });
      }
    }
    if (payment > 0) {
      if (
        existingPay.length > 0 &&
        Math.abs(existingPaySum - payment) < 0.001 &&
        trimmedPayNote === existingPayNotes
      ) {
        filtered.push(...existingPay);
      } else {
        filtered.push({
          id: nowTs + 2,
          t: 'pay',
          a: payment,
          d: dateKey,
          n: trimmedPayNote,
        });
      }
    }
    return filtered;
  };

  const applyTaFieldsToDayEntry = (
    base: DayEntry,
    dailyTa?: number,
    dailyTaNote?: string,
    dailyComm?: number,
    dailySales?: number,
    dailyCommNote?: string
  ): DayEntry => {
    const next: DayEntry = { ...base };
    if (dailyTa !== undefined) {
      const cleanTa = Math.max(0, Math.round(Number(dailyTa) || 0));
      if (cleanTa > 0) {
        next.ta = cleanTa;
        const cleanNote = (dailyTaNote || '').trim().slice(0, 120);
        if (cleanNote) {
          next.taNote = cleanNote;
        } else {
          delete next.taNote;
        }
      } else {
        delete next.ta;
        delete next.taNote;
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
      if (cleanComm > 0) {
        next.comm = cleanComm;
      } else {
        delete next.comm;
      }
      if (cleanSales > 0) {
        next.sales = cleanSales;
      } else {
        delete next.sales;
      }
      if (cleanComm > 0 || cleanSales > 0) {
        const cleanCommNote = (dailyCommNote || '').trim().slice(0, 120);
        if (cleanCommNote) {
          next.commNote = cleanCommNote;
        } else {
          delete next.commNote;
        }
      } else {
        delete next.commNote;
      }
    }
    return next;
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
    const resolvedAdvNote = advNote !== undefined ? advNote : note;
    const resolvedPayNote = payNote !== undefined ? payNote : note;
    if (isCloudActive && shop) {
      if (isCloudStaff) {
        if (
          isStaffSystemLocked ||
          isDateLockedForShop(shop, dateKey, todayKey, nowHHMM)
        ) {
          setSelectedDateKey(null);
          return;
        }
        const prevSelf = currentAccount.selfDays?.[dateKey];
        const nextSelfDays = {
          ...(currentAccount.selfDays || {}),
          [dateKey]: applyTaFieldsToDayEntry(
            {
              ...prevSelf,
              s: status,
              n: note,
            },
            dailyTa,
            dailyTaNote,
            dailyComm,
            dailySales,
            dailyCommNote
          ),
        };
        const nextSelfMoney = applyMoneyForDate(
          currentAccount.selfMoney || [],
          dateKey,
          advance,
          payment,
          resolvedAdvNote,
          resolvedPayNote
        );
        void saveStaffSelfData(shop.shopId, currentAccount.id, {
          selfDays: nextSelfDays,
          selfMoney: nextSelfMoney,
        });
      } else {
        if (!effectivePermissions.canMarkAttendance) return;
        const prevDay = currentAccount.days[dateKey];
        const nextDays = {
          ...currentAccount.days,
          [dateKey]: applyTaFieldsToDayEntry(
            {
              ...prevDay,
              s: status,
              n: note,
            },
            effectivePermissions.canManageMoney ? dailyTa : undefined,
            effectivePermissions.canManageMoney ? dailyTaNote : undefined,
            effectivePermissions.canManageMoney ? dailyComm : undefined,
            effectivePermissions.canManageMoney ? dailySales : undefined,
            effectivePermissions.canManageMoney ? dailyCommNote : undefined
          ),
        };
        const patch: {
          days: typeof nextDays;
          money?: MoneyEntry[];
        } = { days: nextDays };
        if (effectivePermissions.canManageMoney) {
          patch.money = applyMoneyForDate(
            currentAccount.money,
            dateKey,
            advance,
            payment,
            resolvedAdvNote,
            resolvedPayNote
          );
        }
        void saveOwnerStaffPatch(shop.shopId, currentAccount.id, patch);
      }
      setSelectedDateKey(null);
      return;
    }

    updateCurrentAccount((acct) => ({
      ...acct,
      days: {
        ...acct.days,
        [dateKey]: applyTaFieldsToDayEntry(
          { ...acct.days[dateKey], s: status, n: note },
          dailyTa,
          dailyTaNote,
          dailyComm,
          dailySales,
          dailyCommNote
        ),
      },
      money: applyMoneyForDate(
        acct.money,
        dateKey,
        advance,
        payment,
        resolvedAdvNote,
        resolvedPayNote
      ),
    }));
    setSelectedDateKey(null);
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
    const resolvedAdvNote = advNote !== undefined ? advNote : note;
    const resolvedPayNote = payNote !== undefined ? payNote : note;
    const hasTaChange = dailyTa !== undefined;
    const hasCommChange = dailyComm !== undefined || dailySales !== undefined;
    if (isCloudActive && shop) {
      if (isCloudStaff) {
        if (
          isStaffSystemLocked ||
          isDateLockedForShop(shop, dateKey, todayKey, nowHHMM)
        ) {
          setSelectedDateKey(null);
          return;
        }
        const existing = currentAccount.selfDays?.[dateKey];
        const nextSelfDays = { ...(currentAccount.selfDays || {}) };
        if (
          existing?.s ||
          note ||
          (hasTaChange && ((dailyTa || 0) > 0 || Boolean(existing?.ta))) ||
          (hasCommChange &&
            ((dailyComm || 0) > 0 ||
              (dailySales || 0) > 0 ||
              Boolean(existing?.comm) ||
              Boolean(existing?.sales)))
        ) {
          nextSelfDays[dateKey] = applyTaFieldsToDayEntry(
            {
              ...existing,
              s: existing?.s || '',
              n: note,
            },
            dailyTa,
            dailyTaNote,
            dailyComm,
            dailySales,
            dailyCommNote
          );
        }
        const nextSelfMoney = applyMoneyForDate(
          currentAccount.selfMoney || [],
          dateKey,
          advance,
          payment,
          resolvedAdvNote,
          resolvedPayNote
        );
        void saveStaffSelfData(shop.shopId, currentAccount.id, {
          selfDays: nextSelfDays,
          selfMoney: nextSelfMoney,
        });
        setSelectedDateKey(null);
        return;
      }
      if (
        !effectivePermissions.canManageMoney &&
        !effectivePermissions.canMarkAttendance
      ) {
        return;
      }
      const existing = currentAccount.days[dateKey];
      const nextDays = { ...currentAccount.days };
      if (
        existing?.s ||
        note ||
        (effectivePermissions.canManageMoney &&
          ((hasTaChange && ((dailyTa || 0) > 0 || Boolean(existing?.ta))) ||
            (hasCommChange &&
              ((dailyComm || 0) > 0 ||
                (dailySales || 0) > 0 ||
                Boolean(existing?.comm) ||
                Boolean(existing?.sales)))))
      ) {
        nextDays[dateKey] = applyTaFieldsToDayEntry(
          { ...existing, s: existing?.s || '', n: note },
          effectivePermissions.canManageMoney ? dailyTa : undefined,
          effectivePermissions.canManageMoney ? dailyTaNote : undefined,
          effectivePermissions.canManageMoney ? dailyComm : undefined,
          effectivePermissions.canManageMoney ? dailySales : undefined,
          effectivePermissions.canManageMoney ? dailyCommNote : undefined
        );
      }
      const patch: {
        days: typeof nextDays;
        money?: MoneyEntry[];
      } = { days: nextDays };
      if (effectivePermissions.canManageMoney) {
        patch.money = applyMoneyForDate(
          currentAccount.money,
          dateKey,
          advance,
          payment,
          resolvedAdvNote,
          resolvedPayNote
        );
      }
      void saveOwnerStaffPatch(shop.shopId, currentAccount.id, patch);
      setSelectedDateKey(null);
      return;
    }

    updateCurrentAccount((acct) => {
      const existing = acct.days[dateKey];
      const nextDays = { ...acct.days };
      if (
        existing?.s ||
        note ||
        (hasTaChange && ((dailyTa || 0) > 0 || Boolean(existing?.ta))) ||
        (hasCommChange &&
          ((dailyComm || 0) > 0 ||
            (dailySales || 0) > 0 ||
            Boolean(existing?.comm) ||
            Boolean(existing?.sales)))
      ) {
        nextDays[dateKey] = applyTaFieldsToDayEntry(
          { ...existing, s: existing?.s || '', n: note },
          dailyTa,
          dailyTaNote,
          dailyComm,
          dailySales,
          dailyCommNote
        );
      }
      return {
        ...acct,
        days: nextDays,
        money: applyMoneyForDate(
          acct.money,
          dateKey,
          advance,
          payment,
          resolvedAdvNote,
          resolvedPayNote
        ),
      };
    });
    setSelectedDateKey(null);
  };

  const handleClearDayMoney = (dateKey: string) => {
    if (isCloudActive && shop) {
      if (isCloudStaff) {
        if (
          isStaffSystemLocked ||
          isDateLockedForShop(shop, dateKey, todayKey, nowHHMM)
        ) {
          setSelectedDateKey(null);
          return;
        }
        const nextSelfMoney = (currentAccount.selfMoney || []).filter(
          (m) => !(m.d === dateKey && isRegularMoneyEntry(m))
        );
        const existingSelf = currentAccount.selfDays?.[dateKey];
        const selfPatch: {
          selfMoney: MoneyEntry[];
          selfDays?: Record<string, DayEntry>;
        } = { selfMoney: nextSelfMoney };
        if (existingSelf?.ta) {
          selfPatch.selfDays = {
            ...(currentAccount.selfDays || {}),
            [dateKey]: applyTaFieldsToDayEntry(existingSelf, 0, ''),
          };
        }
        void saveStaffSelfData(shop.shopId, currentAccount.id, selfPatch);
        setSelectedDateKey(null);
        return;
      }
      if (!effectivePermissions.canManageMoney) return;
      const nextMoney = currentAccount.money.filter(
        (m) => !(m.d === dateKey && isRegularMoneyEntry(m))
      );
      const existingDay = currentAccount.days[dateKey];
      const ownerPatch: {
        money: MoneyEntry[];
        days?: Record<string, DayEntry>;
      } = { money: nextMoney };
      if (existingDay?.ta) {
        ownerPatch.days = {
          ...currentAccount.days,
          [dateKey]: applyTaFieldsToDayEntry(existingDay, 0, ''),
        };
      }
      void saveOwnerStaffPatch(shop.shopId, currentAccount.id, ownerPatch);
      setSelectedDateKey(null);
      return;
    }

    updateCurrentAccount((acct) => {
      const existingDay = acct.days[dateKey];
      const nextDays = existingDay?.ta
        ? {
            ...acct.days,
            [dateKey]: applyTaFieldsToDayEntry(existingDay, 0, ''),
          }
        : acct.days;
      return {
        ...acct,
        days: nextDays,
        money: acct.money.filter(
          (m) => !(m.d === dateKey && isRegularMoneyEntry(m))
        ),
      };
    });
    setSelectedDateKey(null);
  };

  const handleClearDayStatus = (dateKey: string) => {
    if (isCloudActive && shop) {
      if (isCloudStaff) {
        if (
          isStaffSystemLocked ||
          isDateLockedForShop(shop, dateKey, todayKey, nowHHMM)
        ) {
          setSelectedDateKey(null);
          return;
        }
        const nextSelf = { ...(currentAccount.selfDays || {}) };
        delete nextSelf[dateKey];
        void saveStaffSelfAttendance(shop.shopId, currentAccount.id, nextSelf);
      } else {
        if (!effectivePermissions.canMarkAttendance) return;
        const nextDays = { ...currentAccount.days };
        delete nextDays[dateKey];
        void saveOwnerStaffPatch(shop.shopId, currentAccount.id, {
          days: nextDays,
        });
      }
      setSelectedDateKey(null);
      return;
    }

    updateCurrentAccount((acct) => {
      const nextDays = { ...acct.days };
      delete nextDays[dateKey];
      return {
        ...acct,
        days: nextDays,
      };
    });
    setSelectedDateKey(null);
  };

  const handleMarkTodayPresent = () => {
    if (isCloudActive && shop) {
      if (isCloudStaff) {
        if (
          isStaffSystemLocked ||
          isDateLockedForShop(shop, todayKey, todayKey, nowHHMM)
        ) {
          return;
        }
        const nowTime = formatTimeShort();
        const prevSelf = currentAccount.selfDays?.[todayKey];
        const nextSelfDays = {
          ...(currentAccount.selfDays || {}),
          [todayKey]: {
            ...prevSelf,
            s: 'P' as AttendanceStatus,
            n: prevSelf?.n || '',
            inTime: prevSelf?.inTime || nowTime,
          },
        };
        void saveStaffSelfAttendance(
          shop.shopId,
          currentAccount.id,
          nextSelfDays
        );
      } else {
        if (!effectivePermissions.canMarkAttendance) return;
        const nextDays = {
          ...currentAccount.days,
          [todayKey]: {
            ...currentAccount.days[todayKey],
            s: 'P' as AttendanceStatus,
            n: currentAccount.days[todayKey]?.n || '',
          },
        };
        void saveOwnerStaffPatch(shop.shopId, currentAccount.id, {
          days: nextDays,
        });
      }
      resetToCurrentMonth();
      return;
    }

    const nowTime = formatTimeShort();
    updateCurrentAccount((acct) => ({
      ...acct,
      days: {
        ...acct.days,
        [todayKey]: {
          ...acct.days[todayKey],
          s: 'P',
          n: acct.days[todayKey]?.n || '',
          inTime: acct.days[todayKey]?.inTime || nowTime,
        },
      },
    }));
    resetToCurrentMonth();
  };

  const handlePunchOutToday = () => {
    const nowTime = formatTimeShort();
    if (isCloudActive && shop) {
      if (isCloudStaff) {
        if (
          isStaffSystemLocked ||
          isDateLockedForShop(shop, todayKey, todayKey, nowHHMM)
        ) {
          return;
        }
        const prevSelf = currentAccount.selfDays?.[todayKey];
        const nextSelfDays = {
          ...(currentAccount.selfDays || {}),
          [todayKey]: {
            ...prevSelf,
            s: prevSelf?.s || ('P' as AttendanceStatus),
            n: prevSelf?.n || '',
            inTime: prevSelf?.inTime || nowTime,
            outTime: nowTime,
          },
        };
        void saveStaffSelfAttendance(shop.shopId, currentAccount.id, nextSelfDays);
      } else {
        if (!effectivePermissions.canMarkAttendance) return;
        const prevDay = currentAccount.days[todayKey];
        const nextDays = {
          ...currentAccount.days,
          [todayKey]: {
            ...prevDay,
            s: prevDay?.s || ('P' as AttendanceStatus),
            n: prevDay?.n || '',
            inTime: prevDay?.inTime || nowTime,
            outTime: nowTime,
          },
        };
        void saveOwnerStaffPatch(shop.shopId, currentAccount.id, { days: nextDays });
      }
      return;
    }

    updateCurrentAccount((acct) => {
      const prevDay = acct.days[todayKey];
      return {
        ...acct,
        days: {
          ...acct.days,
          [todayKey]: {
            ...prevDay,
            s: prevDay?.s || 'P',
            n: prevDay?.n || '',
            inTime: prevDay?.inTime || nowTime,
            outTime: nowTime,
          },
        },
      };
    });
  };

  const handleQuickTodayStatus = (status: 'H' | 'L' | 'A') => {
    if (isCloudActive && shop) {
      if (isCloudStaff) {
        if (
          isStaffSystemLocked ||
          isDateLockedForShop(shop, todayKey, todayKey, nowHHMM)
        ) {
          return;
        }
        const prevSelf = currentAccount.selfDays?.[todayKey];
        const nextSelfDays = {
          ...(currentAccount.selfDays || {}),
          [todayKey]: {
            ...prevSelf,
            s: status,
            n: prevSelf?.n || '',
          },
        };
        void saveStaffSelfAttendance(shop.shopId, currentAccount.id, nextSelfDays);
      } else {
        if (!effectivePermissions.canMarkAttendance) return;
        const nextDays = {
          ...currentAccount.days,
          [todayKey]: {
            ...currentAccount.days[todayKey],
            s: status,
            n: currentAccount.days[todayKey]?.n || '',
          },
        };
        void saveOwnerStaffPatch(shop.shopId, currentAccount.id, { days: nextDays });
      }
      resetToCurrentMonth();
      return;
    }

    updateCurrentAccount((acct) => ({
      ...acct,
      days: {
        ...acct.days,
        [todayKey]: {
          ...acct.days[todayKey],
          s: status,
          n: acct.days[todayKey]?.n || '',
        },
      },
    }));
    resetToCurrentMonth();
  };

  const handleMarkStaffDateStatus = (
    targetAccountId: string,
    dateKey: string,
    status: AttendanceStatus
  ) => {
    const nowTime = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const targetAcct = activeAccounts.find((a) => a.id === targetAccountId);
    if (!targetAcct) return;

    const prevDay = targetAcct.days?.[dateKey];
    const nextDays = {
      ...targetAcct.days,
      [dateKey]: {
        ...prevDay,
        s: status,
        n: prevDay?.n || '',
        ...(status === 'P' && dateKey === todayKey
          ? { inTime: prevDay?.inTime || nowTime }
          : {}),
      },
    };

    if (isCloudActive && shop) {
      if (isCloudStaff || !effectivePermissions.canMarkAttendance) return;
      setShopAccounts((prev) =>
        prev.map((a) =>
          a.id === targetAccountId ? { ...a, days: nextDays } : a
        )
      );
      void saveOwnerStaffPatch(shop.shopId, targetAccountId, {
        days: nextDays,
      });
      return;
    }

    setRoot((prev) => ({
      ...prev,
      accts: prev.accts.map((a) =>
        a.id === targetAccountId ? { ...a, days: nextDays } : a
      ),
    }));
  };

  const handleMarkStaffTodayStatus = (
    targetAccountId: string,
    status: AttendanceStatus
  ) => {
    handleMarkStaffDateStatus(targetAccountId, todayKey, status);
  };

  const handleSaveStaffCommission = (
    targetAccountId: string,
    dateKey: string,
    payload: {
      commission: number;
      sales: number;
      note: string;
      saveDefaultRate?: number;
    }
  ) => {
    const cleanComm = Math.max(
      0,
      Math.round((Number(payload.commission) || 0) * 100) / 100
    );
    const cleanSales = Math.max(
      0,
      Math.round((Number(payload.sales) || 0) * 100) / 100
    );
    const cleanNote = (payload.note || '').trim().slice(0, 120);
    const rateToSave =
      payload.saveDefaultRate !== undefined && payload.saveDefaultRate > 0
        ? Math.max(0, Math.min(100, Number(payload.saveDefaultRate) || 0))
        : undefined;

    const applyUpdate = (acct: Account): Account => {
      const existing = acct.days?.[dateKey];
      const nextEntry = applyTaFieldsToDayEntry(
        { ...(existing || {}), s: existing?.s || '', n: existing?.n || '' },
        undefined,
        undefined,
        cleanComm,
        cleanSales,
        cleanNote
      );
      const nextDays = { ...(acct.days || {}) };
      if (
        nextEntry.s ||
        nextEntry.n ||
        nextEntry.ta ||
        nextEntry.comm ||
        nextEntry.sales ||
        nextEntry.inTime ||
        nextEntry.outTime
      ) {
        nextDays[dateKey] = nextEntry;
      } else {
        delete nextDays[dateKey];
      }
      return {
        ...acct,
        days: nextDays,
        ...(rateToSave !== undefined
          ? { commissionEnabled: true, commissionRate: rateToSave }
          : {}),
      };
    };

    if (isCloudActive && shop) {
      if (isCloudStaff || !effectivePermissions.canManageMoney) return;
      const target = shopAccounts.find((a) => a.id === targetAccountId);
      if (!target) return;
      const updated = applyUpdate(target);
      setShopAccounts((prev) =>
        prev.map((a) => (a.id === targetAccountId ? updated : a))
      );
      void saveOwnerStaffPatch(shop.shopId, targetAccountId, {
        days: updated.days,
        ...(rateToSave !== undefined
          ? { commissionEnabled: true, commissionRate: rateToSave }
          : {}),
      });
      return;
    }

    setRoot((prev) => ({
      ...prev,
      accts: prev.accts.map((a) =>
        a.id === targetAccountId ? applyUpdate(a) : a
      ),
    }));
  };

  const handleSaveStaffMonthlyCommission = (
    targetAccountId: string,
    targetYmKey: string,
    payload: {
      commission: number;
      sales: number;
      rate?: number;
      note: string;
      saveDefaultRate?: number;
    }
  ) => {
    const cleanComm = Math.max(
      0,
      Math.min(10000000, Math.round((Number(payload.commission) || 0) * 100) / 100)
    );
    const cleanSales = Math.max(
      0,
      Math.min(100000000, Math.round(Number(payload.sales) || 0))
    );
    const cleanRate =
      payload.rate !== undefined && payload.rate > 0
        ? Math.max(0, Math.min(100, Math.round(Number(payload.rate) * 100) / 100))
        : undefined;
    const cleanNote = (payload.note || '').trim().slice(0, 120);
    const rateToSave =
      payload.saveDefaultRate !== undefined && payload.saveDefaultRate > 0
        ? Math.max(0, Math.min(100, Number(payload.saveDefaultRate) || 0))
        : undefined;

    const applyMonthlyUpdate = (acct: Account): Account => {
      const nextMonthly = { ...(acct.monthlyCommissions || {}) };
      if (cleanComm > 0 || cleanSales > 0) {
        nextMonthly[targetYmKey] = {
          sales: cleanSales,
          commission: cleanComm,
          ...(cleanRate !== undefined ? { rate: cleanRate } : {}),
          ...(cleanNote ? { note: cleanNote } : {}),
          updatedAt: Date.now(),
        };
      } else {
        delete nextMonthly[targetYmKey];
      }
      return {
        ...acct,
        monthlyCommissions: nextMonthly,
        ...(rateToSave !== undefined
          ? { commissionEnabled: true, commissionRate: rateToSave }
          : {}),
      };
    };

    if (isCloudActive && shop) {
      if (isCloudStaff || !effectivePermissions.canManageMoney) return;
      const target = shopAccounts.find((a) => a.id === targetAccountId);
      if (!target) return;
      const updated = applyMonthlyUpdate(target);
      setShopAccounts((prev) =>
        prev.map((a) => (a.id === targetAccountId ? updated : a))
      );
      void saveOwnerStaffPatch(shop.shopId, targetAccountId, {
        monthlyCommissions: updated.monthlyCommissions || {},
        ...(rateToSave !== undefined
          ? { commissionEnabled: true, commissionRate: rateToSave }
          : {}),
      });
      return;
    }

    setRoot((prev) => ({
      ...prev,
      accts: prev.accts.map((a) =>
        a.id === targetAccountId ? applyMonthlyUpdate(a) : a
      ),
    }));
  };

  const handleSaveStaffTargetBonus = (payload: StaffTargetBonusSavePayload) => {
    const applyBonusUpdate = (acct: Account): Account => {
      if (payload.mode === 'target') {
        const nextTarget = Math.max(
          0,
          Math.min(100000000, Math.round(Number(payload.salesTarget) || 0))
        );
        const nextTargetBonus = Math.max(
          0,
          Math.min(10000000, Math.round(Number(payload.targetBonusAmount) || 0))
        );
        return {
          ...acct,
          salesTarget: nextTarget,
          targetBonusAmount: nextTargetBonus,
        };
      }

      const amt = Math.max(
        0,
        Math.min(10000000, Math.round(Number(payload.festivalBonusAmount) || 0))
      );
      const lbl =
        (payload.festivalBonusLabel || 'Festival Bonus').trim().slice(0, 60) ||
        'Festival Bonus';
      const nextBonuses = { ...(acct.monthlyBonuses || {}) };
      if (amt > 0) {
        nextBonuses[payload.ymKey] = {
          amount: amt,
          label: lbl,
          updatedAt: Date.now(),
        };
      } else {
        delete nextBonuses[payload.ymKey];
      }
      return {
        ...acct,
        monthlyBonuses: nextBonuses,
      };
    };

    const matchesTarget = (acct: Account): boolean => {
      if (payload.mode === 'festival' && payload.applyToAllStaff) {
        return acct.roleLabel !== 'owner';
      }
      return acct.id === payload.targetAccountId;
    };

    if (isCloudActive && shop) {
      if (isCloudStaff || !effectivePermissions.canManageMoney) return;
      const targets = shopAccounts.filter(matchesTarget);
      if (targets.length === 0) return;
      const updatedMap = new Map<string, Account>();
      targets.forEach((t) => {
        updatedMap.set(t.id, applyBonusUpdate(t));
      });
      setShopAccounts((prev) =>
        prev.map((a) => updatedMap.get(a.id) || a)
      );
      updatedMap.forEach((updated, id) => {
        if (payload.mode === 'target') {
          void saveOwnerStaffPatch(shop.shopId, id, {
            salesTarget: updated.salesTarget ?? 0,
            targetBonusAmount: updated.targetBonusAmount ?? 0,
          });
        } else {
          void saveOwnerStaffPatch(shop.shopId, id, {
            monthlyBonuses: updated.monthlyBonuses || {},
          });
        }
      });
      return;
    }

    setRoot((prev) => ({
      ...prev,
      accts: prev.accts.map((a) =>
        matchesTarget(a) ? applyBonusUpdate(a) : a
      ),
    }));
  };

  const handleMarkAllStaffPresent = (dateKey?: string) => {
    const targetDateKey = dateKey || todayKey;
    const nowTime = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const staffOnly = activeAccounts.filter((a) => a.roleLabel !== 'owner');
    const pool = staffOnly.length > 0 ? staffOnly : activeAccounts;
    const pendingList = pool.filter((a) => !a.days?.[targetDateKey]?.s);
    if (pendingList.length === 0) return;

    const pendingIds = new Set(pendingList.map((a) => a.id));
    const applyMark = (acct: Account) => ({
      ...acct,
      days: {
        ...acct.days,
        [targetDateKey]: {
          ...acct.days?.[targetDateKey],
          s: 'P' as AttendanceStatus,
          n: acct.days?.[targetDateKey]?.n || '',
          ...(targetDateKey === todayKey
            ? { inTime: acct.days?.[targetDateKey]?.inTime || nowTime }
            : {}),
        },
      },
    });

    if (isCloudActive && shop) {
      if (isCloudStaff || !effectivePermissions.canMarkAttendance) return;
      setShopAccounts((prev) =>
        prev.map((a) => (pendingIds.has(a.id) ? applyMark(a) : a))
      );
      pendingList.forEach((acct) => {
        const updated = applyMark(acct);
        void saveOwnerStaffPatch(shop.shopId, acct.id, { days: updated.days });
      });
      return;
    }

    setRoot((prev) => ({
      ...prev,
      accts: prev.accts.map((a) => (pendingIds.has(a.id) ? applyMark(a) : a)),
    }));
  };

  const handleAddStaffLedgerEntry = (
    targetAccountId: string,
    entry: Omit<MoneyEntry, 'id'>
  ): { ok: boolean; error?: string } => {
    const targetAcct = activeAccounts.find((a) => a.id === targetAccountId);
    if (!targetAcct) {
      return { ok: false, error: 'Staff account not found' };
    }
    const cleanEntry: MoneyEntry = {
      ...entry,
      a: Number(entry.a) || 0,
      d: (entry.d || todayKey).trim(),
      n: (entry.n || '').trim(),
      id: Date.now() + Math.floor(Math.random() * 1000),
    };
    if (!Number.isFinite(cleanEntry.a) || cleanEntry.a <= 0) {
      return { ok: false, error: 'Please enter a valid amount (₹)' };
    }
    const nextMoney = [...(targetAcct.money || []), cleanEntry];

    if (isCloudActive && shop) {
      if (isCloudStaff || !effectivePermissions.canManageMoney) {
        return { ok: false, error: 'You do not have permission to edit money entries' };
      }
      setShopAccounts((prev) =>
        prev.map((a) =>
          a.id === targetAccountId ? { ...a, money: nextMoney } : a
        )
      );
      void saveOwnerStaffPatch(shop.shopId, targetAccountId, {
        money: nextMoney,
      });
      return { ok: true };
    }

    setRoot((prev) => ({
      ...prev,
      accts: prev.accts.map((a) =>
        a.id === targetAccountId ? { ...a, money: nextMoney } : a
      ),
    }));
    return { ok: true };
  };

  const handleUpdateStaffProfile = (patch: {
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
    if (isCloudActive && shop) {
      if (isCloudStaff) {
        if (!firebaseUser) return;
        void saveStaffSelfProfile(
          shop.shopId,
          currentAccount.id,
          firebaseUser.uid,
          {
            name: patch.name,
            post: patch.post,
            ph: patch.ph,
            staffAddress: patch.staffAddress,
            workplaceType: patch.workplaceType,
            workplaceLocation: patch.workplaceLocation,
          }
        );
        return;
      }
      const nextName = patch.name ?? currentAccount.name;
      const nextPh = patch.ph ?? (currentAccount.ph || '');
      void saveOwnerStaffPatch(
        shop.shopId,
        currentAccount.id,
        {
          name: nextName,
          ph: nextPh,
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
          ...(patch.taEnabled !== undefined
            ? { taEnabled: patch.taEnabled }
            : {}),
          ...(patch.taAmount !== undefined ? { taAmount: patch.taAmount } : {}),
          ...(patch.taMode !== undefined ? { taMode: patch.taMode } : {}),
          ...(patch.daEnabled !== undefined
            ? { daEnabled: patch.daEnabled }
            : {}),
          ...(patch.daPercent !== undefined
            ? { daPercent: patch.daPercent }
            : {}),
          ...(patch.commissionEnabled !== undefined
            ? { commissionEnabled: patch.commissionEnabled }
            : {}),
          ...(patch.commissionRate !== undefined
            ? { commissionRate: patch.commissionRate }
            : {}),
        },
        {
          name: nextName,
          ...(patch.post !== undefined ? { post: patch.post } : {}),
        }
      );
      if (
        cloudRole === 'owner' &&
        firebaseUser &&
        patch.ph !== undefined &&
        currentAccount.id === member?.staffId &&
        isValidMobileNumber(patch.ph)
      ) {
        const cleanPh = normalizeMobileNumber(patch.ph);
        void updateShopOwnerPhone(shop.shopId, firebaseUser.uid, cleanPh).then(
          (saved) => {
            setShop((prev) => (prev ? { ...prev, ownerPhone: saved } : prev));
          }
        );
      }
      return;
    }
    const normalizedPatchPh =
      patch.ph !== undefined
        ? normalizeMobileNumber(patch.ph) || patch.ph.trim()
        : undefined;
    setRoot((prev) => {
      const nextAccts = prev.accts.map((a) =>
        a.id === currentAccount.id
          ? {
              ...a,
              ...(patch.name !== undefined ? { name: patch.name } : {}),
              ...(normalizedPatchPh !== undefined
                ? { ph: normalizedPatchPh }
                : {}),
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
              ...(patch.taEnabled !== undefined
                ? { taEnabled: patch.taEnabled }
                : {}),
              ...(patch.taAmount !== undefined
                ? { taAmount: patch.taAmount }
                : {}),
              ...(patch.taMode !== undefined ? { taMode: patch.taMode } : {}),
              ...(patch.daEnabled !== undefined
                ? { daEnabled: patch.daEnabled }
                : {}),
              ...(patch.daPercent !== undefined
                ? { daPercent: patch.daPercent }
                : {}),
              ...(patch.commissionEnabled !== undefined
                ? { commissionEnabled: patch.commissionEnabled }
                : {}),
              ...(patch.commissionRate !== undefined
                ? { commissionRate: patch.commissionRate }
                : {}),
            }
          : a
      );
      const nextShops =
        normalizedPatchPh !== undefined && prev.shops
          ? prev.shops.map((s) =>
              s.ownerAccountId === currentAccount.id
                ? {
                    ...s,
                    ownerPhone: normalizedPatchPh,
                  }
                : s
            )
          : prev.shops;
      return {
        ...prev,
        accts: nextAccts,
        shops: nextShops,
      };
    });
    if (
      firebaseUser &&
      !shop &&
      activePersonalAccountId &&
      currentAccount.id === activePersonalAccountId
    ) {
      const cleanWorkplace = patch.workplace?.trim();
      setPersonalStaffAccounts((prev) =>
        prev.map((p) =>
          p.accountId === activePersonalAccountId
            ? {
                ...p,
                ...(cleanWorkplace ? { workplace: cleanWorkplace } : {}),
                ...(patch.workplaceType !== undefined
                  ? { workplaceType: patch.workplaceType }
                  : {}),
                ...(patch.workplaceLocation !== undefined
                  ? { workplaceLocation: patch.workplaceLocation }
                  : {}),
                ...(patch.post !== undefined ? { post: patch.post } : {}),
                ...(patch.staffAddress !== undefined
                  ? { staffAddress: patch.staffAddress }
                  : {}),
                ...(patch.name !== undefined ? { name: patch.name } : {}),
                ...(normalizedPatchPh !== undefined
                  ? { ph: normalizedPatchPh }
                  : {}),
              }
            : p
        )
      );
      void updatePersonalStaffAccount(firebaseUser, activePersonalAccountId, {
        ...(cleanWorkplace ? { workplace: cleanWorkplace } : {}),
        ...(patch.workplaceType !== undefined
          ? { workplaceType: patch.workplaceType }
          : {}),
        ...(patch.workplaceLocation !== undefined
          ? { workplaceLocation: patch.workplaceLocation }
          : {}),
        ...(patch.post !== undefined ? { post: patch.post } : {}),
        ...(patch.staffAddress !== undefined
          ? { staffAddress: patch.staffAddress }
          : {}),
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(normalizedPatchPh !== undefined ? { ph: normalizedPatchPh } : {}),
      });
    }
  };

  const handleChangeSalary = (amount: number) => {
    const ymKey = `${year}-${monthIndex + 1 < 10 ? '0' : ''}${monthIndex + 1}`;
    if (isCloudActive && shop) {
      if (isCloudStaff) {
        if (isStaffSystemLocked) return;
        const nextSelfSal = {
          ...(currentAccount.selfSal || {}),
          [ymKey]: amount,
        };
        void saveStaffSelfData(shop.shopId, currentAccount.id, {
          selfSal: nextSelfSal,
        });
        return;
      }
      if (!effectivePermissions.canEditSalary) return;
      const prevOwnerSal = Number(currentAccount.sal?.[ymKey] || 0);
      const nextSal = { ...currentAccount.sal, [ymKey]: amount };
      const shouldSnapshotStaffSal =
        currentAccount.roleLabel !== 'owner' &&
        currentAccount.linkedUid !== shop.ownerUid &&
        prevOwnerSal > 0 &&
        prevOwnerSal !== amount &&
        !(ymKey in (currentAccount.selfSal || {}));
      void saveOwnerStaffPatch(shop.shopId, currentAccount.id, {
        sal: nextSal,
        ...(shouldSnapshotStaffSal
          ? {
              selfSal: {
                ...(currentAccount.selfSal || {}),
                [ymKey]: prevOwnerSal,
              },
            }
          : {}),
      });
      return;
    }
    updateCurrentAccount((acct) => ({
      ...acct,
      sal: {
        ...acct.sal,
        [ymKey]: amount,
      },
    }));
  };

  const handleChangeSalaryRule = (
    rule: SalaryRule,
    options?: { setAsDefault?: boolean; applyToAllStaff?: boolean }
  ) => {
    if (isCloudStaff || (isCloudActive && !effectivePermissions.canEditSalary)) {
      return;
    }
    const cleanRule = sanitizeSalaryRule(rule, activeShopDefaultSalaryRule);
    const shouldSaveDefault = Boolean(
      options?.setAsDefault || options?.applyToAllStaff
    );

    // 1. Cloud Shop: strictly scoped to THIS shopId in Firestore (never leaks to other shops)
    if (isCloudActive && shop) {
      if (shouldSaveDefault) {
        setShop((prev) =>
          prev && prev.shopId === shop.shopId
            ? { ...prev, defaultSalaryRule: cleanRule }
            : prev
        );
        setUserShops((prev) =>
          prev.map((item) =>
            item.shop.shopId === shop.shopId
              ? {
                  ...item,
                  shop: { ...item.shop, defaultSalaryRule: cleanRule },
                }
              : item
          )
        );
        void updateShopDefaultSalaryRule(shop.shopId, cleanRule);
        markShopSalaryRuleConfirmed(shop.shopId);
      }
      if (options?.applyToAllStaff) {
        const isMonthlyRule = !cleanRule.customDailyRate;
        const shouldUpdateAccount = (acct: Account) => {
          if (!isMonthlyRule) return true;
          return (
            readStaffSalaryInputFromSalMap(acct.sal, '').salaryType !== 'daily'
          );
        };
        const targets = shopAccounts.filter(shouldUpdateAccount);
        setShopAccounts((prev) =>
          prev.map((a) =>
            shouldUpdateAccount(a)
              ? {
                  ...a,
                  sal: applySalaryRuleToSalMap(a.sal, cleanRule),
                }
              : a
          )
        );
        for (const staffAcct of targets) {
          const nextSal = applySalaryRuleToSalMap(staffAcct.sal, cleanRule);
          void saveOwnerStaffPatch(shop.shopId, staffAcct.id, {
            sal: nextSal,
          });
        }
        return;
      }
      const nextSal = applySalaryRuleToSalMap(currentAccount.sal, cleanRule);
      void saveOwnerStaffPatch(shop.shopId, currentAccount.id, {
        sal: nextSal,
      });
      return;
    }

    // 2. Local Shopkeeper: strictly scoped to activeLocalShop.id only (never affects other local shops)
    if (effectiveUserType === 'shopkeeper' && activeLocalShop) {
      const targetShopId = activeLocalShop.id;
      if (shouldSaveDefault) {
        markShopSalaryRuleConfirmed(targetShopId);
      }
      const isMonthlyRule = !cleanRule.customDailyRate;
      setRoot((prev) => {
        const shopsBase =
          prev.shops && prev.shops.length > 0 ? prev.shops : localShops;
        const firstShopId = shopsBase[0]?.id;
        const nextShops = shouldSaveDefault
          ? shopsBase.map((s) =>
              s.id === targetShopId ? { ...s, defaultSalaryRule: cleanRule } : s
            )
          : prev.shops;
        return {
          ...prev,
          ...(nextShops ? { shops: nextShops } : {}),
          accts: prev.accts.map((a) => {
            const belongsToTargetShop =
              (a.shopId || firstShopId) === targetShopId;
            if (!belongsToTargetShop) return a;
            const isTarget = options?.applyToAllStaff
              ? !isMonthlyRule ||
                readStaffSalaryInputFromSalMap(a.sal, '').salaryType !== 'daily'
              : a.id === currentAccount.id;
            return isTarget
              ? { ...a, sal: applySalaryRuleToSalMap(a.sal, cleanRule) }
              : a;
          }),
        };
      });
      return;
    }

    // 3. Standalone Personal Staff (no shop)
    const savedDefault = shouldSaveDefault
      ? saveDefaultSalaryRule(cleanRule)
      : null;
    if (savedDefault) {
      setDefaultSalaryRule(savedDefault);
    }
    setRoot((prev) => ({
      ...prev,
      ...(savedDefault ? { defaultSalaryRule: savedDefault } : {}),
      accts: prev.accts.map((a) =>
        a.id === currentAccount.id
          ? { ...a, sal: applySalaryRuleToSalMap(a.sal, cleanRule) }
          : a
      ),
    }));
  };

  const handleAddLedgerEntry = (
    entry: Omit<MoneyEntry, 'id'>
  ): { ok: boolean; error?: string } => {
    const cleanEntry: MoneyEntry = {
      ...entry,
      a: Number(entry.a) || 0,
      d: (entry.d || todayKey).trim(),
      n: (entry.n || '').trim(),
      id: Date.now() + Math.floor(Math.random() * 1000),
    };
    if (!Number.isFinite(cleanEntry.a) || cleanEntry.a <= 0) {
      return { ok: false, error: 'Please enter a valid amount (₹)' };
    }
    if (isCloudActive && shop) {
      if (!currentAccount?.id || currentAccount.id === 'cloud_loading') {
        return {
          ok: false,
          error: 'Account is still loading. Please try again in a few seconds.',
        };
      }
      if (isCloudStaff) {
        if (isStaffSystemLocked) {
          return {
            ok: false,
            error: '🔒 Entries are locked due to a data mismatch',
          };
        }
        if (isDateLockedForShop(shop, cleanEntry.d, todayKey, nowHHMM)) {
          return {
            ok: false,
            error: '🔒 This date is locked — please contact the owner',
          };
        }
        const prevSelfMoney = currentAccount.selfMoney || [];
        const nextSelfMoney = [...prevSelfMoney, cleanEntry];
        const targetId = currentAccount.id;
        setShopAccounts((prev) =>
          prev.map((a) =>
            a.id === targetId ? { ...a, selfMoney: nextSelfMoney } : a
          )
        );
        void saveStaffSelfData(shop.shopId, targetId, {
          selfMoney: nextSelfMoney,
        }).catch((err) => {
          console.error('Failed to save staff ledger entry:', err);
          setShopAccounts((prev) =>
            prev.map((a) =>
              a.id === targetId ? { ...a, selfMoney: prevSelfMoney } : a
            )
          );
        });
        return { ok: true };
      }
      if (!effectivePermissions.canManageMoney) {
        return { ok: false, error: '🔒 You do not have permission to add transactions' };
      }
      const prevMoney = currentAccount.money || [];
      const nextMoney = [...prevMoney, cleanEntry];
      const targetId = currentAccount.id;
      setShopAccounts((prev) =>
        prev.map((a) => (a.id === targetId ? { ...a, money: nextMoney } : a))
      );
      void saveOwnerStaffPatch(shop.shopId, targetId, {
        money: nextMoney,
      }).catch((err) => {
        console.error('Failed to save owner ledger entry:', err);
        setShopAccounts((prev) =>
          prev.map((a) => (a.id === targetId ? { ...a, money: prevMoney } : a))
        );
      });
      return { ok: true };
    }
    updateCurrentAccount((acct) => ({
      ...acct,
      money: [...(acct.money || []), cleanEntry],
    }));
    return { ok: true };
  };

  const handleDeleteLedgerEntry = (id: number) => {
    if (isCloudActive && shop) {
      if (isCloudStaff) {
        if (isStaffSystemLocked) return;
        const prevSelfMoney = currentAccount.selfMoney || [];
        const target = prevSelfMoney.find((m) => m.id === id);
        if (
          !target ||
          isDateLockedForShop(shop, target.d, todayKey, nowHHMM)
        ) {
          return;
        }
        const nextSelfMoney = prevSelfMoney.filter((m) => m.id !== id);
        const targetId = currentAccount.id;
        setShopAccounts((prev) =>
          prev.map((a) =>
            a.id === targetId ? { ...a, selfMoney: nextSelfMoney } : a
          )
        );
        void saveStaffSelfData(shop.shopId, targetId, {
          selfMoney: nextSelfMoney,
        }).catch((err) => {
          console.error('Failed to delete staff ledger entry:', err);
          setShopAccounts((prev) =>
            prev.map((a) =>
              a.id === targetId ? { ...a, selfMoney: prevSelfMoney } : a
            )
          );
        });
        return;
      }
      if (!effectivePermissions.canManageMoney) return;
      const prevMoney = currentAccount.money || [];
      const nextMoney = prevMoney.filter((m) => m.id !== id);
      const targetId = currentAccount.id;
      setShopAccounts((prev) =>
        prev.map((a) => (a.id === targetId ? { ...a, money: nextMoney } : a))
      );
      void saveOwnerStaffPatch(shop.shopId, targetId, {
        money: nextMoney,
      }).catch((err) => {
        console.error('Failed to delete owner ledger entry:', err);
        setShopAccounts((prev) =>
          prev.map((a) => (a.id === targetId ? { ...a, money: prevMoney } : a))
        );
      });
      return;
    }
    updateCurrentAccount((acct) => ({
      ...acct,
      money: (acct.money || []).filter((m) => m.id !== id),
    }));
  };

  const handleUpdateLedgerEntry = (id: number, note: string) => {
    const cleanNote = note.trim();
    if (isCloudActive && shop) {
      if (isCloudStaff) {
        if (isStaffSystemLocked) return;
        const prevSelfMoney = currentAccount.selfMoney || [];
        const target = prevSelfMoney.find((m) => m.id === id);
        if (
          !target ||
          isDateLockedForShop(shop, target.d, todayKey, nowHHMM)
        ) {
          return;
        }
        const nextSelfMoney = prevSelfMoney.map((m) =>
          m.id === id ? { ...m, n: cleanNote } : m
        );
        const targetId = currentAccount.id;
        setShopAccounts((prev) =>
          prev.map((a) =>
            a.id === targetId ? { ...a, selfMoney: nextSelfMoney } : a
          )
        );
        void saveStaffSelfData(shop.shopId, targetId, {
          selfMoney: nextSelfMoney,
        }).catch((err) => {
          console.error('Failed to update staff ledger entry:', err);
          setShopAccounts((prev) =>
            prev.map((a) =>
              a.id === targetId ? { ...a, selfMoney: prevSelfMoney } : a
            )
          );
        });
        return;
      }
      if (!effectivePermissions.canManageMoney) return;
      const prevMoney = currentAccount.money || [];
      const nextMoney = prevMoney.map((m) =>
        m.id === id ? { ...m, n: cleanNote } : m
      );
      const targetId = currentAccount.id;
      setShopAccounts((prev) =>
        prev.map((a) => (a.id === targetId ? { ...a, money: nextMoney } : a))
      );
      void saveOwnerStaffPatch(shop.shopId, targetId, {
        money: nextMoney,
      }).catch((err) => {
        console.error('Failed to update owner ledger entry:', err);
        setShopAccounts((prev) =>
          prev.map((a) => (a.id === targetId ? { ...a, money: prevMoney } : a))
        );
      });
      return;
    }
    updateCurrentAccount((acct) => ({
      ...acct,
      money: (acct.money || []).map((m) =>
        m.id === id ? { ...m, n: cleanNote } : m
      ),
    }));
  };

  const handleSaveDefaultLoanEmi = (amount: number) => {
    const cleanAmt = Math.max(0, Math.round(amount));
    if (isCloudActive && shop) {
      if (isCloudStaff) {
        if (isStaffSystemLocked) return;
        const nextSelfSal = {
          ...(currentAccount.selfSal || {}),
          [SAL_LOAN_DEFAULT_EMI_KEY]: cleanAmt,
        };
        void saveStaffSelfData(shop.shopId, currentAccount.id, {
          selfSal: nextSelfSal,
        });
        return;
      }
      if (
        !effectivePermissions.canManageMoney &&
        !effectivePermissions.canEditSalary
      ) {
        return;
      }
      const nextSal = {
        ...currentAccount.sal,
        [SAL_LOAN_DEFAULT_EMI_KEY]: cleanAmt,
      };
      void saveOwnerStaffPatch(shop.shopId, currentAccount.id, {
        sal: nextSal,
      });
      return;
    }
    updateCurrentAccount((acct) => ({
      ...acct,
      sal: {
        ...acct.sal,
        [SAL_LOAN_DEFAULT_EMI_KEY]: cleanAmt,
      },
    }));
  };

  const canLockShopData =
    isCloudActive &&
    (cloudRole === 'owner' ||
      (cloudRole === 'manager' &&
        (effectivePermissions.canMarkAttendance ||
          effectivePermissions.canApproveRequests)));

  const smartAutoLockedRef = useRef<string>('');
  useEffect(() => {
    if (
      !isCloudActive ||
      !shop ||
      !firebaseUser ||
      !canLockShopData ||
      !smartClosingStatus?.isAutoLockReady
    ) {
      return;
    }
    if (shop.lockedDates?.[todayKey]) return;
    const guardKey = `${shop.shopId}_${todayKey}`;
    if (smartAutoLockedRef.current === guardKey) return;
    smartAutoLockedRef.current = guardKey;

    void lockShopDate(
      shop,
      todayKey,
      firebaseUser.uid,
      'Smart Closing Auto-Lock',
      true
    )
      .then((nextLocked) => {
        setShop((prev) =>
          prev && prev.shopId === shop.shopId
            ? {
                ...prev,
                lockedDates: nextLocked,
                lockStartDate: prev.lockStartDate || todayKey,
              }
            : prev
        );
      })
      .catch(() => {
        smartAutoLockedRef.current = '';
      });
  }, [
    isCloudActive,
    shop,
    firebaseUser,
    canLockShopData,
    smartClosingStatus?.isAutoLockReady,
    todayKey,
  ]);

  // Per-Day Data Lock & Mismatch Resolution Handlers
  const handleLockShopDate = async (dateKey: string) => {
    if (!canLockShopData || !shop || !firebaseUser || !member) {
      return;
    }
    const nextLocked = await lockShopDate(
      shop,
      dateKey,
      firebaseUser.uid,
      member.displayName || firebaseUser.displayName || 'Owner',
      false
    );
    setShop((prev) =>
      prev
        ? {
            ...prev,
            lockedDates: nextLocked,
            lockStartDate: prev.lockStartDate || dateKey,
          }
        : prev
    );
  };

  const handleUpdateShopCloseTime = async (closeTime: string) => {
    if (!isCloudActive || !shop || cloudRole !== 'owner') return;
    const saved = await updateShopCloseTime(
      shop.shopId,
      closeTime,
      shop.lockStartDate || todayKey
    );
    setShop((prev) =>
      prev
        ? {
            ...prev,
            shopCloseTime: saved,
            lockStartDate: prev.lockStartDate || todayKey,
          }
        : prev
    );
  };

  const handleSendMismatchReview = async (
    mismatch: DataMismatchItem,
    note: string
  ) => {
    if (!isCloudActive || !shop || !firebaseUser || !isCloudStaff) return;
    const targetDate = mismatch.dateKey || `${mismatch.ymKey}-01`;
    await submitShopRequest(shop, {
      staffId: currentAccount.id,
      staffUid: firebaseUser.uid,
      staffName: currentAccount.name || firebaseUser.displayName || 'Staff',
      type: 'review',
      requestedStatus: mismatchToRequestStatus(mismatch),
      fromDate: targetDate,
      toDate: targetDate,
      reason:
        note.trim() ||
        `${mismatch.title}: Staff=${mismatch.staffDisplay}, Owner=${mismatch.ownerDisplay}`,
    });
  };

  const handleResolveMismatch = async (
    staffAccount: Account,
    mismatch: DataMismatchItem,
    mode: 'accept_staff' | 'keep_owner'
  ) => {
    if (!canLockShopData || !shop || !firebaseUser || !member) {
      return;
    }
    const patch = buildMismatchResolutionPatch(staffAccount, mismatch, mode);
    await saveOwnerStaffPatch(shop.shopId, staffAccount.id, patch);

    // Mark any matching pending review request as resolved
    const targetDate = mismatch.dateKey || `${mismatch.ymKey}-01`;
    const relatedReqs = shopRequests.filter(
      (r) =>
        r.staffId === staffAccount.id &&
        r.type === 'review' &&
        r.status === 'pending' &&
        r.fromDate === targetDate
    );
    for (const req of relatedReqs) {
      await reviewShopRequest(
        shop,
        req,
        patch.days || staffAccount.days || {},
        mode === 'accept_staff' ? 'approved' : 'rejected',
        firebaseUser.uid,
        member.displayName || firebaseUser.displayName || 'Owner',
        mode === 'accept_staff'
          ? 'Owner updated the record to match staff entry'
          : 'Owner confirmed and matched the shop record'
      );
    }
  };

  const handleSelectAccount = (id: string) => {
    setShopViewMode('single');
    if (isCloudActive) {
      setSelectedCloudStaffId(id);
      setManualUpToDate(null);
      return;
    }
    if (id === root.cur) return;
    setRoot((prev) => ({ ...prev, cur: id }));
    setManualUpToDate(null);
  };

  const handleChangeUserType = (nextType: UserAccountType) => {
    if (isCloudActive) return;
    if (nextType === 'shopkeeper') {
      setShopViewMode('all');
      let savedWorkplace = '';
      try {
        const raw = localStorage.getItem('meri_hazri_staff_prefs_v1');
        if (raw) {
          const parsed = JSON.parse(raw) as { workplace?: string };
          savedWorkplace = (parsed.workplace || '').trim();
        }
      } catch {
        // ignore
      }
      setRoot((prev) => {
        const personalAcct = resolvePersonalAccount(prev);
        const existingShops = prev.shops && prev.shops.length > 0 ? prev.shops : null;
        if (existingShops) {
          return {
            ...prev,
            userType: 'shopkeeper',
            personalAccountId: prev.personalAccountId || personalAcct?.id,
            activeShopId: prev.activeShopId || existingShops[0].id,
          };
        }
        const shopId = 'shop_1';
        const ownerAcct =
          personalAcct || prev.accts.find((a) => a.id === prev.cur) || prev.accts[0];
        const newShop: LocalShop = {
          id: shopId,
          name: savedWorkplace || 'My Shop',
          ownerPhone: normalizeMobileNumber(ownerAcct?.ph) || ownerAcct?.ph || '',
          ownerAccountId: ownerAcct?.id || 'a1',
        };
        return {
          ...prev,
          userType: 'shopkeeper',
          personalAccountId: ownerAcct?.id || prev.personalAccountId,
          activeShopId: shopId,
          shops: [newShop],
          accts: prev.accts.map((a) => ({
            ...a,
            shopId: a.shopId || shopId,
            roleLabel: a.id === ownerAcct?.id ? 'owner' : 'staff',
          })),
        };
      });
    } else {
      setRoot((prev) => {
        const personalAcct = resolvePersonalAccount(prev);
        return {
          ...prev,
          userType: 'staff',
          personalAccountId: personalAcct?.id || prev.personalAccountId,
          cur: personalAcct ? personalAcct.id : prev.cur,
        };
      });
      setManualUpToDate(null);
    }
  };

  const handleSwitchLocalShop = (shopId: string) => {
    setShopViewMode('all');
    setRoot((prev) => {
      const targetShop = prev.shops?.find((s) => s.id === shopId);
      if (!targetShop) return prev;
      const targetAcct =
        prev.accts.find((a) => a.id === targetShop.ownerAccountId) ||
        prev.accts.find((a) => a.shopId === shopId) ||
        prev.accts[0];
      return {
        ...prev,
        activeShopId: shopId,
        cur: targetAcct ? targetAcct.id : prev.cur,
      };
    });
    setManualUpToDate(null);
  };

  const handleCreateLocalShop = ({
    shopName,
    ownerName,
    ownerPhone,
    defaultSalaryRule: incomingShopRule,
    tradeType,
  }: {
    shopName: string;
    ownerName: string;
    ownerPhone: string;
    defaultSalaryRule?: SalaryRule;
    tradeType?: ShopTradeType;
  }) => {
    const newShopId = `shop_${Date.now()}`;
    const newOwnerId = `a_${Date.now()}`;
    const cleanPhone = normalizeMobileNumber(ownerPhone);
    const shopRule = sanitizeSalaryRule(
      incomingShopRule || DEFAULT_26_SALARY_RULE,
      DEFAULT_26_SALARY_RULE
    );
    const resolvedTradeType: ShopTradeType = tradeType || 'retailer';
    const ownerAcct: Account = {
      id: newOwnerId,
      name: ownerName.trim(),
      ph: cleanPhone,
      em: '',
      photo: '',
      emo: '',
      pin: '',
      days: {},
      money: [],
      sal: applySalaryRuleToSalMap({}, shopRule),
      stories: [],
      shopId: newShopId,
      roleLabel: 'owner',
    };
    const newShop: LocalShop = {
      id: newShopId,
      name: shopName.trim(),
      ownerPhone: cleanPhone,
      ownerAccountId: newOwnerId,
      defaultSalaryRule: shopRule,
      tradeType: resolvedTradeType,
    };
    setRoot((prev) => {
      const existingShops =
        prev.shops && prev.shops.length > 0 ? prev.shops : localShops;
      return {
        ...prev,
        userType: 'shopkeeper',
        activeShopId: newShopId,
        shops: [...existingShops, newShop],
        cur: newOwnerId,
        accts: [...prev.accts, ownerAcct],
      };
    });
    if (businessProfile) {
      const nextBiz: BusinessSetupProfile = {
        ...businessProfile,
        businessDisplayName: shopName.trim(),
        shopTradeType: resolvedTradeType,
        updatedAt: Date.now(),
      };
      saveBusinessProfile(nextBiz);
      setBusinessProfile(nextBiz);
    }
    setManualUpToDate(null);
  };

  const handleDeleteLocalShop = (shopId: string) => {
    setRoot((prev) => {
      const existingShops =
        prev.shops && prev.shops.length > 0 ? prev.shops : localShops;
      const remainingShops = existingShops.filter((s) => s.id !== shopId);
      const remainingAccts = prev.accts.filter(
        (a) => (a.shopId || existingShops[0]?.id) !== shopId
      );

      if (remainingShops.length > 0) {
        const nextShop =
          prev.activeShopId === shopId
            ? remainingShops[0]
            : remainingShops.find((s) => s.id === prev.activeShopId) ||
              remainingShops[0];
        const nextAcct =
          remainingAccts.find((a) => a.id === nextShop.ownerAccountId) ||
          remainingAccts.find((a) => a.shopId === nextShop.id) ||
          remainingAccts[0];
        if (nextAcct) {
          return {
            ...prev,
            activeShopId: nextShop.id,
            shops: remainingShops,
            cur: nextAcct.id,
            accts: remainingAccts,
          };
        }
      }

      // If the user deleted the very last local shop, reset cleanly to a blank shop
      const freshShopId = `shop_${Date.now()}`;
      const freshOwnerId = `a_${Date.now()}`;
      const freshOwner: Account = {
        id: freshOwnerId,
        name: 'Owner',
        ph: '',
        em: '',
        photo: '',
        emo: '',
        pin: '',
        days: {},
        money: [],
        sal: {},
        stories: [],
        shopId: freshShopId,
        roleLabel: 'owner',
      };
      const freshShop: LocalShop = {
        id: freshShopId,
        name: 'My Shop',
        ownerPhone: '',
        ownerAccountId: freshOwnerId,
      };
      return {
        ...prev,
        activeShopId: freshShopId,
        shops: [freshShop],
        cur: freshOwnerId,
        accts: [freshOwner],
      };
    });
    setShopViewMode('all');
    setManualUpToDate(null);
  };

  const handleLeaveStaffShop = async (targetShopId: string) => {
    const activeUser = firebaseUser || auth.currentUser;
    if (!activeUser) return;
    const isLeavingActive = shop?.shopId === targetShopId;

    if (isLeavingActive) {
      workspaceUnsubRef.current?.();
      workspaceUnsubRef.current = null;
      setShop(null);
      setMember(null);
      setShopDirectory([]);
      setShopAccounts([]);
      setFollowedStaffIds(new Set());
      setShopShares([]);
      setShopMembers([]);
      setShopRequests([]);
      setSelectedCloudStaffId('');
      setSelectedDateKey(null);
    }

    await removeJoinedShopFromUser(activeUser, targetShopId);
    const { shopIds } = await ensureUserDoc(activeUser);
    const refreshedShops = await loadUserShops(activeUser, shopIds);
    setUserShops(refreshedShops);

    if (isLeavingActive) {
      setWorkspaceSwitcherTab('staff');
      setWorkspaceSwitcherOpen(true);
    }
  };

  const handleDeleteStaffPersonalAccount = async (accountId: string) => {
    const activeUser = firebaseUser || auth.currentUser;
    const isDeletingActive =
      activePersonalAccountId === accountId || currentAccount.id === accountId;
    const isPersonalCloudAccount = personalStaffAccounts.some(
      (p) => p.accountId === accountId
    );

    if (activeUser && isPersonalCloudAccount) {
      await deletePersonalStaffAccount(activeUser, accountId);
      setPersonalStaffAccounts((prev) =>
        prev.filter((p) => p.accountId !== accountId)
      );
      if (activePersonalAccountId === accountId) {
        setActivePersonalAccountId('');
      }
    }

    setRoot((prev) => {
      const remaining = prev.accts.filter((a) => a.id !== accountId);
      if (remaining.length > 0) {
        return {
          ...prev,
          accts: remaining,
          cur: prev.cur === accountId ? remaining[0].id : prev.cur,
        };
      }
      const freshId = `a_${Date.now()}`;
      const freshAcct: Account = {
        id: freshId,
        name: activeUser?.displayName || 'My Account',
        ph: '',
        em: activeUser?.email || '',
        photo: '',
        emo: '',
        pin: '',
        days: {},
        money: [],
        sal: {},
        stories: [],
      };
      return {
        ...prev,
        accts: [freshAcct],
        cur: freshId,
      };
    });

    if (isDeletingActive && activeUser) {
      setWorkspaceSwitcherTab('staff');
      setWorkspaceSwitcherOpen(true);
    }
  };

  const handleSaveAccount = async (
    mode: 'add' | 'edit',
    payload: {
      id?: string;
      name: string;
      post?: string;
      ph: string;
      em: string;
      photo: string;
      emo: string;
      ownerPhone?: string;
      salaryType?: 'monthly' | 'daily';
      salaryAmount?: number;
      taEnabled?: boolean;
      taAmount?: number;
      taMode?: 'monthly' | 'per_day';
      daEnabled?: boolean;
      daPercent?: number;
      commissionEnabled?: boolean;
      commissionRate?: number;
    }
  ) => {
    const activeYmKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const cleanPost = (payload.post || '').trim().slice(0, 80);
    const hasSalaryInput =
      payload.salaryType !== undefined &&
      payload.salaryAmount !== undefined &&
      payload.salaryAmount > 0;

    if (isCloudActive && shop) {
      if (mode === 'add') {
        if (isCloudStaff || !effectivePermissions.canManageStaff) return;
        const initialSalMap = hasSalaryInput
          ? applyStaffSalaryInputToSalMap(
              {},
              payload.salaryType!,
              payload.salaryAmount!,
              activeYmKey,
              activeShopDefaultSalaryRule
            )
          : applySalaryRuleToSalMap({}, activeShopDefaultSalaryRule);

        const createdId = await addShopStaff(shop, {
          ...payload,
          post: cleanPost,
          initialSalaryRule: activeShopDefaultSalaryRule,
          initialSalMap,
        });
        const cleanStaffPh = normalizeMobileNumber(payload.ph);
        const optimisticStaff: Account = {
          id: createdId,
          name: payload.name.trim() || 'Staff',
          post: cleanPost,
          ph: cleanStaffPh,
          em: payload.em.trim().toLowerCase(),
          photo: payload.photo || '',
          emo: payload.emo || '',
          days: {},
          selfDays: {},
          money: [],
          selfMoney: [],
          sal: initialSalMap,
          selfSal: initialSalMap,
          stories: [],
          linkedUid: '',
          linkedEmail: payload.em.trim().toLowerCase(),
          roleLabel: 'staff',
          ...(payload.taEnabled !== undefined
            ? { taEnabled: payload.taEnabled }
            : {}),
          ...(payload.taAmount !== undefined
            ? { taAmount: payload.taAmount }
            : {}),
          ...(payload.taMode !== undefined ? { taMode: payload.taMode } : {}),
          ...(payload.daEnabled !== undefined
            ? { daEnabled: payload.daEnabled }
            : {}),
          ...(payload.daPercent !== undefined
            ? { daPercent: payload.daPercent }
            : {}),
          ...(payload.commissionEnabled !== undefined
            ? { commissionEnabled: payload.commissionEnabled }
            : {}),
          ...(payload.commissionRate !== undefined
            ? { commissionRate: payload.commissionRate }
            : {}),
        };
        setShopAccounts((prev) =>
          prev.some((a) => a.id === createdId)
            ? prev
            : [...prev, optimisticStaff]
        );
        setSelectedCloudStaffId(createdId);
        setManualUpToDate(null);
        return;
      }
      if (mode === 'edit' && payload.id) {
        if (isCloudStaff) {
          if (!firebaseUser) return;
          await saveStaffSelfProfile(shop.shopId, payload.id, firebaseUser.uid, {
            name: payload.name,
            ph: payload.ph,
            photo: payload.photo,
            emo: payload.emo,
          });
        } else {
          const existingAcct = shopAccounts.find((a) => a.id === payload.id);
          const nextSalPatch = hasSalaryInput
            ? applyStaffSalaryInputToSalMap(
                existingAcct?.sal,
                payload.salaryType!,
                payload.salaryAmount!,
                activeYmKey,
                activeShopDefaultSalaryRule
              )
            : undefined;
          await saveOwnerStaffPatch(
            shop.shopId,
            payload.id,
            {
              name: payload.name,
              post: cleanPost,
              ph: payload.ph,
              em: payload.em,
              ...(nextSalPatch ? { sal: nextSalPatch } : {}),
              ...(payload.taEnabled !== undefined
                ? { taEnabled: payload.taEnabled }
                : {}),
              ...(payload.taAmount !== undefined
                ? { taAmount: payload.taAmount }
                : {}),
              ...(payload.taMode !== undefined
                ? { taMode: payload.taMode }
                : {}),
              ...(payload.daEnabled !== undefined
                ? { daEnabled: payload.daEnabled }
                : {}),
              ...(payload.daPercent !== undefined
                ? { daPercent: payload.daPercent }
                : {}),
              ...(payload.commissionEnabled !== undefined
                ? { commissionEnabled: payload.commissionEnabled }
                : {}),
              ...(payload.commissionRate !== undefined
                ? { commissionRate: payload.commissionRate }
                : {}),
            },
            {
              name: payload.name,
              post: cleanPost,
              photo: payload.photo,
              emo: payload.emo,
            }
          );
          if (
            cloudRole === 'owner' &&
            firebaseUser &&
            payload.id === member?.staffId &&
            isValidMobileNumber(payload.ph)
          ) {
            const cleanPh = normalizeMobileNumber(payload.ph);
            const savedPh = await updateShopOwnerPhone(
              shop.shopId,
              firebaseUser.uid,
              cleanPh
            );
            setShop((prev) => (prev ? { ...prev, ownerPhone: savedPh } : prev));
          }
        }
        return;
      }
      return;
    }

    if (mode === 'add') {
      if (effectiveUserType !== 'shopkeeper') {
        throw new Error('Staff members can only maintain a single personal account');
      }
      const cleanStaffPh = normalizeMobileNumber(payload.ph);
      if (payload.ph.trim() && !isValidMobileNumber(cleanStaffPh)) {
        throw new Error(
          'Please enter a valid 10-digit staff mobile number (or leave blank)'
        );
      }

      const targetShopId = activeLocalShop?.id || 'shop_1';
      const newId = `a${Date.now()}`;
      const initialLocalSal = hasSalaryInput
        ? applyStaffSalaryInputToSalMap(
            {},
            payload.salaryType!,
            payload.salaryAmount!,
            activeYmKey,
            activeShopDefaultSalaryRule
          )
        : applySalaryRuleToSalMap({}, activeShopDefaultSalaryRule);
      const baseAcct: Account = {
        id: newId,
        name: payload.name,
        post: cleanPost,
        ph: cleanStaffPh,
        em: payload.em,
        photo: payload.photo,
        emo: payload.emo,
        pin: '',
        days: {},
        money: [],
        sal: initialLocalSal,
        stories: [],
        shopId: targetShopId,
        roleLabel: 'staff',
        phoneVerified: Boolean(cleanStaffPh),
        ...(payload.taEnabled !== undefined
          ? { taEnabled: payload.taEnabled }
          : {}),
        ...(payload.taAmount !== undefined
          ? { taAmount: payload.taAmount }
          : {}),
        ...(payload.taMode !== undefined ? { taMode: payload.taMode } : {}),
        ...(payload.daEnabled !== undefined
          ? { daEnabled: payload.daEnabled }
          : {}),
        ...(payload.daPercent !== undefined
          ? { daPercent: payload.daPercent }
          : {}),
        ...(payload.commissionEnabled !== undefined
          ? { commissionEnabled: payload.commissionEnabled }
          : {}),
        ...(payload.commissionRate !== undefined
          ? { commissionRate: payload.commissionRate }
          : {}),
      };

      const applyLocalStaffAdd = (createdAcct: Account) => {
        setRoot((prev) => {
          const shopsBase =
            prev.shops && prev.shops.length > 0 ? prev.shops : localShops;
          return {
            ...prev,
            userType: 'shopkeeper',
            activeShopId: targetShopId,
            shops: shopsBase,
            cur: newId,
            accts: [...prev.accts, createdAcct],
          };
        });
      };

      applyLocalStaffAdd(baseAcct);
      setManualUpToDate(null);

      // If signed in with Google, immediately ensure this staff is also persisted to Cloud Firestore
      // so it NEVER disappears after reload or sign-out/sign-in!
      if (firebaseUser) {
        void (async () => {
          try {
            const bizTypeId = businessProfile?.businessTypeId || 'shopkeeper';
            const existingShopId =
              businessProfile?.cloudShopId ||
              getBusinessCloudShopId(bizTypeId) ||
              userShops.find((s) => s.role === 'owner' || s.role === 'manager')
                ?.shop.shopId ||
              '';

            if (existingShopId) {
              const ctx = await loadActiveShopContext(
                firebaseUser,
                existingShopId
              );
              if (ctx && ctx.member.role !== 'staff') {
                syncedLocalStaffKeysRef.current.add(
                  `${ctx.shop.shopId}::${baseAcct.id}`
                );
                await addShopStaff(ctx.shop, {
                  name: baseAcct.name,
                  post: cleanPost,
                  ph: cleanStaffPh,
                  em: baseAcct.em || '',
                  photo: baseAcct.photo || '',
                  emo: baseAcct.emo || '',
                  initialSalaryRule:
                    ctx.shop.defaultSalaryRule || activeShopDefaultSalaryRule,
                  initialSalMap: initialLocalSal,
                  taEnabled: baseAcct.taEnabled,
                  taAmount: baseAcct.taAmount,
                  taMode: baseAcct.taMode,
                  daEnabled: baseAcct.daEnabled,
                  daPercent: baseAcct.daPercent,
                  commissionEnabled: baseAcct.commissionEnabled,
                  commissionRate: baseAcct.commissionRate,
                });
                setBusinessCloudShopId(bizTypeId, ctx.shop.shopId);
                if (
                  businessProfile &&
                  businessProfile.cloudShopId !== ctx.shop.shopId
                ) {
                  const nextBiz: BusinessSetupProfile = {
                    ...businessProfile,
                    cloudShopId: ctx.shop.shopId,
                    updatedAt: Date.now(),
                  };
                  saveBusinessProfile(nextBiz);
                  setBusinessProfile(nextBiz);
                  void saveUserBusinessProfile(firebaseUser, nextBiz);
                }
                setShop(ctx.shop);
                setMember(ctx.member);
                setSelectedCloudStaffId(ctx.member.staffId || '');
                setShopViewMode('all');
                return;
              }
            }

            // No cloud shop exists yet for this signed-in owner -> create one seamlessly with all current local staff
            const shopTitle =
              (activeLocalShop?.name || '').trim() ||
              (businessProfile?.businessDisplayName || '').trim() ||
              (businessProfile?.businessSubType || '').trim() ||
              'My Shop';
            const seedAccts = [...activeAccounts, baseAcct];
            const res = await createShopWorkspace(
              firebaseUser,
              shopTitle,
              seedAccts,
              activeOwnerPhone || '',
              {
                allowEmptyPhone: true,
                defaultSalaryRule: activeShopDefaultSalaryRule,
              }
            );
            seedAccts.forEach((a) => {
              syncedLocalStaffKeysRef.current.add(`${res.shop.shopId}::${a.id}`);
            });
            setBusinessCloudShopId(bizTypeId, res.shop.shopId);
            if (businessProfile) {
              const nextBiz: BusinessSetupProfile = {
                ...businessProfile,
                cloudShopId: res.shop.shopId,
                updatedAt: Date.now(),
              };
              saveBusinessProfile(nextBiz);
              setBusinessProfile(nextBiz);
              void saveUserBusinessProfile(firebaseUser, nextBiz);
            }
            setShopAccounts(seedAccts);
            setShop(res.shop);
            setMember(res.member);
            setSelectedCloudStaffId(res.member.staffId || '');
            setShopViewMode('all');
            const { shopIds } = await ensureUserDoc(firebaseUser);
            const refreshedShops = await loadUserShops(firebaseUser, shopIds);
            setUserShops(refreshedShops);
          } catch (syncErr) {
            console.warn(
              'Auto cloud backup for new staff deferred (will retry when online):',
              syncErr
            );
          }
        })();
      }
    } else if (payload.id) {
      const cleanPh = normalizeMobileNumber(payload.ph) || payload.ph.trim();
      setRoot((prev) => ({
        ...prev,
        shops: prev.shops?.map((s) =>
          s.ownerAccountId === payload.id ? { ...s, ownerPhone: cleanPh } : s
        ),
        accts: prev.accts.map((a) => {
          if (a.id !== payload.id) return a;
          const updatedSal = hasSalaryInput
            ? applyStaffSalaryInputToSalMap(
                a.sal,
                payload.salaryType!,
                payload.salaryAmount!,
                activeYmKey,
                activeShopDefaultSalaryRule
              )
            : a.sal;
          return {
            ...a,
            name: payload.name,
            post: cleanPost,
            ph: cleanPh,
            em: payload.em,
            photo: payload.photo,
            emo: payload.emo,
            sal: updatedSal,
            ...(payload.taEnabled !== undefined
              ? { taEnabled: payload.taEnabled }
              : {}),
            ...(payload.taAmount !== undefined
              ? { taAmount: payload.taAmount }
              : {}),
            ...(payload.taMode !== undefined ? { taMode: payload.taMode } : {}),
            ...(payload.daEnabled !== undefined
              ? { daEnabled: payload.daEnabled }
              : {}),
            ...(payload.daPercent !== undefined
              ? { daPercent: payload.daPercent }
              : {}),
            ...(payload.commissionEnabled !== undefined
              ? { commissionEnabled: payload.commissionEnabled }
              : {}),
            ...(payload.commissionRate !== undefined
              ? { commissionRate: payload.commissionRate }
              : {}),
          };
        }),
      }));
    }
  };

  const handleDeleteAccount = (id: string) => {
    if (isCloudActive && shop) {
      if (
        isCloudStaff ||
        !effectivePermissions.canManageStaff ||
        activeAccounts.length < 2
      ) {
        return;
      }
      const targetDir = shopDirectory.find((d) => d.staffId === id);
      const targetAcct = shopAccounts.find((a) => a.id === id);
      const linkedUid = targetDir?.linkedUid || targetAcct?.linkedUid || '';
      void deleteShopStaff(shop.shopId, id, {
        linkedUid,
        ownerUid: shop.ownerUid,
        isOwner: cloudRole === 'owner',
        managerUids: shop.managerUids,
      });
      return;
    }

    if (root.accts.length < 2) return;
    const target = root.accts.find((a) => a.id === id);
    if (!target || target.roleLabel === 'owner' || target.id === root.personalAccountId) return;
    target.stories?.forEach((s) => {
      if (s.mediaId) void deleteMediaBlob(s.mediaId);
    });
    setRoot((prev) => {
      const remaining = prev.accts.filter((a) => a.id !== id);
      const sameShopRemaining = activeLocalShop
        ? remaining.filter(
            (a) => (a.shopId || localShops[0]?.id) === activeLocalShop.id
          )
        : remaining;
      const nextFallback = sameShopRemaining[0] || remaining[0];
      return {
        ...prev,
        cur: prev.cur === id && nextFallback ? nextFallback.id : prev.cur,
        accts: remaining,
      };
    });
  };

  const openStoryComposer = (mode: StoryMediaType = 'photo') => {
    setStoryComposerMode(mode);
    setStoryComposerOpen(true);
  };

  const handlePostStory = (
    story: Omit<Story, 'id' | 'ts'> & { id?: string }
  ) => {
    const newStory: Story = {
      ...story,
      id: story.id || `s${Date.now()}`,
      ts: Date.now(),
    };
    if (isCloudActive && shop) {
      const targetDir = shopDirectory.find(
        (d) => d.staffId === currentAccount.id
      );
      const existing = targetDir?.stories || currentAccount.stories || [];
      const kept = [...existing, newStory].slice(-8);
      void saveStaffDirectoryProfile(shop.shopId, currentAccount.id, {
        stories: kept,
      });
      return;
    }

    updateCurrentAccount((acct) => {
      const existing = acct.stories || [];
      const combined = [...existing, newStory];
      const kept = combined.slice(-12);
      const removed = combined.slice(0, Math.max(0, combined.length - 12));
      removed.forEach((s) => {
        if (s.mediaId) void deleteMediaBlob(s.mediaId);
      });
      return {
        ...acct,
        stories: kept,
      };
    });
  };

  const handleDeleteStory = (accountId: string, storyId: string) => {
    if (isCloudActive && shop) {
      if (!isCloudOwnerOrManager && accountId !== currentAccount.id) return;
      const targetDir = shopDirectory.find((d) => d.staffId === accountId);
      const nextStories = (targetDir?.stories || []).filter(
        (s) => s.id !== storyId
      );
      void saveStaffDirectoryProfile(shop.shopId, accountId, {
        stories: nextStories,
      });
      return;
    }

    const acct = root.accts.find((a) => a.id === accountId);
    const target = acct?.stories?.find((s) => s.id === storyId);
    if (target?.mediaId) {
      void deleteMediaBlob(target.mediaId);
    }
    setRoot((prev) => ({
      ...prev,
      accts: prev.accts.map((a) =>
        a.id === accountId
          ? {
              ...a,
              stories: (a.stories || []).filter((s) => s.id !== storyId),
            }
          : a
      ),
    }));
  };

  const handleReactStory = (
    accountId: string,
    storyId: string,
    emoji: string
  ) => {
    if (isCloudActive && shop) {
      if (!isCloudOwnerOrManager && accountId !== currentAccount.id) return;
      const targetDir = shopDirectory.find((d) => d.staffId === accountId);
      if (!targetDir) return;
      const nextStories = targetDir.stories.map((s) =>
        s.id === storyId
          ? {
              ...s,
              reactions: {
                ...(s.reactions || {}),
                [emoji]: ((s.reactions || {})[emoji] || 0) + 1,
              },
            }
          : s
      );
      void saveStaffDirectoryProfile(shop.shopId, accountId, {
        stories: nextStories,
      });
      return;
    }

    setRoot((prev) => ({
      ...prev,
      accts: prev.accts.map((a) =>
        a.id === accountId
          ? {
              ...a,
              stories: (a.stories || []).map((s) =>
                s.id === storyId
                  ? {
                      ...s,
                      reactions: {
                        ...(s.reactions || {}),
                        [emoji]: ((s.reactions || {})[emoji] || 0) + 1,
                      },
                    }
                  : s
              ),
            }
          : a
      ),
    }));
  };

  const handleMarkStoryViewed = (accountId: string, storyId: string) => {
    setViewedStoryIds((prev) => {
      if (prev[storyId]) return prev;
      if (isCloudActive && shop) {
        if (isCloudOwnerOrManager || accountId === currentAccount.id) {
          const targetDir = shopDirectory.find((d) => d.staffId === accountId);
          if (targetDir) {
            const nextStories = targetDir.stories.map((s) =>
              s.id === storyId ? { ...s, views: (s.views || 0) + 1 } : s
            );
            void saveStaffDirectoryProfile(shop.shopId, accountId, {
              stories: nextStories,
            });
          }
        }
        return { ...prev, [storyId]: true };
      }

      setRoot((r) => ({
        ...r,
        accts: r.accts.map((a) =>
          a.id === accountId
            ? {
                ...a,
                stories: (a.stories || []).map((s) =>
                  s.id === storyId
                    ? { ...s, views: (s.views || 0) + 1 }
                    : s
                ),
              }
            : a
        ),
      }));
      return { ...prev, [storyId]: true };
    });
  };

  const handleAccountNameClick = () => {
    const nowMs = Date.now();
    if (
      nowMs - lastTapRef.current < 450 &&
      !isCloudStaff &&
      effectivePermissions.canManageStaff
    ) {
      lastTapRef.current = 0;
      setAccountModal({ open: true, mode: 'add' });
      return;
    }
    lastTapRef.current = nowMs;
    setAccountModal({ open: true, mode: 'list' });
  };

  const resolveProfileForShop = useCallback(
    (
      targetShop: ShopDoc,
      fallbackProfile?: BusinessSetupProfile | null
    ): BusinessSetupProfile => {
      if (targetShop.businessProfile) {
        return {
          ...targetShop.businessProfile,
          cloudShopId: targetShop.shopId,
          businessDisplayName:
            targetShop.name && targetShop.name !== 'My Shop'
              ? targetShop.name
              : targetShop.businessProfile.businessDisplayName ||
                targetShop.name,
        };
      }
      if (
        fallbackProfile &&
        (!fallbackProfile.cloudShopId ||
          fallbackProfile.cloudShopId === targetShop.shopId)
      ) {
        return {
          ...fallbackProfile,
          cloudShopId: targetShop.shopId,
          businessDisplayName:
            targetShop.name && targetShop.name !== 'My Shop'
              ? targetShop.name
              : fallbackProfile.businessDisplayName || targetShop.name,
        };
      }
      const base = buildBusinessProfileFromWizard({
        businessTypeId: 'shopkeeper',
        businessTypeLabel: 'Shop / Store',
        businessSubType: 'Shop',
        maxStaffCount: 9,
        maxStaffSalary: 20000,
        stateCode: 'CG',
        district: '',
      });
      return {
        ...base,
        businessDisplayName: targetShop.name || 'My Shop',
        cloudShopId: targetShop.shopId,
        updatedAt: Date.now(),
      };
    },
    []
  );

  const handleSwitchShopWorkspace = async (targetShopId: string) => {
    const activeUser = firebaseUser || auth.currentUser;
    if (!activeUser || !targetShopId) return;
    const ctx = await switchActiveShop(activeUser, targetShopId);
    if (!ctx) return;

    if (ctx.member.role !== 'staff') {
      const targetBiz = resolveProfileForShop(ctx.shop, businessProfile);
      const isDedicated =
        targetBiz.businessTypeId === 'landlord' ||
        targetBiz.businessTypeId === 'coaching' ||
        targetBiz.businessTypeId === 'service' ||
        targetBiz.businessTypeId === 'contractor' ||
        targetBiz.businessTypeId === 'transport';

      try {
        localStorage.setItem('meri_hazri_role_category_v1', 'shopkeeper');
        localStorage.setItem('meri_hazri_shopkeeper_active_v1', '1');
        localStorage.setItem('meri_hazri_welcome_auth_v2', '1');
      } catch {
        // ignore
      }

      setBusinessCloudShopId(targetBiz.businessTypeId, ctx.shop.shopId);
      saveBusinessProfile(targetBiz);
      setBusinessProfile(targetBiz);
      void saveUserAccountCategory(activeUser, 'shopkeeper');
      void saveUserBusinessProfile(activeUser, targetBiz);
      if (!ctx.shop.businessProfile) {
        void updateShopBusinessProfile(ctx.shop.shopId, targetBiz);
      }

      if (isDedicated) {
        setIsolatedBizKey(null);
        setOpenDedicatedProfile(false);
        setRoot((prev) => ({
          ...prev,
          userType: 'shopkeeper',
          businessProfile: targetBiz,
        }));
      } else {
        activateIsolatedPayrollWorkspace(targetBiz, defaultSalaryRule);
      }

      setShopDirectory([]);
      setShopAccounts([]);
      setFollowedStaffIds(new Set());
      setShopShares([]);
      setShopMembers([]);
      setShopRequests([]);
      setShop(ctx.shop);
      setMember(ctx.member);
      setSelectedCloudStaffId(ctx.member.staffId || '');
      setShopViewMode('all');
      setWorkspaceSwitcherOpen(false);
      setShowWelcome(false);
      setBusinessSwitcherMode(false);
    } else {
      // Switching to a Staff Shop workplace (strictly isolated from any Owner data)
      setIsolatedBizKey(null);
      setOpenDedicatedProfile(false);
      setBusinessProfile(null);
      void saveUserAccountCategory(activeUser, 'staff');
      try {
        localStorage.setItem('meri_hazri_role_category_v1', 'staff');
        localStorage.removeItem('meri_hazri_shopkeeper_active_v1');
        localStorage.setItem('meri_hazri_welcome_auth_v2', '1');
        const rawPrefs = localStorage.getItem('meri_hazri_staff_prefs_v1');
        const parsedPrefs = rawPrefs
          ? (JSON.parse(rawPrefs) as Record<string, unknown>)
          : {};
        localStorage.setItem(
          'meri_hazri_staff_prefs_v1',
          JSON.stringify({ ...parsedPrefs, workplace: ctx.shop.name })
        );
      } catch {
        // ignore
      }
      setRoot((prev) => ({ ...prev, userType: 'staff' }));
      setShopDirectory([]);
      setShopAccounts([]);
      setFollowedStaffIds(new Set());
      setShopShares([]);
      setShopMembers([]);
      setShopRequests([]);
      setActivePersonalAccountId('');
      setShop(ctx.shop);
      setMember(ctx.member);
      setSelectedCloudStaffId(ctx.member.staffId || '');
      setWorkspaceSwitcherOpen(false);
      setShowWelcome(false);
      setBusinessSwitcherMode(false);
    }
  };

  const applyPersonalAccountToLocalRoot = useCallback(
    (item: PersonalStaffAccountDoc, activeUser: User | null) => {
      setActivePersonalAccountId(item.accountId);
      const effectivePost = item.post || item.roleType || 'Staff';
      lastSavedPersonalSigRef.current = JSON.stringify({
        id: item.accountId,
        name: item.name,
        post: effectivePost,
        ph: item.ph || '',
        staffAddress: item.staffAddress || '',
        workplaceType: item.workplaceType || '',
        workplaceLocation: item.workplaceLocation || '',
        days: item.days,
        money: item.money,
        sal: item.sal,
      });
      try {
        localStorage.setItem('meri_hazri_role_category_v1', 'staff');
        localStorage.removeItem('meri_hazri_shopkeeper_active_v1');
        localStorage.setItem('meri_hazri_welcome_auth_v2', '1');
        localStorage.setItem(
          'meri_hazri_active_personal_acct_v1',
          item.accountId
        );
        const rawPrefs = localStorage.getItem('meri_hazri_staff_prefs_v1');
        const parsedPrefs = rawPrefs
          ? (JSON.parse(rawPrefs) as Record<string, unknown>)
          : {};
        localStorage.setItem(
          'meri_hazri_staff_prefs_v1',
          JSON.stringify({
            ...parsedPrefs,
            workplace: item.workplace,
            workplaceType: item.workplaceType || '',
            workplaceLocation: item.workplaceLocation || '',
            staffAddress: item.staffAddress || '',
          })
        );
      } catch {
        // ignore
      }
      setRoot((prev) => {
        const nextSal: Record<string, number> = { ...(item.sal || {}) };
        if (
          (item.monthlySalary || 0) > 0 &&
          Object.keys(nextSal).length === 0
        ) {
          const now = new Date();
          const mKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
          nextSal[mKey] = item.monthlySalary || 0;
        }
        const mappedAcct: Account = {
          id: item.accountId,
          name: item.name || activeUser?.displayName || 'Staff',
          post: effectivePost,
          ph: item.ph || '',
          staffAddress: item.staffAddress || '',
          workplaceType: item.workplaceType || '',
          workplaceLocation: item.workplaceLocation || '',
          em: activeUser?.email || '',
          photo: activeUser?.photoURL || '',
          days: item.days || {},
          money: item.money || [],
          sal: nextSal,
          stories: [],
          roleLabel: 'staff',
        };
        const exists = prev.accts.some((a) => a.id === item.accountId);
        return {
          ...prev,
          userType: 'staff',
          personalAccountId: item.accountId,
          cur: item.accountId,
          accts: exists
            ? prev.accts.map((a) => (a.id === item.accountId ? mappedAcct : a))
            : [mappedAcct, ...prev.accts],
        };
      });
    },
    []
  );

  const flushActivePersonalAccountNow = useCallback(
    async (activeUser: User | null) => {
      if (!activeUser || shop || !activePersonalAccountId) return;
      const localAcct = rootRef.current.accts.find(
        (a) => a.id === activePersonalAccountId
      );
      if (!localAcct) return;
      const sig = JSON.stringify({
        id: activePersonalAccountId,
        name: localAcct.name,
        post: localAcct.post || '',
        ph: localAcct.ph || '',
        staffAddress: localAcct.staffAddress || '',
        workplaceType: localAcct.workplaceType || '',
        workplaceLocation: localAcct.workplaceLocation || '',
        days: localAcct.days,
        money: localAcct.money,
        sal: localAcct.sal,
      });
      if (sig === lastSavedPersonalSigRef.current) return;
      lastSavedPersonalSigRef.current = sig;
      setPersonalStaffAccounts((prev) =>
        prev.map((p) =>
          p.accountId === activePersonalAccountId
            ? {
                ...p,
                name: localAcct.name,
                post: localAcct.post || p.post || '',
                ph: localAcct.ph || '',
                staffAddress: localAcct.staffAddress ?? p.staffAddress ?? '',
                workplaceType: localAcct.workplaceType ?? p.workplaceType ?? '',
                workplaceLocation:
                  localAcct.workplaceLocation ?? p.workplaceLocation ?? '',
                days: localAcct.days,
                money: localAcct.money,
                sal: localAcct.sal,
              }
            : p
        )
      );
      await updatePersonalStaffAccount(activeUser, activePersonalAccountId, {
        name: localAcct.name,
        post: localAcct.post || '',
        ph: localAcct.ph || '',
        staffAddress: localAcct.staffAddress || '',
        workplaceType: localAcct.workplaceType || '',
        workplaceLocation: localAcct.workplaceLocation || '',
        days: localAcct.days,
        money: localAcct.money,
        sal: localAcct.sal,
      }).catch(() => {});
    },
    [shop, activePersonalAccountId]
  );

  const handleSelectPersonalStaffAccount = async (
    item: PersonalStaffAccountDoc
  ) => {
    const activeUser = firebaseUser || auth.currentUser;
    await flushActivePersonalAccountNow(activeUser);
    if (activeUser) {
      await leaveShopWorkspace(activeUser).catch(() => {});
      void saveUserAccountCategory(activeUser, 'staff');
    }
    setIsolatedBizKey(null);
    setOpenDedicatedProfile(false);
    setBusinessProfile(null);
    setShop(null);
    setMember(null);
    setShopDirectory([]);
    setShopAccounts([]);
    setFollowedStaffIds(new Set());
    setShopShares([]);
    setShopMembers([]);
    setShopRequests([]);
    setSelectedCloudStaffId('');

    // Use freshest copy from state if available
    const latest =
      personalStaffAccounts.find((p) => p.accountId === item.accountId) || item;
    applyPersonalAccountToLocalRoot(latest, activeUser);
    setWorkspaceSwitcherOpen(false);
    setShowWelcome(false);
    setBusinessSwitcherMode(false);
  };

  const handleCreatePersonalStaffAccountFromSwitcher = async (
    workplace: string,
    roleType: string
  ) => {
    const activeUser = firebaseUser || auth.currentUser;
    if (!activeUser) return;
    await flushActivePersonalAccountNow(activeUser);
    const created = await createPersonalStaffAccount(activeUser, {
      workplace,
      roleType,
      name: activeUser.displayName || currentAccount.name || 'Staff',
      ph: currentAccount.ph || '',
    });
    setPersonalStaffAccounts((prev) => [created, ...prev]);
    await leaveShopWorkspace(activeUser).catch(() => {});
    void saveUserAccountCategory(activeUser, 'staff');
    setIsolatedBizKey(null);
    setOpenDedicatedProfile(false);
    setBusinessProfile(null);
    setShop(null);
    setMember(null);
    setShopDirectory([]);
    setShopAccounts([]);
    setFollowedStaffIds(new Set());
    setShopShares([]);
    setShopMembers([]);
    setShopRequests([]);
    setSelectedCloudStaffId('');
    applyPersonalAccountToLocalRoot(created, activeUser);
    setWorkspaceSwitcherOpen(false);
    setShowWelcome(false);
    setBusinessSwitcherMode(false);
  };

  const handleSelectPersonalStaffFromSwitcher = async () => {
    const activeUser = firebaseUser || auth.currentUser;
    await flushActivePersonalAccountNow(activeUser);
    if (activeUser) {
      await leaveShopWorkspace(activeUser).catch(() => {});
      void saveUserAccountCategory(activeUser, 'staff');
    }
    setIsolatedBizKey(null);
    setOpenDedicatedProfile(false);
    setBusinessProfile(null);
    setShop(null);
    setMember(null);
    setShopDirectory([]);
    setShopAccounts([]);
    setFollowedStaffIds(new Set());
    setShopShares([]);
    setShopMembers([]);
    setShopRequests([]);
    setSelectedCloudStaffId('');
    if (personalStaffAccounts.length > 0) {
      applyPersonalAccountToLocalRoot(personalStaffAccounts[0], activeUser);
    } else {
      setActivePersonalAccountId('');
      try {
        localStorage.setItem('meri_hazri_role_category_v1', 'staff');
        localStorage.removeItem('meri_hazri_shopkeeper_active_v1');
        localStorage.setItem('meri_hazri_welcome_auth_v2', '1');
      } catch {
        // ignore
      }
      setRoot((prev) => {
        const personalAcct = resolvePersonalAccount(prev);
        return {
          ...prev,
          userType: 'staff',
          personalAccountId: personalAcct?.id || prev.personalAccountId,
          cur: personalAcct ? personalAcct.id : prev.cur,
        };
      });
    }
    setWorkspaceSwitcherOpen(false);
    setShowWelcome(false);
    setBusinessSwitcherMode(false);
  };

  const handleAuthGateResolve = async (
    user: User,
    chosenCategory: UserAccountType,
    phone: string
  ): Promise<'registered' | 'new'> => {
    onboardingInFlightRef.current = true;
    setOnboardingBusy(true);
    try {
      setFirebaseUser(user);
      setAuthLoading(false);
      const {
        activeShopId,
        shopIds,
        userType: existingCloudCategory,
        businessProfile: cloudBiz,
      } = await ensureUserDoc(user);
      const [shopsList, personalList] = await Promise.all([
        loadUserShops(user, shopIds),
        loadPersonalStaffAccounts(user),
      ]);
      setUserShops(shopsList);
      setPersonalStaffAccounts(personalList);

      const cleanPhone = normalizeMobileNumber(phone);
      const ownedShops = shopsList.filter(
        (s) => s.role === 'owner' || s.role === 'manager'
      );
      const staffShops = shopsList.filter((s) => s.role === 'staff');

      if (chosenCategory === 'shopkeeper') {
        if (
          ownedShops.length > 0 ||
          staffShops.length > 0 ||
          personalList.length > 0
        ) {
          // Returning user -> ALWAYS show floating glass Pop-up List of all Accounts/Businesses first!
          const preferredShopId = resolveBestOwnedShopId(
            ownedShops,
            [activeShopId, cloudBiz?.cloudShopId],
            true
          );
          if (preferredShopId) {
            const ctx = await loadActiveShopContext(user, preferredShopId);
            if (ctx && ctx.member.role !== 'staff') {
              const targetBiz = resolveProfileForShop(ctx.shop, cloudBiz);
              saveBusinessProfile(targetBiz);
              setBusinessProfile(targetBiz);
              setActivePersonalAccountId('');
              setShop(ctx.shop);
              setMember(ctx.member);
              setSelectedCloudStaffId(ctx.member.staffId || '');
              setShopViewMode('all');
              setRoot((prev) => ({
                ...prev,
                userType: 'shopkeeper',
                businessProfile: targetBiz,
              }));
            }
          }
          try {
            localStorage.setItem('meri_hazri_welcome_auth_v2', '1');
            localStorage.setItem('meri_hazri_role_category_v1', 'shopkeeper');
            localStorage.setItem('meri_hazri_shopkeeper_active_v1', '1');
          } catch {
            // ignore
          }
          setShowWelcome(false);
          setBusinessSwitcherMode(false);
          setWorkspaceSwitcherTab('owner');
          setWorkspaceSwitcherOpen(true);
          return 'registered';
        }
        // Not registered yet -> keep Business Type Picker open!
        return 'new';
      }

      // Staff / Member Login path: ALWAYS show the floating list of ALL accounts (Private + Synced + Businesses tab) first!
      if (
        staffShops.length > 0 ||
        personalList.length > 0 ||
        ownedShops.length > 0 ||
        existingCloudCategory === 'staff'
      ) {
        setIsolatedBizKey(null);
        setOpenDedicatedProfile(false);
        setBusinessProfile(null);
        if (cleanPhone) {
          void saveUserAccountCategory(user, 'staff', cleanPhone);
        }
        const preferredStaffEntry =
          (activeShopId
            ? staffShops.find((s) => s.shop.shopId === activeShopId)
            : undefined) || staffShops[0];
        if (preferredStaffEntry) {
          const ctx = await loadActiveShopContext(
            user,
            preferredStaffEntry.shop.shopId
          );
          if (ctx && ctx.member.role === 'staff') {
            setActivePersonalAccountId('');
            setShop(ctx.shop);
            setMember(ctx.member);
            setSelectedCloudStaffId(ctx.member.staffId || '');
          }
        } else if (personalList.length > 0) {
          setShop(null);
          setMember(null);
          applyPersonalAccountToLocalRoot(personalList[0], user);
        } else {
          setShop(null);
          setMember(null);
        }
        try {
          localStorage.setItem('meri_hazri_welcome_auth_v2', '1');
          localStorage.setItem('meri_hazri_role_category_v1', 'staff');
          localStorage.removeItem('meri_hazri_shopkeeper_active_v1');
        } catch {
          // ignore
        }
        setRoot((prev) => ({ ...prev, userType: 'staff' }));
        setShowWelcome(false);
        setBusinessSwitcherMode(false);
        setWorkspaceSwitcherTab('staff');
        setWorkspaceSwitcherOpen(true);
        return 'registered';
      }

      // Brand-new Staff with zero accounts -> keep Staff Role picker open so they can register!
      return 'new';
    } finally {
      onboardingInFlightRef.current = false;
      setOnboardingBusy(false);
    }
  };

  const selectedDaySelfRequest = useMemo(() => {
    if (!selectedDateKey || !isCloudActive) return undefined;
    return shopRequests.find(
      (r) =>
        r.staffId === currentAccount.id &&
        r.fromDate <= selectedDateKey &&
        r.toDate >= selectedDateKey
    );
  }, [selectedDateKey, isCloudActive, shopRequests, currentAccount.id]);

  const storyViewerAccounts = useMemo<Account[]>(() => {
    if (isCloudActive && shopDirectory.length > 0) {
      return shopDirectory.map((d) => ({
        id: d.staffId,
        name: d.name,
        photo: d.photo,
        emo: d.emo,
        days: {},
        money: [],
        sal: {},
        stories: d.stories || [],
      }));
    }
    return root.accts;
  }, [isCloudActive, shopDirectory, root.accts]);

  const defaultCloudShareText = useMemo(
    () =>
      buildLedgerStatementText(
        currentAccount,
        year,
        monthIndex,
        effectiveUpToDate,
        todayKey,
        'month'
      ),
    [currentAccount, year, monthIndex, effectiveUpToDate, todayKey]
  );

  const inAppShareRecipients = useMemo<InAppShareRecipient[]>(() => {
    if (!isCloudActive || !firebaseUser) return [];
    const emailByStaffId = new Map<string, string>();
    shopAccounts.forEach((a) => {
      const email = (a.linkedEmail || a.em || '').trim().toLowerCase();
      if (email) emailByStaffId.set(a.id, email);
    });
    return shopDirectory
      .filter((d) => {
        const isSelf =
          (d.linkedUid && d.linkedUid === firebaseUser.uid) ||
          d.staffId === member?.staffId;
        if (isSelf) return false;
        const email = emailByStaffId.get(d.staffId) || '';
        return Boolean(d.linkedUid || email);
      })
      .map((d) => ({
        staffId: d.staffId,
        name: d.name,
        roleLabel: d.roleLabel,
        uid: d.linkedUid || '',
        email: emailByStaffId.get(d.staffId) || '',
      }));
  }, [isCloudActive, firebaseUser, shopDirectory, shopAccounts, member?.staffId]);

  const receivedSharesCount = useMemo(() => {
    if (!firebaseUser) return 0;
    const myEmail = (firebaseUser.email || '').trim().toLowerCase();
    return shopShares.filter(
      (s) =>
        s.recipientUid === firebaseUser.uid ||
        (Boolean(myEmail) && (s.recipientEmail || '').toLowerCase() === myEmail)
    ).length;
  }, [shopShares, firebaseUser]);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500 dark:bg-slate-950 dark:text-slate-400">
        <div className="flex items-center gap-2 text-sm font-medium">
          <CalendarDays className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <span>Loading Attendance…</span>
        </div>
      </div>
    );
  }

  const handleCompleteWelcome = ({
    userType,
    roleSubType,
    name,
    salary,
    workplace,
    phone,
    defaultSalaryRule: selectedRule,
    businessProfile: incomingBusinessProfile,
  }: {
    userType: UserAccountType;
    roleSubType?: string;
    name: string;
    salary: number;
    workplace: string;
    phone: string;
    defaultSalaryRule: SalaryRule;
    businessProfile?: BusinessSetupProfile;
  }) => {
    const savedRule = sanitizeSalaryRule(
      selectedRule || DEFAULT_26_SALARY_RULE,
      DEFAULT_26_SALARY_RULE
    );
    if (userType === 'staff') {
      const persistedPersonalRule = saveDefaultSalaryRule(savedRule);
      setDefaultSalaryRule(persistedPersonalRule);
    }
    if (incomingBusinessProfile) {
      saveBusinessProfile(incomingBusinessProfile);
      setBusinessProfile(incomingBusinessProfile);
    }
    const trimmedName = name.trim();
    const cleanPhone = normalizeMobileNumber(phone);
    const bType = incomingBusinessProfile?.businessTypeId;
    const isDedicatedWorkspace =
      userType === 'shopkeeper' &&
      (bType === 'landlord' ||
        bType === 'coaching' ||
        bType === 'service' ||
        bType === 'contractor' ||
        bType === 'transport');

    if (isDedicatedWorkspace && incomingBusinessProfile) {
      const leakedShopNames = [
        firebaseUser?.displayName || '',
        currentAccount.name || '',
      ].filter(Boolean);
      if (bType === 'landlord') {
        syncLandlordWorkspaceFromWizard(incomingBusinessProfile, leakedShopNames);
      } else if (bType === 'coaching') {
        syncCoachingWorkspaceFromWizard(incomingBusinessProfile, leakedShopNames);
      } else if (bType === 'service') {
        syncHospitalityWorkspaceFromWizard(incomingBusinessProfile, leakedShopNames);
      } else if (bType === 'contractor') {
        syncContractorWorkspaceFromWizard(incomingBusinessProfile, leakedShopNames);
      } else if (bType === 'transport') {
        syncTransportWorkspaceFromWizard(
          incomingBusinessProfile,
          leakedShopNames,
          getBusinessCloudShopId(bType) ||
            firebaseUser?.uid ||
            incomingBusinessProfile.cloudShopId ||
            'local'
        );
      }

      // Detach previous business cloud state, then re-attach this business's own saved cloud shop if it exists
      setIsolatedBizKey(null);
      setShop(null);
      setMember(null);
      setShopDirectory([]);
      setShopAccounts([]);
      setRoot((prev) => ({
        ...prev,
        userType: 'shopkeeper',
        businessProfile: incomingBusinessProfile,
      }));
      if (firebaseUser) {
        const savedTargetShopId = getBusinessCloudShopId(bType);
        if (savedTargetShopId) {
          void loadActiveShopContext(firebaseUser, savedTargetShopId).then(
            (ctx) => {
              if (ctx) {
                setShop(ctx.shop);
                setMember(ctx.member);
                setSelectedCloudStaffId(ctx.member.staffId || '');
              }
            }
          );
        }
      }
      try {
        localStorage.setItem('meri_hazri_welcome_auth_v2', '1');
        localStorage.setItem('meri_hazri_role_category_v1', 'shopkeeper');
        localStorage.setItem('meri_hazri_shopkeeper_active_v1', '1');
        if (roleSubType) {
          localStorage.setItem('meri_hazri_role_subtype_v1', roleSubType);
        }
      } catch {
        // ignore
      }
      setOpenDedicatedProfile(true);
      setBusinessSwitcherMode(false);
      setShowWelcome(false);
      return;
    }

    if (
      userType === 'shopkeeper' &&
      incomingBusinessProfile &&
      shouldIsolateFromLegacyCloudShop(incomingBusinessProfile)
    ) {
      activateIsolatedPayrollWorkspace(incomingBusinessProfile, savedRule);
      if (firebaseUser) {
        const savedTargetShopId = getBusinessCloudShopId(
          incomingBusinessProfile.businessTypeId
        );
        if (savedTargetShopId) {
          void loadActiveShopContext(firebaseUser, savedTargetShopId).then(
            (ctx) => {
              if (ctx) {
                setShop(ctx.shop);
                setMember(ctx.member);
                setSelectedCloudStaffId(ctx.member.staffId || '');
                setShopViewMode('all');
              }
            }
          );
        }
      }
      try {
        localStorage.setItem('meri_hazri_welcome_auth_v2', '1');
        localStorage.setItem('meri_hazri_role_category_v1', 'shopkeeper');
        localStorage.setItem('meri_hazri_shopkeeper_active_v1', '1');
        if (roleSubType) {
          localStorage.setItem('meri_hazri_role_subtype_v1', roleSubType);
        }
      } catch {
        // ignore
      }
      setOpenDedicatedProfile(false);
      setBusinessSwitcherMode(false);
      setShowWelcome(false);
      setShopViewMode('all');
      setTargetTabRequest({
        tab: 'profile',
        seq: Date.now(),
      });
      return;
    }

    if (trimmedName && !businessSwitcherMode) {
      const mKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
      setRoot((prev) => {
        const firstId = prev.accts[0]?.id || 'a1';
        const isShopkeeper = userType === 'shopkeeper';
        const initialShopId = prev.activeShopId || 'shop_1';
        const nextShops: LocalShop[] | undefined = isShopkeeper
          ? prev.shops && prev.shops.length > 0
            ? prev.shops.map((s) =>
                s.id === initialShopId
                  ? { ...s, defaultSalaryRule: savedRule }
                  : s
              )
            : [
                {
                  id: initialShopId,
                  name: workplace.trim() || 'My Shop',
                  ownerPhone: cleanPhone,
                  ownerAccountId: firstId,
                  defaultSalaryRule: savedRule,
                },
              ]
          : undefined;
        return {
          ...prev,
          userType,
          defaultSalaryRule: savedRule,
          businessProfile: incomingBusinessProfile ?? prev.businessProfile,
          activeShopId: isShopkeeper ? initialShopId : undefined,
          shops: nextShops,
          accts: prev.accts.map((a, idx) =>
            idx === 0 || a.id === prev.cur
              ? {
                  ...a,
                  name: trimmedName,
                  ph: cleanPhone || a.ph || '',
                  roleLabel: isShopkeeper ? 'owner' : 'staff',
                  shopId: isShopkeeper ? initialShopId : undefined,
                  sal: applySalaryRuleToSalMap(
                    !isShopkeeper && salary > 0
                      ? { ...a.sal, [mKey]: salary }
                      : a.sal,
                    savedRule
                  ),
                }
              : a
          ),
        };
      });
    } else if (businessSwitcherMode) {
      setRoot((prev) => ({
        ...prev,
        userType,
        defaultSalaryRule: savedRule,
        businessProfile: incomingBusinessProfile ?? prev.businessProfile,
      }));
    }
    if (workplace.trim() && !businessSwitcherMode) {
      try {
        const raw = localStorage.getItem('meri_hazri_staff_prefs_v1');
        const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        localStorage.setItem(
          'meri_hazri_staff_prefs_v1',
          JSON.stringify({ ...parsed, workplace: workplace.trim() })
        );
      } catch {
        // ignore
      }
    }
    try {
      localStorage.setItem('meri_hazri_welcome_auth_v2', '1');
      localStorage.setItem('meri_hazri_role_category_v1', userType);
      if (roleSubType) {
        localStorage.setItem('meri_hazri_role_subtype_v1', roleSubType);
      }
      if (userType === 'shopkeeper') {
        localStorage.setItem('meri_hazri_shopkeeper_active_v1', '1');
      } else {
        localStorage.removeItem('meri_hazri_shopkeeper_active_v1');
      }
    } catch {
      // ignore
    }
    setBusinessSwitcherMode(false);
    setShowWelcome(false);
    if (userType === 'shopkeeper' && incomingBusinessProfile) {
      setShopViewMode('all');
      setTargetTabRequest({
        tab: 'profile',
        seq: Date.now(),
      });
    }
  };

  const handleGoogleOnboardingComplete = async ({
    user,
    category,
    roleSubType,
    defaultPlaceSuffix,
    businessName,
    phone,
    joinCode,
    businessProfile: incomingBusinessProfile,
    staffProfile,
    defaultSalaryRule: incomingDefaultSalaryRule,
    createNewBusiness = false,
  }: OnboardingGooglePayload) => {
    const chosenShopSalaryRule = sanitizeSalaryRule(
      incomingDefaultSalaryRule || DEFAULT_26_SALARY_RULE,
      DEFAULT_26_SALARY_RULE
    );
    onboardingInFlightRef.current = true;
    setOnboardingBusy(true);
    try {
      setFirebaseUser(user);
      setAuthLoading(false);
      const {
        activeShopId,
        shopIds,
        userType: existingCloudCategory,
        businessProfile: cloudBiz,
      } = await ensureUserDoc(user);
      const shopsList = await loadUserShops(user, shopIds);

      const ownedShops = shopsList.filter(
        (s) => s.role === 'owner' || s.role === 'manager'
      );
      const activeOwnerEntry = activeShopId
        ? ownedShops.find((s) => s.shop.shopId === activeShopId)
        : undefined;
      const existingOwnerEntry = activeOwnerEntry || ownedShops[0];
      const existingStaffEntry = shopsList.find((s) => s.role === 'staff');

      const isKnownStaffAccount =
        category === 'staff' ||
        (!existingOwnerEntry &&
          !cloudBiz &&
          (Boolean(existingStaffEntry) || existingCloudCategory === 'staff'));

      const localBiz = isKnownStaffAccount ? null : loadBusinessProfile();
      const mergedExistingBiz = isKnownStaffAccount
        ? undefined
        : pickNewerBusinessProfile(cloudBiz, localBiz);
      const effectiveBiz =
        category === 'staff'
          ? undefined
          : incomingBusinessProfile || mergedExistingBiz || undefined;

      // Brand-new Google account clicking direct Sign In with zero prior cloud or local setup -> let them pick business type once
      if (
        category === 'auto' &&
        !existingCloudCategory &&
        !cloudBiz &&
        !localBiz &&
        shopsList.length === 0
      ) {
        setUserShops([]);
        setBusinessSwitcherMode(true);
        setShowWelcome(true);
        return;
      }

      // Deterministic role resolution:
      // 1. Explicit Owner / Staff choice always wins
      // 2. Direct Login: owned shop or cloud businessProfile -> Owner; staff membership or staff cloud category -> Staff (never hijacked by another user's localStorage!)
      const resolvedCategory: UserAccountType =
        category === 'shopkeeper' || category === 'staff'
          ? category
          : existingOwnerEntry || cloudBiz
            ? 'shopkeeper'
            : existingStaffEntry || existingCloudCategory === 'staff'
              ? 'staff'
              : localBiz
                ? 'shopkeeper'
                : existingCloudCategory || 'staff';

      if (resolvedCategory === 'shopkeeper' && effectiveBiz) {
        saveBusinessProfile(effectiveBiz);
        setBusinessProfile(effectiveBiz);
      } else if (resolvedCategory === 'staff') {
        setIsolatedBizKey(null);
        setOpenDedicatedProfile(false);
        setBusinessProfile(null);
      }

      const cleanPhone = normalizeMobileNumber(phone);
      await saveUserAccountCategory(user, resolvedCategory, cleanPhone);
      if (
        resolvedCategory === 'shopkeeper' &&
        effectiveBiz &&
        (incomingBusinessProfile || !cloudBiz)
      ) {
        void saveUserBusinessProfile(user, effectiveBiz);
      }

      try {
        localStorage.setItem('meri_hazri_role_category_v1', resolvedCategory);
        localStorage.setItem('meri_hazri_welcome_auth_v2', '1');
        if (roleSubType) {
          localStorage.setItem('meri_hazri_role_subtype_v1', roleSubType);
        }
        if (resolvedCategory === 'shopkeeper') {
          localStorage.setItem('meri_hazri_shopkeeper_active_v1', '1');
        } else {
          localStorage.removeItem('meri_hazri_shopkeeper_active_v1');
        }
      } catch {
        // ignore
      }

      if (resolvedCategory === 'shopkeeper') {
        setShopViewMode('all');
      }

      const placeSuffix = defaultPlaceSuffix || 'Shop';
      const bType = effectiveBiz?.businessTypeId;
      const isDedicatedWorkspace =
        resolvedCategory === 'shopkeeper' &&
        (bType === 'landlord' ||
          bType === 'coaching' ||
          bType === 'service' ||
          bType === 'contractor' ||
          bType === 'transport');

      // BRAND-NEW BUSINESS CREATION (from Pic 2 for a new Owner OR "+ नया Business जोड़ें" for an existing Owner)
      // Always creates a dedicated, 100% isolated online Shop/Business in Firestore with its OWN Shop Code & businessProfile!
      if (resolvedCategory === 'shopkeeper' && createNewBusiness && effectiveBiz) {
        const newBizName =
          businessName.trim() ||
          effectiveBiz.businessDisplayName?.trim() ||
          effectiveBiz.businessSubType?.trim() ||
          (user.displayName
            ? `${user.displayName.split(' ')[0]}'s ${placeSuffix}`
            : `My ${placeSuffix}`);

        const ownerSeed: Account = {
          id: 'a1',
          name: user.displayName || 'Owner',
          ph: cleanPhone,
          em: user.email || '',
          photo: user.photoURL || '',
          emo: '',
          days: {},
          money: [],
          sal: {},
          stories: [],
          roleLabel: 'owner',
        };

        const res = await createShopWorkspace(
          user,
          newBizName,
          [ownerSeed],
          cleanPhone,
          {
            allowEmptyPhone: true,
            businessProfile: effectiveBiz,
            defaultSalaryRule: chosenShopSalaryRule,
          }
        );

        const finalBiz: BusinessSetupProfile = {
          ...effectiveBiz,
          businessDisplayName: res.shop.name,
          cloudShopId: res.shop.shopId,
          updatedAt: Date.now(),
        };

        setBusinessCloudShopId(finalBiz.businessTypeId, res.shop.shopId);
        saveBusinessProfile(finalBiz);
        setBusinessProfile(finalBiz);
        void saveUserBusinessProfile(user, finalBiz);

        if (isDedicatedWorkspace) {
          const leakedShopNames = [
            user.displayName || '',
            currentAccount.name || '',
          ].filter(Boolean);
          if (bType === 'landlord') {
            syncLandlordWorkspaceFromWizard(finalBiz, leakedShopNames);
          } else if (bType === 'coaching') {
            syncCoachingWorkspaceFromWizard(finalBiz, leakedShopNames);
          } else if (bType === 'service') {
            syncHospitalityWorkspaceFromWizard(finalBiz, leakedShopNames);
          } else if (bType === 'contractor') {
            syncContractorWorkspaceFromWizard(finalBiz, leakedShopNames);
          } else if (bType === 'transport') {
            syncTransportWorkspaceFromWizard(
              finalBiz,
              leakedShopNames,
              res.shop.shopId || user.uid
            );
          }
          setIsolatedBizKey(null);
          setRoot((prev) => ({
            ...prev,
            userType: 'shopkeeper',
            businessProfile: finalBiz,
          }));
          setOpenDedicatedProfile(true);
        } else {
          activateIsolatedPayrollWorkspace(finalBiz, chosenShopSalaryRule);
          setOpenDedicatedProfile(false);
        }

        setShopDirectory([]);
        setShopAccounts([]);
        setFollowedStaffIds(new Set());
        setShopShares([]);
        setShopMembers([]);
        setShopRequests([]);
        setShop(res.shop);
        setMember(res.member);
        setSelectedCloudStaffId(res.member.staffId || '');
        const updatedDoc = await ensureUserDoc(user);
        const refreshedShops = await loadUserShops(user, updatedDoc.shopIds);
        setUserShops(refreshedShops);
        setShopViewMode('all');
        setWorkspaceSwitcherOpen(false);
        setBusinessSwitcherMode(false);
        setShowWelcome(false);
        if (!isDedicatedWorkspace) {
          setTargetTabRequest({
            tab: 'profile',
            seq: Date.now(),
          });
        }
        return;
      }

      if (isDedicatedWorkspace && effectiveBiz) {
        if (incomingBusinessProfile) {
          const leakedShopNames = [
            user.displayName || '',
            currentAccount.name || '',
          ].filter(Boolean);
          if (bType === 'landlord') {
            syncLandlordWorkspaceFromWizard(effectiveBiz, leakedShopNames);
          } else if (bType === 'coaching') {
            syncCoachingWorkspaceFromWizard(effectiveBiz, leakedShopNames);
          } else if (bType === 'service') {
            syncHospitalityWorkspaceFromWizard(effectiveBiz, leakedShopNames);
          } else if (bType === 'contractor') {
            syncContractorWorkspaceFromWizard(effectiveBiz, leakedShopNames);
          } else if (bType === 'transport') {
            syncTransportWorkspaceFromWizard(
              effectiveBiz,
              leakedShopNames,
              getBusinessCloudShopId(bType) || user.uid
            );
          }
        }
        // Strictly detach prior cloud shop, then restore THIS business's own saved cloud shop if it was put online before
        setIsolatedBizKey(null);
        setShop(null);
        setMember(null);
        setShopDirectory([]);
        setShopAccounts([]);
        setRoot((prev) => ({
          ...prev,
          userType: 'shopkeeper',
          businessProfile: effectiveBiz,
        }));
        setUserShops(shopsList);
        const mappedDedicatedShopId =
          category === 'auto'
            ? resolveBestOwnedShopId(
                ownedShops,
                [
                  getBusinessCloudShopId(bType),
                  activeShopId,
                  effectiveBiz.cloudShopId,
                ],
                true
              )
            : resolveBestOwnedShopId(
                ownedShops,
                [getBusinessCloudShopId(bType), effectiveBiz.cloudShopId],
                false
              );
        if (mappedDedicatedShopId) {
          const mappedCtx = await loadActiveShopContext(
            user,
            mappedDedicatedShopId
          );
          if (mappedCtx && mappedCtx.member.role !== 'staff') {
            setBusinessCloudShopId(bType, mappedCtx.shop.shopId);
            const nextDisplayName =
              mappedCtx.shop.name && mappedCtx.shop.name !== 'My Shop'
                ? mappedCtx.shop.name
                : effectiveBiz.businessDisplayName;
            if (
              effectiveBiz.cloudShopId !== mappedCtx.shop.shopId ||
              (nextDisplayName &&
                effectiveBiz.businessDisplayName !== nextDisplayName)
            ) {
              const updatedBiz: BusinessSetupProfile = {
                ...effectiveBiz,
                cloudShopId: mappedCtx.shop.shopId,
                businessDisplayName: nextDisplayName,
                updatedAt: Date.now(),
              };
              saveBusinessProfile(updatedBiz);
              setBusinessProfile(updatedBiz);
              void saveUserBusinessProfile(user, updatedBiz);
            }
            setShop(mappedCtx.shop);
            setMember(mappedCtx.member);
            setSelectedCloudStaffId(mappedCtx.member.staffId || '');
          }
        }
        setShopViewMode('all');
        setOpenDedicatedProfile(Boolean(incomingBusinessProfile));
        setBusinessSwitcherMode(false);
        setShowWelcome(false);
        return;
      }

      if (
        resolvedCategory === 'shopkeeper' &&
        effectiveBiz &&
        shouldIsolateFromLegacyCloudShop(effectiveBiz)
      ) {
        // Open clean, isolated workspace for Office, Company, Factory, or specific Shop sub-type
        activateIsolatedPayrollWorkspace(effectiveBiz, defaultSalaryRule);
        setUserShops(shopsList);
        const mappedIsolatedShopId =
          category === 'auto'
            ? resolveBestOwnedShopId(
                ownedShops,
                [
                  getBusinessCloudShopId(effectiveBiz.businessTypeId),
                  activeShopId,
                  effectiveBiz.cloudShopId,
                ],
                true
              )
            : resolveBestOwnedShopId(
                ownedShops,
                [
                  getBusinessCloudShopId(effectiveBiz.businessTypeId),
                  effectiveBiz.cloudShopId,
                ],
                false
              );
        if (mappedIsolatedShopId) {
          const mappedCtx = await loadActiveShopContext(
            user,
            mappedIsolatedShopId
          );
          if (mappedCtx && mappedCtx.member.role !== 'staff') {
            setBusinessCloudShopId(
              effectiveBiz.businessTypeId,
              mappedCtx.shop.shopId
            );
            const nextDisplayName =
              mappedCtx.shop.name && mappedCtx.shop.name !== 'My Shop'
                ? mappedCtx.shop.name
                : effectiveBiz.businessDisplayName;
            if (
              effectiveBiz.cloudShopId !== mappedCtx.shop.shopId ||
              (nextDisplayName &&
                effectiveBiz.businessDisplayName !== nextDisplayName)
            ) {
              const updatedBiz: BusinessSetupProfile = {
                ...effectiveBiz,
                cloudShopId: mappedCtx.shop.shopId,
                businessDisplayName: nextDisplayName,
                updatedAt: Date.now(),
              };
              saveBusinessProfile(updatedBiz);
              setBusinessProfile(updatedBiz);
              void saveUserBusinessProfile(user, updatedBiz);
            }
            setShop(mappedCtx.shop);
            setMember(mappedCtx.member);
            setSelectedCloudStaffId(mappedCtx.member.staffId || '');
          }
        }
        setOpenDedicatedProfile(false);
        setBusinessSwitcherMode(false);
        setShowWelcome(false);
        setShopViewMode('all');
        if (incomingBusinessProfile) {
          setTargetTabRequest({
            tab: 'profile',
            seq: Date.now(),
          });
        }
        return;
      }

      if (resolvedCategory === 'shopkeeper') {
        // Sync local fallback profile cleanly
        setRoot((prev) => {
          const personalAcct = resolvePersonalAccount(prev);
          const ownerId = personalAcct?.id || prev.accts[0]?.id || 'a1';
          const fallbackShopName =
            businessName ||
            (user.displayName
              ? `${user.displayName.split(' ')[0]}'s ${placeSuffix}`
              : `My ${placeSuffix}`);
          return {
            ...prev,
            userType: 'shopkeeper',
            personalAccountId: ownerId,
            accts: prev.accts.map((a) =>
              a.id === ownerId
                ? {
                    ...a,
                    name: user.displayName || a.name,
                    ph: cleanPhone || a.ph || '',
                    em: user.email || a.em || '',
                    photo: a.photo || user.photoURL || '',
                    roleLabel: 'owner',
                  }
                : a
            ),
            shops:
              prev.shops && prev.shops.length > 0
                ? prev.shops
                : [
                    {
                      id: 'shop_1',
                      name: fallbackShopName,
                      ownerPhone: cleanPhone,
                      ownerAccountId: ownerId,
                    },
                  ],
          };
        });

        // Auto-activate authorized Cloud Shopkeeper Workspace + Daily Data Lock immediately
        if (existingOwnerEntry) {
          if (activeShopId !== existingOwnerEntry.shop.shopId) {
            await switchActiveShop(user, existingOwnerEntry.shop.shopId);
          }
          const ctx = await loadActiveShopContext(
            user,
            existingOwnerEntry.shop.shopId
          );
          if (ctx) {
            setBusinessCloudShopId(
              effectiveBiz?.businessTypeId || 'shopkeeper',
              ctx.shop.shopId
            );
            setShop(ctx.shop);
            setMember(ctx.member);
            setSelectedCloudStaffId(ctx.member.staffId || '');
            setUserShops(shopsList);
            setShopViewMode('all');
          }
        } else {
          const ownerSeed: Account = {
            id: 'a1',
            name: user.displayName || 'Shop Owner',
            ph: cleanPhone,
            em: user.email || '',
            photo: user.photoURL || '',
            emo: '',
            days: {},
            money: [],
            sal: {},
            stories: [],
            roleLabel: 'owner',
          };
          const autoShopName =
            businessName ||
            (user.displayName
              ? `${user.displayName.split(' ')[0]}'s ${placeSuffix}`
              : `My ${placeSuffix}`);
          const res = await createShopWorkspace(
            user,
            autoShopName,
            [ownerSeed],
            cleanPhone,
            {
              allowEmptyPhone: true,
              defaultSalaryRule: chosenShopSalaryRule,
            }
          );
          setShop(res.shop);
          setMember(res.member);
          setSelectedCloudStaffId(res.member.staffId || '');
          const updatedDoc = await ensureUserDoc(user);
          const refreshedShops = await loadUserShops(user, updatedDoc.shopIds);
          setUserShops(refreshedShops);
          setShopViewMode('all');
        }
      } else {
        // Staff / Member Category: strictly isolated from any local Owner workspace + Auto Employer Sync
        setIsolatedBizKey(null);
        setOpenDedicatedProfile(false);
        setBusinessProfile(null);

        setRoot((prev) => {
          const personalAcct = resolvePersonalAccount(prev);
          const targetId = personalAcct?.id || prev.accts[0]?.id || 'a1';
          return {
            ...prev,
            userType: 'staff',
            personalAccountId: targetId,
            cur: targetId,
            accts: prev.accts.map((a) =>
              a.id === targetId
                ? {
                    ...a,
                    name: user.displayName || a.name,
                    ph: cleanPhone || a.ph || '',
                    em: user.email || a.em || '',
                    photo: a.photo || user.photoURL || '',
                  }
                : a
            ),
          };
        });

        if (joinCode && isValidMobileNumber(cleanPhone)) {
          const res = await joinShopByCode(
            user,
            joinCode,
            cleanPhone,
            user.displayName || ''
          );
          try {
            const rawPrefs = localStorage.getItem('meri_hazri_staff_prefs_v1');
            const parsedPrefs = rawPrefs
              ? (JSON.parse(rawPrefs) as Record<string, unknown>)
              : {};
            localStorage.setItem(
              'meri_hazri_staff_prefs_v1',
              JSON.stringify({ ...parsedPrefs, workplace: res.shop.name })
            );
          } catch {
            // ignore
          }
          setActivePersonalAccountId('');
          setShop(res.shop);
          setMember(res.member);
          setSelectedCloudStaffId(res.member.staffId || '');
          const updatedDoc = await ensureUserDoc(user);
          const [refreshedShops, refreshedPersonal] = await Promise.all([
            loadUserShops(user, updatedDoc.shopIds),
            loadPersonalStaffAccounts(user),
          ]);
          setUserShops(refreshedShops);
          setPersonalStaffAccounts(refreshedPersonal);
        } else if (createNewBusiness || category === 'staff') {
          // Registering a new private (no-code) Staff Account with full Business-class Profile details
          // (Name, Mobile Number, Address, Post, Shop/Office Name, Type, Location & Salary)
          // NOT synced with any Owner's Shop until the Staff enters that Shop's Code inside the app!
          await flushActivePersonalAccountNow(user);
          const existingPersonal = await loadPersonalStaffAccounts(user);
          const cleanPlaceName =
            staffProfile?.workplaceName?.trim() ||
            businessName.trim() ||
            (roleSubType ? `My ${roleSubType}` : 'My Personal Work');
          const cleanMonthlySal = Math.max(
            0,
            Math.round(Number(staffProfile?.monthlySalary) || 0)
          );
          const initialSalMap: Record<string, number> = {};
          if (cleanMonthlySal > 0) {
            const mKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
            initialSalMap[mKey] = cleanMonthlySal;
          }
          const created = await createPersonalStaffAccount(user, {
            workplace: cleanPlaceName,
            workplaceType: staffProfile?.workplaceType || '',
            workplaceLocation: staffProfile?.workplaceLocation || '',
            roleType: roleSubType || 'Shop Staff',
            post: staffProfile?.post || roleSubType || 'Shop Staff',
            name: staffProfile?.name?.trim() || user.displayName || 'Staff',
            ph: staffProfile?.phone || cleanPhone,
            staffAddress: staffProfile?.staffAddress || '',
            monthlySalary: cleanMonthlySal,
            sal: initialSalMap,
          });
          setShop(null);
          setMember(null);
          setUserShops(shopsList);
          setPersonalStaffAccounts([created, ...existingPersonal]);
          applyPersonalAccountToLocalRoot(created, user);
          setTargetTabRequest({
            tab: 'profile',
            seq: Date.now(),
          });
        } else if (existingStaffEntry) {
          if (activeShopId !== existingStaffEntry.shop.shopId) {
            await switchActiveShop(user, existingStaffEntry.shop.shopId);
          }
          const ctx = await loadActiveShopContext(
            user,
            existingStaffEntry.shop.shopId
          );
          if (ctx) {
            setActivePersonalAccountId('');
            setShop(ctx.shop);
            setMember(ctx.member);
            setSelectedCloudStaffId(ctx.member.staffId || '');
            setUserShops(shopsList);
            const refreshedPersonal = await loadPersonalStaffAccounts(user);
            setPersonalStaffAccounts(refreshedPersonal);
          }
        } else {
          const existingPersonal = await loadPersonalStaffAccounts(user);
          if (existingPersonal.length > 0) {
            setShop(null);
            setMember(null);
            setUserShops(shopsList);
            setPersonalStaffAccounts(existingPersonal);
            applyPersonalAccountToLocalRoot(existingPersonal[0], user);
          } else {
            const cleanPlaceName =
              businessName.trim() ||
              (roleSubType ? `My ${roleSubType}` : 'My Personal Work');
            const created = await createPersonalStaffAccount(user, {
              workplace: cleanPlaceName,
              roleType: roleSubType || 'Shop Staff',
              name: user.displayName || 'Staff',
              ph: cleanPhone,
            });
            setShop(null);
            setMember(null);
            setUserShops(shopsList);
            setPersonalStaffAccounts([created]);
            applyPersonalAccountToLocalRoot(created, user);
          }
        }
      }

      setBusinessSwitcherMode(false);
      setShowWelcome(false);
      if (resolvedCategory === 'shopkeeper' && incomingBusinessProfile) {
        setShopViewMode('all');
        setMobileTab('hisab');
        setTargetTabRequest({
          tab: 'salary',
          seq: Date.now(),
        });
      }
    } finally {
      onboardingInFlightRef.current = false;
      setOnboardingBusy(false);
    }
  };

  const handleSignOut = async () => {
    // Flush active shop & latest business profile (name + cloudShopId) to Firestore BEFORE signing out
    // so logging right back in ALWAYS restores the exact same shop, shop name, and all staff!
    try {
      const activeUser = auth.currentUser;
      if (activeUser && shop && member && member.role !== 'staff') {
        const bizTypeId = businessProfile?.businessTypeId || 'shopkeeper';
        setBusinessCloudShopId(bizTypeId, shop.shopId);
        const tasks: Array<Promise<unknown>> = [
          switchActiveShop(activeUser, shop.shopId),
        ];
        if (businessProfile) {
          const flushedBiz: BusinessSetupProfile = {
            ...businessProfile,
            cloudShopId: shop.shopId,
            businessDisplayName:
              shop.name && shop.name !== 'My Shop'
                ? shop.name
                : businessProfile.businessDisplayName,
            updatedAt: Date.now(),
          };
          saveBusinessProfile(flushedBiz);
          tasks.push(saveUserBusinessProfile(activeUser, flushedBiz));
        }
        await Promise.allSettled(tasks);
      }
    } catch {
      // non-fatal flush
    }
    try {
      clearAllTenantLocalData();
      localStorage.removeItem(ACTIVE_TENANT_UID_KEY);
    } catch {
      // ignore
    }
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } catch {
      // ignore transient sign-out error
    }
    onboardingInFlightRef.current = false;
    lastLockedCloudKeyRef.current = '';
    activeShopIdRef.current = '';
    lastAuthUidRef.current = null;
    setOnboardingBusy(false);
    setFirebaseUser(null);
    setRoot(getFallbackRoot());
    setBusinessProfile(null);
    setIsolatedBizKey(null);
    setPersonalStaffAccounts([]);
    setActivePersonalAccountId('');
    setShop(null);
    setMember(null);
    setUserShops([]);
    setShopDirectory([]);
    setShopAccounts([]);
    setShopMembers([]);
    setShopShares([]);
    setShopRequests([]);
    setSelectedCloudStaffId('');
    setShopViewMode('all');
    setShopTeamOpen(false);
    setWorkspaceSwitcherOpen(false);
    setBusinessSwitcherMode(false);
    setPublicTrackConfig({ active: false, centerId: '', awb: '' });
    setShowWelcome(true);
  };

  // Home screen top stays 100% clean for everyone — only shows Staff's Red ❌ Mismatch Alert when an actual mismatch exists
  const dataLockBannerNode =
    isCloudActive && shop && isCloudStaff ? (
      <DataLockStatusCard
        shop={shop}
        role="staff"
        todayKey={todayKey}
        nowHHMM={nowHHMM}
        staffAccounts={shopAccounts}
        currentAccount={currentAccount}
        requests={shopRequests}
        onLockDate={handleLockShopDate}
        onSendMismatchReview={handleSendMismatchReview}
        onContactDeveloper={() => setLegalTab('contact')}
      />
    ) : null;

  // Owner / Authorized Manager Data Lock control lives cleanly inside Shop & Team modal
  const ownerDataLockPanel =
    isCloudActive && shop && cloudRole && !isCloudStaff ? (
      <DataLockStatusCard
        shop={shop}
        role={cloudRole}
        canLockData={canLockShopData}
        todayKey={todayKey}
        nowHHMM={nowHHMM}
        staffAccounts={shopAccounts}
        currentAccount={currentAccount}
        requests={shopRequests}
        onLockDate={handleLockShopDate}
        onUpdateCloseTime={
          cloudRole === 'owner' ? handleUpdateShopCloseTime : undefined
        }
        onResolveMismatch={canLockShopData ? handleResolveMismatch : undefined}
        onSelectStaff={(staffId, options) => {
          setShopViewMode('single');
          setSelectedCloudStaffId(staffId);
          setManualUpToDate(null);
          setShopTeamOpen(false);
          setMobileTab('calendar');

          const targetYm = options?.dateKey
            ? options.dateKey.slice(0, 7)
            : options?.ymKey;
          if (targetYm && /^\d{4}-\d{2}$/.test(targetYm)) {
            const [yStr, mStr] = targetYm.split('-');
            const parsedYear = Number(yStr);
            const parsedMonthIdx = Number(mStr) - 1;
            if (
              Number.isFinite(parsedYear) &&
              parsedMonthIdx >= 0 &&
              parsedMonthIdx <= 11
            ) {
              setYear(parsedYear);
              setMonthIndex(parsedMonthIdx);
            }
          }

          setTargetTabRequest({
            tab: 'calendar',
            dateKey: options?.dateKey,
            openDaySheet: Boolean(options?.openDaySheet && options?.dateKey),
            seq: Date.now(),
          });
        }}
      />
    ) : null;

  // Shared Cloud Sync & Staff Code props used BOTH inside the unified top Shop Profile popup and standalone modal
  const sharedShopTeamProps: Omit<
    React.ComponentProps<typeof ShopTeamModal>,
    'isOpen' | 'onClose' | 'embedded'
  > = {
    initialTab: shopTeamInitialTab,
    firebaseUser,
    authLoading,
    shop,
    member,
    userShops,
    accounts: activeAccounts,
    userType: effectiveUserType,
    defaultShopName: isCloudActive
      ? shop?.name || ''
      : activeLocalShop?.name || businessProfile?.businessDisplayName || '',
    defaultPhone: activeOwnerPhone || currentAccount.ph || '',
    effectivePermissions,
    directory: shopDirectory,
    followedStaffIds,
    shares: shopShares,
    members: shopMembers,
    currentAccount,
    defaultShareTitle: `${currentAccount.name} — Attendance & Ledger Report`,
    defaultShareText: defaultCloudShareText,
    onGoogleLogin: async () => {
      await signInWithPopup(auth, googleProvider);
    },
    onGoogleLogout: handleSignOut,
    onCreateShop: async (shopName, syncLocal, ownerPhone, salaryRule, tradeType) => {
      if (!firebaseUser) return;
      const newShopRule = sanitizeSalaryRule(
        salaryRule || DEFAULT_26_SALARY_RULE,
        DEFAULT_26_SALARY_RULE
      );
      const resolvedTradeType: ShopTradeType =
        tradeType || businessProfile?.shopTradeType || 'retailer';
      const ownerSeed: Account = {
        id: 'a1',
        name: firebaseUser.displayName || currentAccount.name || 'Shop Owner',
        ph: ownerPhone,
        em: firebaseUser.email || '',
        photo: currentAccount.photo || '',
        emo: currentAccount.emo || '',
        days: {},
        money: [],
        sal: applySalaryRuleToSalMap({}, newShopRule),
        stories: [],
      };
      const seedList = syncLocal ? activeAccounts : [ownerSeed];
      const seedBizProfile: BusinessSetupProfile | undefined = businessProfile
        ? {
            ...businessProfile,
            businessDisplayName: shopName,
            shopTradeType: resolvedTradeType,
            updatedAt: Date.now(),
          }
        : {
            businessTypeId: 'shopkeeper',
            businessTypeLabel: 'Shop / Store',
            staffRangeId: '1_9',
            maxStaffCount: 5,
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
            shopTradeType: resolvedTradeType,
            businessDisplayName: shopName,
            updatedAt: Date.now(),
          };
      const res = await createShopWorkspace(
        firebaseUser,
        shopName,
        seedList,
        ownerPhone,
        {
          defaultSalaryRule: newShopRule,
          businessProfile: seedBizProfile,
        }
      );
      try {
        localStorage.setItem('meri_hazri_shopkeeper_active_v1', '1');
      } catch {
        // ignore
      }
      setBusinessCloudShopId(
        seedBizProfile.businessTypeId || 'shopkeeper',
        res.shop.shopId
      );
      const nextBiz: BusinessSetupProfile = {
        ...seedBizProfile,
        cloudShopId: res.shop.shopId,
        updatedAt: Date.now(),
      };
      saveBusinessProfile(nextBiz);
      setBusinessProfile(nextBiz);
      void saveUserBusinessProfile(firebaseUser, nextBiz);
      // Seed optimistic cloud accounts immediately so existing local staff never flash to 0 while snapshot attaches
      const optimisticSeed: Account[] = seedList.map((acct, idx) => ({
        ...acct,
        id:
          (acct.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) ||
          (idx === 0 ? 'a1' : `staff_${idx + 1}`),
        roleLabel: idx === 0 ? 'owner' : 'staff',
        linkedUid: idx === 0 ? firebaseUser.uid : acct.linkedUid || '',
      }));
      setShopDirectory([]);
      setShopAccounts(optimisticSeed);
      setFollowedStaffIds(new Set());
      setShopShares([]);
      setShopMembers([]);
      setShopRequests([]);
      setShop(res.shop);
      setMember(res.member);
      setSelectedCloudStaffId(res.member.staffId || '');
      const { shopIds } = await ensureUserDoc(firebaseUser);
      const refreshedShops = await loadUserShops(firebaseUser, shopIds);
      setUserShops(refreshedShops);
    },
    onJoinShop: async (code, staffPhone) => {
      const activeUser = firebaseUser || auth.currentUser;
      if (!activeUser) return;
      const res = await joinShopByCode(
        activeUser,
        code,
        staffPhone,
        currentAccount.name
      );
      if (res.member.role !== 'staff') {
        setBusinessCloudShopId(
          businessProfile?.businessTypeId || 'shopkeeper',
          res.shop.shopId
        );
      } else {
        setIsolatedBizKey(null);
        setOpenDedicatedProfile(false);
        setBusinessProfile(null);
        void saveUserAccountCategory(
          activeUser,
          'staff',
          normalizeMobileNumber(staffPhone)
        );
        try {
          localStorage.setItem('meri_hazri_role_category_v1', 'staff');
          localStorage.removeItem('meri_hazri_shopkeeper_active_v1');
          const rawPrefs = localStorage.getItem('meri_hazri_staff_prefs_v1');
          const parsedPrefs = rawPrefs
            ? (JSON.parse(rawPrefs) as Record<string, unknown>)
            : {};
          localStorage.setItem(
            'meri_hazri_staff_prefs_v1',
            JSON.stringify({ ...parsedPrefs, workplace: res.shop.name })
          );
        } catch {
          // ignore
        }
        setRoot((prev) => ({ ...prev, userType: 'staff' }));
      }
      setShopDirectory([]);
      setShopAccounts([]);
      setFollowedStaffIds(new Set());
      setShopShares([]);
      setShopMembers([]);
      setShopRequests([]);
      setShop(res.shop);
      setMember(res.member);
      setSelectedCloudStaffId(res.member.staffId || '');
      const { shopIds } = await ensureUserDoc(activeUser);
      const refreshedShops = await loadUserShops(activeUser, shopIds);
      setUserShops(refreshedShops);
    },
    onUpdateOwnerPhone: async (ownerPhone) => {
      if (!firebaseUser || !shop) return;
      const savedPhone = await updateShopOwnerPhone(
        shop.shopId,
        firebaseUser.uid,
        ownerPhone
      );
      setShop((prev) => (prev ? { ...prev, ownerPhone: savedPhone } : prev));
      setUserShops((prev) =>
        prev.map((item) =>
          item.shop.shopId === shop.shopId
            ? { ...item, shop: { ...item.shop, ownerPhone: savedPhone } }
            : item
        )
      );
    },
    onSwitchShop: handleSwitchShopWorkspace,
    onRenameShop: async (nextName) => {
      if (!shop) return;
      const cleanName = await renameShopBranch(shop.shopId, nextName);
      setShop((prev) => (prev ? { ...prev, name: cleanName } : prev));
      setUserShops((prev) =>
        prev.map((item) =>
          item.shop.shopId === shop.shopId
            ? { ...item, shop: { ...item.shop, name: cleanName } }
            : item
        )
      );
      if (businessProfile) {
        const updatedBiz: BusinessSetupProfile = {
          ...businessProfile,
          cloudShopId: shop.shopId,
          businessDisplayName: cleanName,
          updatedAt: Date.now(),
        };
        saveBusinessProfile(updatedBiz);
        setBusinessProfile(updatedBiz);
        if (firebaseUser) {
          void saveUserBusinessProfile(firebaseUser, updatedBiz);
        }
      }
    },
    onRegenerateJoinCode: async () => {
      if (!shop) return;
      const nextCode = await regenerateShopJoinCode(shop);
      setShop((prev) => (prev ? { ...prev, joinCode: nextCode } : prev));
      setUserShops((prev) =>
        prev.map((item) =>
          item.shop.shopId === shop.shopId
            ? { ...item, shop: { ...item.shop, joinCode: nextCode } }
            : item
        )
      );
    },
    onLeaveShopView: async () => {
      if (!firebaseUser) return;
      try {
        localStorage.removeItem('meri_hazri_shopkeeper_active_v1');
      } catch {
        // ignore
      }
      clearBusinessCloudShopId(businessProfile?.businessTypeId || 'shopkeeper');
      await leaveShopWorkspace(firebaseUser);
      setShop(null);
      setMember(null);
      setShopDirectory([]);
      setShopAccounts([]);
      setFollowedStaffIds(new Set());
      setShopShares([]);
      setShopMembers([]);
      setShopRequests([]);
      setSelectedCloudStaffId('');
      setRoot((prev) => {
        const personalAcct = resolvePersonalAccount(prev);
        return {
          ...prev,
          userType: 'staff',
          personalAccountId: personalAcct?.id || prev.personalAccountId,
          cur: personalAcct ? personalAcct.id : prev.cur,
        };
      });
      setShopTeamOpen(false);
    },
    onDeleteShop: async (targetShop) => {
      const activeUser = firebaseUser || auth.currentUser;
      if (!activeUser) return;
      const isDeletingActive = shop?.shopId === targetShop.shopId;
      clearCloudShopFromAllBusinesses(targetShop.shopId);

      if (isDeletingActive) {
        workspaceUnsubRef.current?.();
        workspaceUnsubRef.current = null;
        setShop(null);
        setMember(null);
        setShopDirectory([]);
        setShopAccounts([]);
        setFollowedStaffIds(new Set());
        setShopShares([]);
        setShopMembers([]);
        setShopRequests([]);
        setSelectedCloudStaffId('');
        setSelectedDateKey(null);
        setLedgerShareOpen(false);
        setStoryViewerAccountId(null);
      }

      await deleteShopWorkspace(activeUser, targetShop);

      const { activeShopId: nextActiveId, shopIds } =
        await ensureUserDoc(activeUser);
      const refreshedShops = await loadUserShops(activeUser, shopIds);
      setUserShops(refreshedShops);

      if (isDeletingActive) {
        if (nextActiveId) {
          const nextCtx = await loadActiveShopContext(activeUser, nextActiveId);
          if (nextCtx) {
            setShop(nextCtx.shop);
            setMember(nextCtx.member);
            setSelectedCloudStaffId(nextCtx.member.staffId || '');
            if (nextCtx.shop.businessProfile) {
              setBusinessProfile(nextCtx.shop.businessProfile);
            }
            return;
          }
        }
        setBusinessProfile(null);
        setIsolatedBizKey(null);
        setOpenDedicatedProfile(false);
        setWorkspaceSwitcherTab('owner');
        setWorkspaceSwitcherOpen(true);
      }
    },
    onDeleteShopkeeperAccount: async () => {
      if (!firebaseUser) return;
      workspaceUnsubRef.current?.();
      workspaceUnsubRef.current = null;
      setShop(null);
      setMember(null);
      setUserShops([]);
      setShopDirectory([]);
      setShopAccounts([]);
      setFollowedStaffIds(new Set());
      setShopShares([]);
      setShopMembers([]);
      setShopRequests([]);
      setSelectedCloudStaffId('');
      setSelectedDateKey(null);
      setLedgerShareOpen(false);
      setStoryViewerAccountId(null);

      await deleteShopkeeperData(firebaseUser);

      try {
        await deleteUser(firebaseUser);
      } catch (authErr) {
        const code = (authErr as { code?: string })?.code;
        if (code === 'auth/requires-recent-login') {
          try {
            await reauthenticateWithPopup(firebaseUser, googleProvider);
            await deleteUser(firebaseUser);
          } catch {
            await signOut(auth);
          }
        } else {
          await signOut(auth);
        }
      }
      setShopTeamOpen(false);
    },
    onToggleFollow: async (card) => {
      if (!firebaseUser || !shop) return;
      const currentlyFollowing = followedStaffIds.has(card.staffId);
      await toggleFollowTeammate(
        shop,
        firebaseUser.uid,
        card,
        currentlyFollowing
      );
    },
    onSendShare: async (
      recipientUid,
      recipientName,
      title,
      summaryText,
      options
    ) => {
      if (!firebaseUser || !shop) return;
      await sendInAppShare(
        shop,
        firebaseUser.uid,
        currentAccount.name || firebaseUser.displayName || 'Staff',
        recipientUid,
        recipientName,
        title,
        summaryText,
        options
      );
    },
    onDeleteShare: async (shareId) => {
      if (!shop) return;
      await deleteInAppShare(shop.shopId, shareId);
    },
    onOpenAddStaff: () => setAccountModal({ open: true, mode: 'add' }),
    onDeleteStaff: async (staffId) => {
      if (!shop || !effectivePermissions.canManageStaff) return;
      const targetDir = shopDirectory.find((d) => d.staffId === staffId);
      const targetAcct = shopAccounts.find((a) => a.id === staffId);
      const linkedUid = targetDir?.linkedUid || targetAcct?.linkedUid || '';
      await deleteShopStaff(shop.shopId, staffId, {
        linkedUid,
        ownerUid: shop.ownerUid,
        isOwner: cloudRole === 'owner',
        managerUids: shop.managerUids,
      });
    },
    onToggleManagerRole: async (targetMember, nextRole) => {
      if (!shop || !firebaseUser) return;
      await setMemberRole(shop, targetMember, nextRole);
      const refreshed = await loadActiveShopContext(firebaseUser, shop.shopId);
      if (refreshed) {
        setShop(refreshed.shop);
      }
    },
    onUpdateManagerPermissions: async (targetMember, permissions) => {
      if (!shop) return;
      await updateManagerPermissions(shop.shopId, targetMember.uid, permissions);
    },
    onOpenStoryViewer: (accountId) => setStoryViewerAccountId(accountId),
    dataLockPanel: ownerDataLockPanel,
  };

  const isTransportCloudStaff =
    isCloudStaff && shop?.businessProfile?.businessTypeId === 'transport';

  const dedicatedWorkspaceId = publicTrackConfig.active
    ? 'transport'
    : isTransportCloudStaff
      ? 'transport'
      : effectiveUserType === 'shopkeeper' &&
          !isCloudStaff &&
          (businessProfile?.businessTypeId === 'landlord' ||
            businessProfile?.businessTypeId === 'coaching' ||
            businessProfile?.businessTypeId === 'service' ||
            businessProfile?.businessTypeId === 'contractor' ||
            businessProfile?.businessTypeId === 'transport')
        ? businessProfile.businessTypeId
        : null;

  const leakedShopNames = [
    firebaseUser?.displayName || '',
    currentAccount.name || '',
  ].filter(Boolean);
  const workspaceRenderKey = dedicatedWorkspaceId || 'shop';
  const toggleAppTheme = () =>
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const unifiedCloudProfileBridge = {
    isSignedIn: Boolean(firebaseUser),
    authLoading,
    userName: firebaseUser?.displayName || '',
    userEmail: firebaseUser?.email || '',
    isConnected: isCloudActive && Boolean(shop && member),
    activeShopName: shop?.name || '',
    activeJoinCode: shop?.joinCode || '',
    memberRole: member?.role || '',
    defaultPhone: activeOwnerPhone || currentAccount.ph || '',
    onGoogleLogin: sharedShopTeamProps.onGoogleLogin,
    onGoogleLogout: sharedShopTeamProps.onGoogleLogout,
    onSaveOnlineAndGetCode: async (shopName: string, ownerPhone: string) => {
      await sharedShopTeamProps.onCreateShop(shopName, true, ownerPhone);
    },
    onSyncConnectedProfile: async (shopName: string, ownerPhone: string) => {
      if (!shop || member?.role !== 'owner') return;
      if (shopName && shopName !== shop.name) {
        await sharedShopTeamProps.onRenameShop(shopName);
      }
      if (
        ownerPhone &&
        ownerPhone !== (shop.ownerPhone || '') &&
        sharedShopTeamProps.onUpdateOwnerPhone
      ) {
        await sharedShopTeamProps.onUpdateOwnerPhone(ownerPhone);
      }
    },
    onSwitchShop: sharedShopTeamProps.onSwitchShop,
    onJoinShopByCode: sharedShopTeamProps.onJoinShop,
    renderAdvancedCloudPanel: (closePopup: () => void) => (
      <ShopTeamModal
        {...sharedShopTeamProps}
        embedded
        isOpen={true}
        onClose={closePopup}
      />
    ),
  };

  return (
    <>
      {dedicatedWorkspaceId === 'landlord' ? (
        <LandlordWorkspace
          key={workspaceRenderKey}
          businessProfile={businessProfile}
          leakedShopNames={leakedShopNames}
          initialTab={openDedicatedProfile ? 'profile' : undefined}
          theme={theme}
          onToggleTheme={toggleAppTheme}
          onSwitchBusiness={openBusinessSwitcher}
          onSignOut={handleSignOut}
          onUpdateBusinessProfile={handleUpdateBusinessProfile}
          cloudProfileBridge={unifiedCloudProfileBridge}
          canInspectStaff={canAccessDeveloperSandbox}
          onOpenSyncSandbox={
            canAccessDeveloperSandbox ? () => setDevDemoOpen(true) : undefined
          }
        />
      ) : dedicatedWorkspaceId === 'coaching' ? (
        <CoachingWorkspace
          key={workspaceRenderKey}
          businessProfile={businessProfile}
          leakedShopNames={leakedShopNames}
          initialTab={openDedicatedProfile ? 'profile' : undefined}
          theme={theme}
          onToggleTheme={toggleAppTheme}
          onSwitchBusiness={openBusinessSwitcher}
          onSignOut={handleSignOut}
          onUpdateBusinessProfile={handleUpdateBusinessProfile}
          cloudProfileBridge={unifiedCloudProfileBridge}
          canInspectStaff={canAccessDeveloperSandbox}
          onOpenSyncSandbox={
            canAccessDeveloperSandbox ? () => setDevDemoOpen(true) : undefined
          }
        />
      ) : dedicatedWorkspaceId === 'service' ? (
        <HospitalityWorkspace
          key={workspaceRenderKey}
          businessProfile={businessProfile}
          leakedShopNames={leakedShopNames}
          initialTab={openDedicatedProfile ? 'profile' : undefined}
          theme={theme}
          onToggleTheme={toggleAppTheme}
          onSwitchBusiness={openBusinessSwitcher}
          onSignOut={handleSignOut}
          onUpdateBusinessProfile={handleUpdateBusinessProfile}
          cloudProfileBridge={unifiedCloudProfileBridge}
          canInspectStaff={canAccessDeveloperSandbox}
          onOpenSyncSandbox={
            canAccessDeveloperSandbox ? () => setDevDemoOpen(true) : undefined
          }
        />
      ) : dedicatedWorkspaceId === 'contractor' ? (
        <ContractorWorkspace
          key={workspaceRenderKey}
          businessProfile={businessProfile}
          leakedShopNames={leakedShopNames}
          initialTab={openDedicatedProfile ? 'profile' : undefined}
          theme={theme}
          onToggleTheme={toggleAppTheme}
          onSwitchBusiness={openBusinessSwitcher}
          onSignOut={handleSignOut}
          onUpdateBusinessProfile={handleUpdateBusinessProfile}
          cloudProfileBridge={unifiedCloudProfileBridge}
          canInspectStaff={canAccessDeveloperSandbox}
          onOpenSyncSandbox={
            canAccessDeveloperSandbox ? () => setDevDemoOpen(true) : undefined
          }
        />
      ) : dedicatedWorkspaceId === 'transport' ? (
        <TransportWorkspace
          key={`${workspaceRenderKey}_${publicTrackConfig.active ? 'pub' : isTransportCloudStaff ? 'stf' : 'adm'}`}
          businessProfile={
            isTransportCloudStaff ? shop?.businessProfile || null : businessProfile
          }
          leakedShopNames={leakedShopNames}
          initialTab={openDedicatedProfile ? 'profile' : undefined}
          theme={theme}
          onToggleTheme={toggleAppTheme}
          onSwitchBusiness={openBusinessSwitcher}
          onSignOut={handleSignOut}
          onUpdateBusinessProfile={handleUpdateBusinessProfile}
          cloudProfileBridge={unifiedCloudProfileBridge}
          canInspectStaff={canAccessDeveloperSandbox}
          onOpenSyncSandbox={
            canAccessDeveloperSandbox ? () => setDevDemoOpen(true) : undefined
          }
          firebaseUser={firebaseUser}
          activeCloudShopId={shop?.shopId || null}
          cloudStaffMembers={shopMembers}
          isAppStaff={isTransportCloudStaff}
          initialPublicTrackMode={publicTrackConfig.active}
          initialTrackAwb={publicTrackConfig.awb}
          initialCenterId={publicTrackConfig.centerId}
          onExitPublicTrack={
            publicTrackConfig.active
              ? () => {
                  setPublicTrackConfig({ active: false, centerId: '', awb: '' });
                  setShowWelcome(true);
                }
              : undefined
          }
        />
      ) : staffPreviewMode ? (
        <StaffBasedPreview
          account={displayAccount}
          year={year}
          monthIndex={monthIndex}
          todayKey={todayKey}
          upToDate={effectiveUpToDate}
          monthStart={monthStart}
          monthEnd={monthEnd}
          calculation={calculation}
          defaultSalaryRule={activeShopDefaultSalaryRule}
          cloudRole={cloudRole}
          readOnlyFinance={
            isCloudStaff
              ? isStaffSystemLocked
              : isCloudActive &&
                (!effectivePermissions.canManageMoney ||
                  !effectivePermissions.canEditSalary)
          }
          readOnlyAttendance={
            isCloudStaff
              ? isStaffSystemLocked
              : isCloudActive && !effectivePermissions.canMarkAttendance
          }
          theme={theme}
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
          onResetToCurrentMonth={resetToCurrentMonth}
          onJumpToMonthYear={handleJumpToMonthYear}
          resumeTick={resumeTick}
          onChangeUpToDate={handleChangeUpToDate}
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
          onUpdateProfile={handleUpdateStaffProfile}
          onToggleTheme={() =>
            setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
          }
          onExitPreview={() => setUiMode(false)}
          onOpenShopConnect={() => openShopTeam('team')}
          onOpenDeveloperDemo={
            canAccessDeveloperSandbox ? () => setDevDemoOpen(true) : undefined
          }
          onOpenStaffLiveView={
            canAccessDeveloperSandbox
              ? (staffId?: string) =>
                  setStaffInspectorState({ open: true, staffId })
              : undefined
          }
          onOpenLoanAccount={() => setLoanModalOpen(true)}
          onSaveDefaultLoanEmi={handleSaveDefaultLoanEmi}
          accountsCount={activeAccounts.length}
          allAccounts={activeAccounts}
          firebaseUserEmail={
            isolatedBizKey && !isCloudActive ? '' : firebaseUser?.email || ''
          }
          canCreateAccount={canCreateNewAccount}
          userType={effectiveUserType}
          activeShopName={
            isCloudActive
              ? shop?.name || ''
              : effectiveUserType === 'staff' && activePersonalAccountId
                ? personalStaffAccounts.find(
                    (p) => p.accountId === activePersonalAccountId
                  )?.workplace || ''
                : activeLocalShop?.name ||
                  businessProfile?.businessSubType ||
                  businessProfile?.businessTypeLabel ||
                  ''
          }
          cloudJoinCode={isCloudActive ? shop?.joinCode || '' : ''}
          isCloudConnected={isCloudActive}
          cloudProfileBridge={unifiedCloudProfileBridge}
          shopsCount={isCloudActive ? userShops.length : localShops.length}
          onChangeUserType={handleChangeUserType}
          onOpenAccountList={() => setAccountModal({ open: true, mode: 'list' })}
          shopViewMode={shopViewMode}
          onChangeShopViewMode={setShopViewMode}
          onSelectStaffAccount={handleSelectAccount}
          onMarkStaffTodayStatus={handleMarkStaffTodayStatus}
          onMarkStaffDateStatus={handleMarkStaffDateStatus}
          onMarkAllStaffPresent={handleMarkAllStaffPresent}
          onAddStaffLedgerEntry={handleAddStaffLedgerEntry}
          onSaveStaffCommission={handleSaveStaffCommission}
          onSaveStaffMonthlyCommission={handleSaveStaffMonthlyCommission}
          onSaveStaffTargetBonus={handleSaveStaffTargetBonus}
          shopExpenses={canUseShopExpenses ? shopExpenses : undefined}
          onCreateShopExpenseAccount={
            canUseShopExpenses ? handleCreateShopExpenseAccount : undefined
          }
          onUpdateShopExpenseAccount={
            canUseShopExpenses ? handleUpdateShopExpenseAccount : undefined
          }
          onDeleteShopExpenseAccount={
            canUseShopExpenses ? handleDeleteShopExpenseAccount : undefined
          }
          cashCounterRecords={
            canUseShopExpenses ? cashCounterRecords : undefined
          }
          onSaveCashCounterDay={
            canUseShopExpenses ? handleSaveCashCounterDay : undefined
          }
          onOpenCreateAccount={() => setAccountModal({ open: true, mode: 'add' })}
          onOpenEditProfile={() => setAccountModal({ open: true, mode: 'edit' })}
          accountIndex={currentAccountIndex}
          onOpenStoryComposer={(mode) => openStoryComposer(mode)}
          onOpenStoryViewer={() => setStoryViewerAccountId(currentAccount.id)}
          onOpenLegal={openLegalModal}
          dataLockBanner={dataLockBannerNode}
          ownerDataLockPanel={ownerDataLockPanel}
          accountMismatches={currentAccountMismatches}
          mismatchedDates={mismatchedDateSet}
          lockedDates={lockedDateSet}
          isStaffSystemLocked={isStaffSystemLocked}
          isTodayLockedForStaff={isTodayLockedForStaff}
          ownerPhone={activeOwnerPhone}
          onSendMismatchReview={isCloudStaff ? handleSendMismatchReview : undefined}
          onSignOut={handleSignOut}
          onDeleteActiveShop={
            isCloudActive && shop && member?.role === 'owner'
              ? async () => {
                  await sharedShopTeamProps.onDeleteShop(shop);
                }
              : !isCloudActive && effectiveUserType === 'shopkeeper' && activeLocalShop
                ? () => {
                    handleDeleteLocalShop(activeLocalShop.id);
                  }
                : undefined
          }
          onLeaveActiveStaffShop={
            isCloudActive && shop && isCloudStaff
              ? async () => {
                  await handleLeaveStaffShop(shop.shopId);
                }
              : undefined
          }
          onDeleteActiveStaffAccount={
            !isCloudActive && effectiveUserType === 'staff'
              ? async () => {
                  await handleDeleteStaffPersonalAccount(
                    activePersonalAccountId || currentAccount.id
                  );
                }
              : undefined
          }
          businessProfile={
            !isCloudActive && activeLocalShop?.tradeType
              ? businessProfile
                ? {
                    ...businessProfile,
                    shopTradeType: activeLocalShop.tradeType,
                  }
                : {
                    businessTypeId: 'shopkeeper',
                    businessTypeLabel: 'Shop / Store',
                    staffRangeId: '1_9',
                    maxStaffCount: 5,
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
                    shopTradeType: activeLocalShop.tradeType,
                    businessDisplayName: activeLocalShop.name,
                    updatedAt: Date.now(),
                  }
              : businessProfile
          }
          onUpdateBusinessProfile={handleUpdateBusinessProfile}
          onSwitchBusiness={openBusinessSwitcher}
          targetTabRequest={targetTabRequest}
        />
      ) : (
        <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Clean Single-Row Shopkeeper Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-13 max-w-lg items-center justify-between gap-2 px-4">
          <span className="font-display shrink-0 whitespace-nowrap text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            Attendance
          </span>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleAccountNameClick}
              title="Switch staff"
              className="touch-manipulation inline-flex min-h-[38px] max-w-[148px] items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Avatar
                account={currentAccount}
                index={currentAccountIndex}
                size="sm"
              />
              <span className="truncate">{currentAccount.name}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </button>

            {!(isCloudStaff || (isCloudActive && !effectivePermissions.canManageStaff)) && (
              <button
                type="button"
                onClick={() => setAccountModal({ open: true, mode: 'add' })}
                aria-label="Add Staff"
                title="Add Staff"
                className="touch-manipulation inline-flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
              >
                <UserPlus className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
              }
              aria-label={
                theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
              }
              className="touch-manipulation inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/90 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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

      {/* Main Content */}
      <main className="mx-auto max-w-lg px-4 pt-3 pb-24">
        {/* Compact Shopkeeper Workspace Strip */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex min-w-0 items-center gap-2">
            <Store className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <div className="min-w-0">
              {isCloudActive && shop && userShops.length > 1 ? (
                <select
                  aria-label="Select shop"
                  value={shop.shopId}
                  onChange={(e) => {
                    void handleSwitchShopWorkspace(e.target.value);
                  }}
                  className="max-w-[160px] rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {userShops.map((item) => (
                    <option key={item.shop.shopId} value={item.shop.shopId}>
                      {item.shop.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="block truncate font-bold text-slate-900 dark:text-white">
                  {isCloudActive && shop
                    ? shop.name
                    : activeLocalShop?.name || 'Shopkeeper Dashboard'}
                </span>
              )}
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                {isCloudStaff
                  ? 'Personal records'
                  : `${activeAccounts.length} staff`}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => openShopTeam('team')}
              className="touch-manipulation inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>{isCloudActive ? 'Team' : 'Shop Sync'}</span>
            </button>
            <button
              type="button"
              onClick={() => setUiMode(true)}
              className="touch-manipulation inline-flex min-h-[34px] items-center rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Simple View
            </button>
          </div>
        </div>

        {/* Per-Day Data Lock & Red Mismatch Alert Card */}
        {dataLockBannerNode}

        {/* Staff Self-Service Hub (for Staff) & Approval Queue (for Owner / Manager) */}
        {isCloudActive && shop && member && cloudRole && firebaseUser && (
          <StaffSelfServiceCard
            role={cloudRole}
            permissions={effectivePermissions}
            account={displayAccount}
            calculation={calculation}
            todayKey={todayKey}
            requests={shopRequests}
            isSystemLocked={isStaffSystemLocked}
            isTodayLocked={isTodayLockedForStaff}
            onPunchIn={async ({
              requestedStatus,
              inTime,
              gps,
              selfie,
              reason,
            }) => {
              if (
                isCloudStaff &&
                (isStaffSystemLocked ||
                  isDateLockedForShop(shop, todayKey, todayKey, nowHHMM))
              ) {
                return;
              }
              const nextSelfDays = {
                ...(currentAccount.selfDays || {}),
                [todayKey]: {
                  ...(currentAccount.selfDays?.[todayKey] || {}),
                  s: requestedStatus as AttendanceStatus,
                  n: reason,
                  inTime,
                  ...(gps ? { gps } : {}),
                },
              };
              await saveStaffSelfAttendance(
                shop.shopId,
                currentAccount.id,
                nextSelfDays
              );
              if (selfie) {
                await submitShopRequest(shop, {
                  staffId: currentAccount.id,
                  staffUid: firebaseUser.uid,
                  staffName:
                    currentAccount.name || firebaseUser.displayName || 'Staff',
                  type: 'punch',
                  requestedStatus,
                  fromDate: todayKey,
                  toDate: todayKey,
                  reason,
                  inTime,
                  gps,
                  selfie,
                });
              }
            }}
            onPunchOut={async (requestId, outTime, gps) => {
              if (
                isCloudStaff &&
                (isStaffSystemLocked ||
                  isDateLockedForShop(shop, todayKey, todayKey, nowHHMM))
              ) {
                return;
              }
              if (requestId) {
                await updatePendingPunchOut(shop.shopId, requestId, outTime, gps);
              }
              const prevSelf = currentAccount.selfDays?.[todayKey];
              const nextSelfDays = {
                ...(currentAccount.selfDays || {}),
                [todayKey]: {
                  s: prevSelf?.s || ('P' as AttendanceStatus),
                  n: prevSelf?.n || '',
                  ...(prevSelf?.inTime ? { inTime: prevSelf.inTime } : {}),
                  outTime,
                  ...(gps
                    ? { gps }
                    : prevSelf?.gps
                      ? { gps: prevSelf.gps }
                      : {}),
                },
              };
              await saveStaffSelfAttendance(
                shop.shopId,
                currentAccount.id,
                nextSelfDays
              );
            }}
            onSubmitLeave={async ({
              fromDate,
              toDate,
              requestedStatus,
              reason,
            }) => {
              if (isCloudStaff && isStaffSystemLocked) return;
              await submitShopRequest(shop, {
                staffId: currentAccount.id,
                staffUid: firebaseUser.uid,
                staffName:
                  currentAccount.name || firebaseUser.displayName || 'Staff',
                type: 'leave',
                requestedStatus,
                fromDate,
                toDate,
                reason,
              });
            }}
            onReviewRequest={async (req, decision, reviewNote) => {
              if (!effectivePermissions.canApproveRequests) return;
              const targetAcct = shopAccounts.find((a) => a.id === req.staffId);
              await reviewShopRequest(
                shop,
                req,
                targetAcct?.days || {},
                decision,
                firebaseUser.uid,
                member.displayName || firebaseUser.displayName || 'Owner',
                reviewNote
              );
            }}
            onDeleteRequest={async (requestId) => {
              await deleteShopRequest(shop.shopId, requestId);
            }}
            onShareLedger={() => setLedgerShareOpen(true)}
          />
        )}

        {/* Mobile-Only Tabbed Workspace (Desktop mode off) */}
        <div className="grid grid-cols-1 gap-5">
          {/* Attendance Calendar */}
          <div
            id="calendar-section"
            className={mobileTab === 'calendar' ? 'block' : 'hidden'}
          >
            <CalendarCard
              account={displayAccount}
              year={year}
              monthIndex={monthIndex}
              todayKey={todayKey}
              cloudRole={cloudRole}
              readOnlyAttendance={
                isCloudActive && !isCloudStaff && !effectivePermissions.canMarkAttendance
              }
              mismatchedDates={mismatchedDateSet}
              lockedDates={lockedDateSet}
              isStaffSystemLocked={isStaffSystemLocked}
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
              onSelectDate={(k) => setSelectedDateKey(k)}
              onMarkTodayPresent={handleMarkTodayPresent}
            />
          </div>

          {/* Hisab, Ledger, Backup */}
          <div className="space-y-5">
            <div
              id="hisab-section"
              className={mobileTab === 'hisab' ? 'block' : 'hidden'}
            >
              <HisabCard
                account={displayAccount}
                year={year}
                monthIndex={monthIndex}
                upToDate={effectiveUpToDate}
                monthStart={monthStart}
                monthEnd={monthEnd}
                calculation={calculation}
                defaultSalaryRule={activeShopDefaultSalaryRule}
                businessProfile={
                  effectiveUserType === 'shopkeeper' && !isCloudStaff
                    ? businessProfile
                    : null
                }
                readOnlyFinance={
                  isCloudStaff
                    ? isStaffSystemLocked
                    : isCloudActive && !effectivePermissions.canEditSalary
                }
                readOnlyHint={
                  isStaffSystemLocked
                    ? '🔒 System locked due to a data mismatch — please reconcile with the owner first'
                    : cloudRole === 'manager'
                      ? 'Manager permissions restricted — request access from the owner'
                      : undefined
                }
                salaryMismatch={
                  currentAccountMismatches.find(
                    (m) =>
                      m.kind === 'salary' &&
                      m.ymKey === `${year}-${String(monthIndex + 1).padStart(2, '0')}`
                  ) ||
                  currentAccountMismatches.find((m) => m.kind === 'salary') ||
                  null
                }
                onSendMismatchReview={
                  isCloudStaff ? handleSendMismatchReview : undefined
                }
                onChangeUpToDate={handleChangeUpToDate}
                onChangeSalary={handleChangeSalary}
                onChangeSalaryRule={handleChangeSalaryRule}
                onShareLedger={() => setLedgerShareOpen(true)}
                onOpenLoanAccount={() => setLoanModalOpen(true)}
                onOpenTransactions={() => {
                  document
                    .getElementById('ledger-section')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                onJumpToMonthYear={handleJumpToMonthYear}
              />
            </div>

            <div
              id="ledger-section"
              className={mobileTab === 'hisab' ? 'space-y-4' : 'hidden space-y-4'}
            >
              <LedgerCard
                account={displayAccount}
                entries={calculation.monthMoney}
                defaultDate={isCurrentMonthView ? todayKey : effectiveUpToDate}
                readOnlyFinance={
                  isCloudStaff
                    ? isStaffSystemLocked
                    : isCloudActive && !effectivePermissions.canManageMoney
                }
                readOnlyHint={
                  isStaffSystemLocked
                    ? '🔒 Advance & Payment entries are locked due to a data mismatch — reconcile with the owner'
                    : cloudRole === 'manager'
                      ? 'Advance and Payment management is disabled for this Manager — request permission from the owner.'
                      : undefined
                }
                moneyMismatches={currentAccountMismatches.filter(
                  (m) => m.kind === 'advance' || m.kind === 'payment'
                )}
                onSendMismatchReview={
                  isCloudStaff ? handleSendMismatchReview : undefined
                }
                onAddEntry={handleAddLedgerEntry}
                onDeleteEntry={handleDeleteLedgerEntry}
                onShareLedger={() => setLedgerShareOpen(true)}
              />

              <button
                type="button"
                onClick={() => setLoanModalOpen(true)}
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
            </div>

            <div
              id="backup-section"
              className={mobileTab === 'backup' ? 'block' : 'hidden'}
            >
              <BackupCard
                rootState={root}
                sessionMasterKeys={{}}
                onRestore={(restored) => {
                  const nextDefault = restored.defaultSalaryRule
                    ? saveDefaultSalaryRule(restored.defaultSalaryRule)
                    : defaultSalaryRule;
                  setDefaultSalaryRule(nextDefault);
                  setRoot({
                    ...restored,
                    accts: restored.accts.map((a) =>
                      a.pin || a.e2ee ? { ...a, pin: '', e2ee: undefined } : a
                    ),
                    defaultSalaryRule: nextDefault,
                  });
                  setManualUpToDate(null);
                }}
              />
            </div>
          </div>
        </div>

        {/* Dedicated bottom horizontal banner ad slot */}
        <AdBanner variant="banner" format="horizontal" className="mt-4" />

        {/* Quiet Footer */}
        <footer className="mt-6 border-t border-slate-200/80 pt-3.5 pb-2 text-center text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
          <div className="flex items-center justify-center gap-x-3">
            <button
              type="button"
              onClick={() => setLegalTab('privacy')}
              className="hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
            >
              Privacy &amp; Terms
            </button>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <button
              type="button"
              onClick={() => setLegalTab('contact')}
              className="hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
            >
              Developer Contact
            </button>
          </div>
        </footer>
      </main>

      {/* Always-On Mobile Bottom Navigation Bar (Desktop mode off) */}
      <nav
        aria-label="Main navigation"
        className="fixed inset-x-0 bottom-0 z-30 select-none border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe dark:border-slate-800 dark:bg-slate-900/95"
      >
        <div className="mx-auto grid h-14 max-w-lg grid-cols-4">
          <button
            type="button"
            onClick={() => setMobileTab('calendar')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              mobileTab === 'calendar'
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <CalendarDays className="h-5 w-5" />
            <span>Attendance</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('hisab')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              mobileTab === 'hisab'
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <IndianRupee className="h-5 w-5" />
            <span>Salary</span>
          </button>

          <button
            type="button"
            onClick={() => openShopTeam('team')}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              shopTeamOpen
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Store className="h-5 w-5" />
            <span>{isCloudActive ? 'Shop / Team' : 'Shop'}</span>
            {receivedSharesCount > 0 && (
              <span className="absolute top-1.5 right-4 h-2 w-2 rounded-full bg-indigo-600" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('backup')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              mobileTab === 'backup'
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <UserCircle2 className="h-5 w-5" />
            <span>Backup</span>
          </button>
        </div>
      </nav>
        </div>
      )}

      {/* Modals & Overlays */}
      <WelcomeSetupModal
        isOpen={
          hydrated &&
          !authLoading &&
          !publicTrackConfig.active &&
          (businessSwitcherMode || showWelcome)
        }
        startAtBusinessType={businessSwitcherMode}
        onCloseIfSwitcher={
          businessSwitcherMode
            ? () => {
                setBusinessSwitcherMode(false);
                setShowWelcome(false);
              }
            : undefined
        }
        onOpenPublicTrack={() => {
          setBusinessSwitcherMode(false);
          setShowWelcome(false);
          setPublicTrackConfig({ active: true, centerId: '', awb: '' });
        }}
        onComplete={handleCompleteWelcome}
        onBeforeGoogleAuth={() => {
          onboardingInFlightRef.current = true;
          setOnboardingBusy(true);
        }}
        onGoogleAuthCancelled={() => {
          onboardingInFlightRef.current = false;
          setOnboardingBusy(false);
        }}
        onAuthGateResolve={handleAuthGateResolve}
        onGoogleAuthComplete={handleGoogleOnboardingComplete}
      />
      <WorkspaceSwitcherModal
        isOpen={workspaceSwitcherOpen && Boolean(firebaseUser)}
        onClose={() => setWorkspaceSwitcherOpen(false)}
        initialTab={workspaceSwitcherTab}
        ownedShops={userShops.filter(
          (s) => s.role === 'owner' || s.role === 'manager'
        )}
        staffShops={userShops.filter((s) => s.role === 'staff')}
        personalStaffAccounts={personalStaffAccounts}
        activeShopId={shop?.shopId}
        activePersonalAccountId={activePersonalAccountId}
        activeUserType={effectiveUserType}
        userName={firebaseUser?.displayName || ''}
        userEmail={firebaseUser?.email || ''}
        defaultPhone={activeOwnerPhone || currentAccount.ph || ''}
        onSelectBusiness={async (summary) => {
          await flushActivePersonalAccountNow(firebaseUser || auth.currentUser);
          await handleSwitchShopWorkspace(summary.shop.shopId);
        }}
        onAddNewBusiness={() => {
          setWorkspaceSwitcherOpen(false);
          setBusinessSwitcherMode(true);
          setShowWelcome(true);
        }}
        onSelectStaffShop={async (summary) => {
          await flushActivePersonalAccountNow(firebaseUser || auth.currentUser);
          await handleSwitchShopWorkspace(summary.shop.shopId);
        }}
        onSelectPersonalStaffAccount={handleSelectPersonalStaffAccount}
        onCreatePersonalStaffAccount={
          handleCreatePersonalStaffAccountFromSwitcher
        }
        onSelectPersonalStaff={handleSelectPersonalStaffFromSwitcher}
        onJoinShopByCode={async (code, staffPhone, mergePersonal) => {
          const activeUser = firebaseUser || auth.currentUser;
          if (!activeUser) return;
          await flushActivePersonalAccountNow(activeUser);
          const res = await joinShopByCode(
            activeUser,
            code,
            staffPhone,
            mergePersonal?.name || currentAccount.name
          );
          if (mergePersonal && res.member.staffId) {
            const localLatest = rootRef.current.accts.find(
              (a) => a.id === mergePersonal.accountId
            );
            const freshPersonal: PersonalStaffAccountDoc = localLatest
              ? {
                  ...mergePersonal,
                  name: localLatest.name || mergePersonal.name,
                  ph: localLatest.ph || mergePersonal.ph || '',
                  days: localLatest.days || mergePersonal.days,
                  money: localLatest.money || mergePersonal.money,
                  sal: localLatest.sal || mergePersonal.sal,
                }
              : mergePersonal;
            await syncPersonalAccountToJoinedShop(
              activeUser,
              res.shop.shopId,
              res.member.staffId,
              freshPersonal
            );
            setPersonalStaffAccounts((prev) =>
              prev.filter((p) => p.accountId !== mergePersonal.accountId)
            );
            if (activePersonalAccountId === mergePersonal.accountId) {
              setActivePersonalAccountId('');
            }
          }
          if (res.member.role !== 'staff') {
            setBusinessCloudShopId(
              businessProfile?.businessTypeId || 'shopkeeper',
              res.shop.shopId
            );
          } else {
            setIsolatedBizKey(null);
            setOpenDedicatedProfile(false);
            setBusinessProfile(null);
            setActivePersonalAccountId('');
            void saveUserAccountCategory(
              activeUser,
              'staff',
              normalizeMobileNumber(staffPhone)
            );
            try {
              localStorage.setItem('meri_hazri_role_category_v1', 'staff');
              localStorage.removeItem('meri_hazri_shopkeeper_active_v1');
              const rawPrefs = localStorage.getItem(
                'meri_hazri_staff_prefs_v1'
              );
              const parsedPrefs = rawPrefs
                ? (JSON.parse(rawPrefs) as Record<string, unknown>)
                : {};
              localStorage.setItem(
                'meri_hazri_staff_prefs_v1',
                JSON.stringify({ ...parsedPrefs, workplace: res.shop.name })
              );
            } catch {
              // ignore
            }
            setRoot((prev) => ({ ...prev, userType: 'staff' }));
          }
          setShopDirectory([]);
          setShopAccounts([]);
          setFollowedStaffIds(new Set());
          setShopShares([]);
          setShopMembers([]);
          setShopRequests([]);
          setShop(res.shop);
          setMember(res.member);
          setSelectedCloudStaffId(res.member.staffId || '');
          const { shopIds } = await ensureUserDoc(activeUser);
          const refreshedShops = await loadUserShops(activeUser, shopIds);
          setUserShops(refreshedShops);
          setWorkspaceSwitcherOpen(false);
        }}
        onDeleteBusiness={async (summary) => {
          await sharedShopTeamProps.onDeleteShop(summary.shop);
        }}
        onLeaveStaffShop={async (summary) => {
          await handleLeaveStaffShop(summary.shop.shopId);
        }}
        onDeletePersonalStaffAccount={async (item) => {
          await handleDeleteStaffPersonalAccount(item.accountId);
        }}
        onSignOut={() => void handleSignOut()}
      />
      <DaySheetModal
        dateKey={selectedDateKey}
        account={displayAccount}
        cloudRole={cloudRole}
        canMarkAttendance={effectivePermissions.canMarkAttendance}
        canManageMoney={effectivePermissions.canManageMoney}
        daySelfRequest={selectedDaySelfRequest}
        isDateLocked={Boolean(
          selectedDateKey &&
            isCloudActive &&
            isDateLockedForShop(shop, selectedDateKey, todayKey, nowHHMM)
        )}
        isStaffSystemLocked={isStaffSystemLocked}
        dateMismatches={
          selectedDateKey
            ? currentAccountMismatches.filter(
                (m) => m.dateKey === selectedDateKey
              )
            : []
        }
        ownerPhone={activeOwnerPhone}
        onSendMismatchReview={isCloudStaff ? handleSendMismatchReview : undefined}
        onClose={() => setSelectedDateKey(null)}
        onSaveStatus={handleSaveDayStatus}
        onSaveNoteAndMoneyOnly={handleSaveNoteAndMoneyOnly}
        onClearMoney={handleClearDayMoney}
        onClearStatus={handleClearDayStatus}
      />

      <LedgerShareModal
        isOpen={ledgerShareOpen}
        account={currentAccount}
        year={year}
        monthIndex={monthIndex}
        upToDate={effectiveUpToDate}
        todayKey={todayKey}
        inAppShareContext={{
          isCloudActive,
          recipients: inAppShareRecipients,
          onSendToStaff: async (recipient, title, summaryText) => {
            if (!firebaseUser || !shop) return;
            await sendInAppShare(
              shop,
              firebaseUser.uid,
              currentAccount.name || firebaseUser.displayName || 'Staff',
              recipient.uid,
              recipient.name,
              title,
              summaryText,
              {
                recipientEmail: recipient.email,
                recipientStaffId: recipient.staffId,
              }
            );
          },
          onOpenShopTeam: () => {
            openShopTeam(isCloudActive ? 'share' : 'team');
          },
        }}
        onClose={() => setLedgerShareOpen(false)}
      />

      <AccountModal
        isOpen={accountModal.open}
        initialMode={accountModal.mode}
        accounts={activeAccounts}
        currentAccount={currentAccount}
        cloudRole={cloudRole}
        canManageStaff={canCreateNewAccount}
        userType={effectiveUserType}
        domain={resolveActiveDomain(
          businessProfile,
          effectiveUserType,
          (() => {
            try {
              return localStorage.getItem('meri_hazri_role_subtype_v1');
            } catch {
              return null;
            }
          })()
        )}
        currentYM={`${year}-${String(monthIndex + 1).padStart(2, '0')}`}
        localShops={localShops}
        activeShopId={activeLocalShop?.id || ''}
        activeShopName={
          isCloudActive ? shop?.name || '' : activeLocalShop?.name || ''
        }
        ownerPhone={activeOwnerPhone}
        shopViewMode={
          effectiveUserType === 'shopkeeper' && !isCloudStaff
            ? shopViewMode
            : 'single'
        }
        onSelectAllStaff={
          effectiveUserType === 'shopkeeper' && !isCloudStaff
            ? () => setShopViewMode('all')
            : undefined
        }
        onClose={() => setAccountModal((s) => ({ ...s, open: false }))}
        onSelectAccount={handleSelectAccount}
        onSaveAccount={handleSaveAccount}
        onDeleteAccount={handleDeleteAccount}
        onSwitchLocalShop={handleSwitchLocalShop}
        onCreateLocalShop={handleCreateLocalShop}
        onDeleteLocalShop={handleDeleteLocalShop}
        salaryRuleShopKey={
          isCloudActive ? shop?.shopId || '' : activeLocalShop?.id || ''
        }
        shopDefaultSalaryRule={activeShopDefaultSalaryRule}
        onChangeShopDefaultSalaryRule={handleChangeSalaryRule}
        onOpenStoryComposer={() => setStoryComposerOpen(true)}
        onOpenStoryViewer={(accountId) => {
          const acct = storyViewerAccounts.find((a) => a.id === accountId);
          if (acct && getLiveStories(acct).length > 0) {
            setAccountModal((s) => ({ ...s, open: false }));
            setStoryViewerAccountId(accountId);
          } else if (accountId === currentAccount.id) {
            setAccountModal((s) => ({ ...s, open: false }));
            setStoryComposerOpen(true);
          }
        }}
        onOpenShopTeam={() => openShopTeam('team')}
      />

      <ShopTeamModal
        {...sharedShopTeamProps}
        isOpen={shopTeamOpen}
        onClose={() => setShopTeamOpen(false)}
      />

      {canAccessDeveloperSandbox && devDemoOpen && (
        <CloudShopDemoModal
          isOpen={devDemoOpen}
          onClose={() => setDevDemoOpen(false)}
          onStartRealGoogleLogin={() => openShopTeam('team')}
          onContactDeveloper={() => {
            setDevDemoOpen(false);
            setLegalTab('contact');
          }}
          currentAppRole={effectiveUserType}
          onSwitchRealAppRole={!isCloudActive ? handleChangeUserType : undefined}
        />
      )}

      {canAccessDeveloperSandbox && !dedicatedWorkspaceId && staffInspectorState.open && (
        <DeveloperStaffInspectorModal
          isOpen={staffInspectorState.open}
          onClose={() => setStaffInspectorState({ open: false })}
          businessName={
            isCloudActive
              ? shop?.name || ''
              : activeLocalShop?.name ||
                businessProfile?.businessDisplayName ||
                businessProfile?.businessSubType ||
                businessProfile?.businessTypeLabel ||
                'Business'
          }
          businessCategoryLabel={
            businessProfile?.businessSubType ||
            businessProfile?.businessTypeLabel ||
            'Shop / Business'
          }
          businessProfile={businessProfile}
          entries={accountsToInspectorEntries(
            activeAccounts,
            isCloudActive
              ? shop?.name || ''
              : activeLocalShop?.name ||
                businessProfile?.businessDisplayName ||
                businessProfile?.businessTypeLabel ||
                '',
            businessProfile,
            year,
            monthIndex,
            todayKey,
            effectiveUpToDate,
            { useStaffSelfRecords: isCloudActive && Boolean(shop) }
          )}
          initialStaffId={staffInspectorState.staffId}
          theme={theme}
          onToggleTheme={toggleAppTheme}
          onOpenCreateStaff={() => setAccountModal({ open: true, mode: 'add' })}
          onOpenSyncSandbox={() => setDevDemoOpen(true)}
          onCommitAccountChange={(staffId, updatedAccount, options) => {
            const cleanDays = sanitizeDaysMap(updatedAccount.days);
            const cleanMoney = sanitizeMoneyEntries(updatedAccount.money);
            const nextSal = options?.salaryRule
              ? applySalaryRuleToSalMap(
                  updatedAccount.sal || {},
                  sanitizeSalaryRule(
                    options.salaryRule,
                    activeShopDefaultSalaryRule
                  )
                )
              : { ...(updatedAccount.sal || {}) };
            const fields = new Set(
              options?.changedFields || ['days', 'money', 'sal', 'profile']
            );

            if (isCloudActive && shop) {
              setShopAccounts((prev) =>
                prev.map((a) =>
                  a.id === staffId
                    ? {
                        ...a,
                        ...(fields.has('profile')
                          ? {
                              name: updatedAccount.name || a.name,
                              post: updatedAccount.post ?? a.post,
                              ph: updatedAccount.ph ?? a.ph,
                              staffAddress:
                                updatedAccount.staffAddress ?? a.staffAddress,
                              workplaceType:
                                updatedAccount.workplaceType ?? a.workplaceType,
                              workplaceLocation:
                                updatedAccount.workplaceLocation ??
                                a.workplaceLocation,
                              taEnabled: updatedAccount.taEnabled,
                              taAmount: updatedAccount.taAmount,
                              taMode: updatedAccount.taMode,
                              daEnabled: updatedAccount.daEnabled,
                              daPercent: updatedAccount.daPercent,
                              commissionEnabled: updatedAccount.commissionEnabled,
                              commissionRate: updatedAccount.commissionRate,
                            }
                          : {}),
                        ...(fields.has('days') ? { selfDays: cleanDays } : {}),
                        ...(fields.has('money') ? { selfMoney: cleanMoney } : {}),
                        ...(fields.has('sal') || fields.has('salaryRule')
                          ? { selfSal: nextSal }
                          : {}),
                      }
                    : a
                )
              );

              const privatePatch: Parameters<typeof saveOwnerStaffPatch>[2] = {};
              const directoryPatch: Parameters<typeof saveOwnerStaffPatch>[3] = {};
              if (fields.has('days')) privatePatch.selfDays = cleanDays;
              if (fields.has('money')) privatePatch.selfMoney = cleanMoney;
              if (fields.has('sal') || fields.has('salaryRule')) {
                privatePatch.selfSal = nextSal;
              }
              if (fields.has('profile')) {
                if (updatedAccount.name?.trim()) {
                  privatePatch.name = updatedAccount.name.trim();
                  directoryPatch.name = updatedAccount.name.trim();
                }
                if (updatedAccount.post !== undefined) {
                  privatePatch.post = updatedAccount.post;
                  directoryPatch.post = updatedAccount.post;
                }
                if (updatedAccount.ph !== undefined) {
                  privatePatch.ph = updatedAccount.ph;
                }
                if (updatedAccount.staffAddress !== undefined) {
                  privatePatch.staffAddress = updatedAccount.staffAddress;
                }
                if (updatedAccount.workplaceType !== undefined) {
                  privatePatch.workplaceType = updatedAccount.workplaceType;
                }
                if (updatedAccount.workplaceLocation !== undefined) {
                  privatePatch.workplaceLocation = updatedAccount.workplaceLocation;
                }
                if (updatedAccount.taEnabled !== undefined) {
                  privatePatch.taEnabled = updatedAccount.taEnabled;
                }
                if (updatedAccount.taAmount !== undefined) {
                  privatePatch.taAmount = updatedAccount.taAmount;
                }
                if (updatedAccount.taMode !== undefined) {
                  privatePatch.taMode = updatedAccount.taMode;
                }
                if (updatedAccount.daEnabled !== undefined) {
                  privatePatch.daEnabled = updatedAccount.daEnabled;
                }
                if (updatedAccount.daPercent !== undefined) {
                  privatePatch.daPercent = updatedAccount.daPercent;
                }
                if (updatedAccount.commissionEnabled !== undefined) {
                  privatePatch.commissionEnabled =
                    updatedAccount.commissionEnabled;
                }
                if (updatedAccount.commissionRate !== undefined) {
                  privatePatch.commissionRate = updatedAccount.commissionRate;
                }
              }

              void saveOwnerStaffPatch(
                shop.shopId,
                staffId,
                privatePatch,
                Object.keys(directoryPatch).length > 0
                  ? directoryPatch
                  : undefined
              );
              return;
            }

            setRoot((prev) => ({
              ...prev,
              accts: prev.accts.map((a) =>
                a.id === staffId
                  ? {
                      ...a,
                      ...(fields.has('profile')
                        ? {
                            name: updatedAccount.name || a.name,
                            post: updatedAccount.post ?? a.post,
                            ph: updatedAccount.ph ?? a.ph,
                            staffAddress:
                              updatedAccount.staffAddress ?? a.staffAddress,
                            workplaceType:
                              updatedAccount.workplaceType ?? a.workplaceType,
                            workplaceLocation:
                              updatedAccount.workplaceLocation ??
                              a.workplaceLocation,
                            taEnabled: updatedAccount.taEnabled,
                            taAmount: updatedAccount.taAmount,
                            taMode: updatedAccount.taMode,
                            daEnabled: updatedAccount.daEnabled,
                            daPercent: updatedAccount.daPercent,
                            commissionEnabled: updatedAccount.commissionEnabled,
                            commissionRate: updatedAccount.commissionRate,
                          }
                        : {}),
                      ...(fields.has('days') ? { days: cleanDays } : {}),
                      ...(fields.has('money') ? { money: cleanMoney } : {}),
                      ...(fields.has('sal') || fields.has('salaryRule')
                        ? { sal: nextSal }
                        : {}),
                    }
                  : a
              ),
            }));
          }}
          cloudJoinCode={isCloudActive ? shop?.joinCode || '' : ''}
          isCloudConnected={isCloudActive}
          ownerPhone={activeOwnerPhone}
          defaultSalaryRule={activeShopDefaultSalaryRule}
          shop={isCloudActive ? shop : null}
          nowHHMM={nowHHMM}
          rawCloudAccounts={isCloudActive ? shopAccounts : undefined}
          shopRequests={isCloudActive ? shopRequests : undefined}
          onSendMismatchReviewForStaff={
            isCloudActive && shop && firebaseUser
              ? async (staffAccount, mismatch, note) => {
                  const targetDate =
                    mismatch.dateKey || `${mismatch.ymKey}-01`;
                  await submitShopRequest(shop, {
                    staffId: staffAccount.id,
                    staffUid: firebaseUser.uid,
                    staffName: staffAccount.name || 'Staff',
                    type: 'review',
                    requestedStatus: mismatchToRequestStatus(mismatch),
                    fromDate: targetDate,
                    toDate: targetDate,
                    reason:
                      note.trim() ||
                      `${mismatch.title}: Staff=${mismatch.staffDisplay}, Owner=${mismatch.ownerDisplay}`,
                  });
                }
              : undefined
          }
          onContactDeveloper={() => openLegalModal('contact', 'Feedback')}
          onOpenLegal={openLegalModal}
        />
      )}

      <LoanEmiModal
        isOpen={loanModalOpen}
        onClose={() => setLoanModalOpen(false)}
        account={displayAccount}
        year={year}
        monthIndex={monthIndex}
        todayKey={todayKey}
        upToDate={effectiveUpToDate}
        calculation={calculation}
        readOnlyFinance={
          isCloudStaff
            ? isStaffSystemLocked
            : isCloudActive && !effectivePermissions.canManageMoney
        }
        readOnlyHint={
          isStaffSystemLocked
            ? '🔒 Big Advance / EMI entries are locked due to a data mismatch — reconcile with the owner'
            : cloudRole === 'manager'
              ? 'Advance and Big Advance management is disabled for this Manager — request permission from the owner.'
              : undefined
        }
        onAddEntry={handleAddLedgerEntry}
        onDeleteEntry={handleDeleteLedgerEntry}
        onSaveDefaultEmi={handleSaveDefaultLoanEmi}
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
      />

      <StoryComposerModal
        isOpen={storyComposerOpen}
        initialMode={storyComposerMode}
        onClose={() => setStoryComposerOpen(false)}
        onPost={handlePostStory}
      />

      <StoryViewerModal
        accounts={storyViewerAccounts}
        initialAccountId={storyViewerAccountId}
        currentAccountId={currentAccount.id}
        onClose={() => setStoryViewerAccountId(null)}
        onDeleteStory={handleDeleteStory}
        onReactStory={handleReactStory}
        onMarkViewed={handleMarkStoryViewed}
        onAddMore={openStoryComposer}
      />

      <LegalInfoModal
        activeTab={legalTab}
        initialInquiryType={legalInquiryType}
        onChangeTab={setLegalTab}
        onClose={() => setLegalTab(null)}
      />

      <OfflineIndicator />
      <PWAUpdateToast />
    </>
  );
}
