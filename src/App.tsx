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
import { LegalInfoModal, LegalTab } from './components/LegalInfoModal';
import {
  AppShareDownloadButton,
  OfflineIndicator,
  PWAInstallBanner,
  PWAUpdateToast,
} from './components/PWAComponents';
import { PinLockScreen } from './components/PinLockScreen';
import { SecurityModal } from './components/SecurityModal';
import { CloudShopDemoModal } from './components/CloudShopDemoModal';
import { DataLockStatusCard } from './components/DataLockStatusCard';
import { LoanEmiModal, LoanEmiSection } from './components/LoanEmiSection';
import { ShopTeamModal } from './components/ShopTeamModal';
import { StaffBasedPreview } from './components/StaffBasedPreview';
import { StaffSelfServiceCard } from './components/StaffSelfServiceCard';
import { StoryComposerModal } from './components/StoryComposerModal';
import { StoryViewerModal } from './components/StoryViewerModal';
import {
  Account,
  AttendanceStatus,
  DataMismatchItem,
  LocalShop,
  MoneyEntry,
  RootState,
  SalaryRule,
  ShopDoc,
  ShopMemberDoc,
  ShopRequestDoc,
  ShopRole,
  ShopShareDoc,
  StaffDirectoryCard,
  Story,
  StoryMediaType,
  ThemeMode,
  UserAccountType,
  UserShopSummary,
} from './types';
import {
  reencryptAccountVault,
  sealAccountWithNewPasscode,
  stripPrivateFields,
} from './utils/cryptoVault';
import { WelcomeSetupModal } from './components/WelcomeSetupModal';
import {
  DEFAULT_26_SALARY_RULE,
  DEFAULT_SALARY_RULE_STORAGE_KEY,
  SAL_LOAN_DEFAULT_EMI_KEY,
  STORAGE_KEY,
  THEME_KEY,
  applySalaryRuleToSalMap,
  buildLedgerStatementText,
  calculateMonthSummary,
  formatTimeShort,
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
  normalizeMobileNumber,
  pruneDaysBeforeDate,
  pruneMoneyBeforeYM,
  pruneSalBeforeYM,
  resolveEffectivePermissions,
  sanitizeSalaryRule,
  saveDefaultSalaryRule,
  saveRootAsync,
} from './utils/hazri';
import { deleteMediaBlob } from './utils/mediaStore';
import {
  addShopStaff,
  createShopWorkspace,
  deleteInAppShare,
  deleteShopRequest,
  deleteShopStaff,
  deleteShopWorkspace,
  deleteShopkeeperData,
  ensureUserDoc,
  joinShopByCode,
  leaveShopWorkspace,
  loadActiveShopContext,
  loadUserShops,
  lockShopDate,
  regenerateShopJoinCode,
  renameShopBranch,
  reviewShopRequest,
  saveOwnerStaffPatch,
  saveStaffDirectoryProfile,
  saveStaffSelfAttendance,
  saveStaffSelfData,
  saveStaffSelfProfile,
  sendInAppShare,
  setMemberRole,
  submitShopRequest,
  subscribeShopWorkspace,
  switchActiveShop,
  toggleFollowTeammate,
  updateManagerPermissions,
  updatePendingPunchOut,
  updateShopCloseTime,
  updateShopOwnerPhone,
} from './utils/shopService';
import {
  buildMismatchResolutionPatch,
  buildStaffEffectiveAccount,
  computeAccountMismatches,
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
  const [showWelcome, setShowWelcome] = useState<boolean>(() => {
    try {
      return !localStorage.getItem(STORAGE_KEY);
    } catch {
      return false;
    }
  });
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [mobileTab, setMobileTab] = useState<MobileTab>('calendar');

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
  const [upToDate, setUpToDate] = useState<string>(initialToday.key);
  const [resumeTick, setResumeTick] = useState<number>(0);

  const resetToCurrentMonth = useCallback(() => {
    const live = getLiveToday();
    setTodayKey(live.key);
    setYear(live.y);
    setMonthIndex(live.m);
    setUpToDate(live.key);
    setSelectedDateKey(null);
  }, [getLiveToday]);

  const handleJumpToMonthYear = useCallback(
    (nextYear: number, nextMonthIndex: number) => {
      const targetDays = new Date(nextYear, nextMonthIndex + 1, 0).getDate();
      const targetStart = makeDateKey(nextYear, nextMonthIndex, 1);
      const targetEnd = makeDateKey(nextYear, nextMonthIndex, targetDays);
      const nextUpTo =
        todayKey >= targetStart && todayKey <= targetEnd ? todayKey : targetEnd;
      setYear(nextYear);
      setMonthIndex(nextMonthIndex);
      setUpToDate(nextUpTo);
    },
    [todayKey]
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
        setUpToDate(nextDateKey);
        return;
      }
    }
    setUpToDate(nextDateKey);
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

  const [unlockedIds, setUnlockedIds] = useState<Record<string, boolean>>({});
  const [sessionMasterKeys, setSessionMasterKeys] = useState<
    Record<string, Uint8Array>
  >({});
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [accountModal, setAccountModal] = useState<{
    open: boolean;
    mode: 'list' | 'add' | 'edit';
  }>({ open: false, mode: 'list' });
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [storyComposerOpen, setStoryComposerOpen] = useState(false);
  const [storyComposerMode, setStoryComposerMode] =
    useState<StoryMediaType>('photo');
  const [storyViewerAccountId, setStoryViewerAccountId] = useState<
    string | null
  >(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [ledgerShareOpen, setLedgerShareOpen] = useState(false);
  const [shopTeamOpen, setShopTeamOpen] = useState(false);
  const [cloudDemoOpen, setCloudDemoOpen] = useState(false);
  const [loanModalOpen, setLoanModalOpen] = useState(false);
  const [shopTeamInitialTab, setShopTeamInitialTab] = useState<
    'team' | 'share'
  >('team');
  const [recoveryNotice, setRecoveryNotice] = useState<{
    accountName: string;
    key: string;
  } | null>(null);
  const [, setViewedStoryIds] = useState<Record<string, boolean>>({});

  // Multi-user Shop Cloud State (Firebase Auth + Firestore RBAC)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [shop, setShop] = useState<ShopDoc | null>(null);
  const [member, setMember] = useState<ShopMemberDoc | null>(null);
  const [userShops, setUserShops] = useState<UserShopSummary[]>([]);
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
  const [staffPreviewMode, setStaffPreviewMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('meri_hazri_ui_mode');
      if (saved === 'owner') return false;
      if (saved === 'staff') return true;
    } catch {
      // ignore
    }
    return true;
  });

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

      setRoot({
        ...loaded,
        accts: migratedAccts,
        defaultSalaryRule: resolvedDefault,
      });
      setHydrated(true);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist encrypted root state to localStorage
  useEffect(() => {
    if (!hydrated) return;
    void saveRootAsync(root, sessionMasterKeys);
  }, [root, hydrated, sessionMasterKeys]);

  // Auto-lock E2EE accounts with autoLock enabled when leaving tab/app
  useEffect(() => {
    const handleVisibility = () => {
      if (!document.hidden) return;
      const autoLockIds = root.accts
        .filter((a) => a.e2ee?.enabled && a.e2ee.autoLock && unlockedIds[a.id])
        .map((a) => a.id);
      if (autoLockIds.length === 0) return;

      void (async () => {
        const updatedAccts = await Promise.all(
          root.accts.map(async (a) => {
            if (!autoLockIds.includes(a.id)) return a;
            const mk = sessionMasterKeys[a.id];
            const reenc = mk ? await reencryptAccountVault(a, mk) : a;
            return stripPrivateFields(reenc);
          })
        );
        setRoot((prev) => ({ ...prev, accts: updatedAccts }));
        setSessionMasterKeys((prev) => {
          const next = { ...prev };
          autoLockIds.forEach((id) => delete next[id]);
          return next;
        });
        setUnlockedIds((prev) => {
          const next = { ...prev };
          autoLockIds.forEach((id) => delete next[id]);
          return next;
        });
      })();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibility);
  }, [root.accts, unlockedIds, sessionMasterKeys]);

  // Firebase Auth listener + load active shop workspace (strictly clears prior user state on switch)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthLoading(false);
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
        return;
      }

      void (async () => {
        try {
          const { activeShopId, shopIds } = await ensureUserDoc(user);
          const shopsList = await loadUserShops(user, shopIds);
          setUserShops(shopsList);
          if (activeShopId) {
            const ctx = await loadActiveShopContext(user, activeShopId);
            if (ctx) {
              setShop(ctx.shop);
              setMember(ctx.member);
              setSelectedCloudStaffId(ctx.member.staffId || '');
            }
          }
        } catch (err) {
          console.error('Failed loading user shop context:', err);
        }
      })();
    });
    return () => unsub();
  }, []);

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
    return root.accts.length > 1 ? 'shopkeeper' : 'staff';
  }, [isCloudActive, isCloudStaff, root.userType, root.accts.length]);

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

  const activeAccounts = useMemo<Account[]>(() => {
    if (isCloudActive) {
      if (shopAccounts.length > 0) return shopAccounts;
      return [
        {
          id: member?.staffId || 'cloud_loading',
          name: member?.displayName || firebaseUser?.displayName || 'Staff',
          days: {},
          selfDays: {},
          money: [],
          sal: {},
          stories: [],
        },
      ];
    }
    if (effectiveUserType === 'staff') {
      const single = root.accts.find((a) => a.id === root.cur) || root.accts[0];
      return single ? [single] : root.accts;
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
    root.accts,
    root.cur,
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

  const canCreateNewAccount = isCloudActive
    ? !isCloudStaff && effectivePermissions.canManageStaff
    : effectiveUserType === 'shopkeeper';

  const currentAccountIndex = useMemo(() => {
    const idx = activeAccounts.findIndex((a) => a.id === currentAccount.id);
    return idx >= 0 ? idx : 0;
  }, [activeAccounts, currentAccount.id]);

  // Month boundaries and clamped upToDate
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const monthStart = makeDateKey(year, monthIndex, 1);
  const monthEnd = makeDateKey(year, monthIndex, daysInMonth);

  useEffect(() => {
    if (upToDate < monthStart || upToDate > monthEnd) {
      const nextDefault =
        todayKey >= monthStart && todayKey <= monthEnd ? todayKey : monthEnd;
      setUpToDate(nextDefault);
    }
  }, [year, monthIndex, monthStart, monthEnd, todayKey, upToDate]);

  const effectiveUpToDate =
    upToDate >= monthStart && upToDate <= monthEnd
      ? upToDate
      : todayKey >= monthStart && todayKey <= monthEnd
        ? todayKey
        : monthEnd;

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

  const calculation = useMemo(
    () =>
      calculateMonthSummary(
        displayAccount,
        year,
        monthIndex,
        effectiveUpToDate,
        todayKey,
        defaultSalaryRule
      ),
    [
      displayAccount,
      year,
      monthIndex,
      effectiveUpToDate,
      todayKey,
      defaultSalaryRule,
    ]
  );

  const isLocked =
    !isCloudActive &&
    Boolean(
      (currentAccount.e2ee?.enabled || currentAccount.pin) &&
        !unlockedIds[currentAccount.id]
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

  const handleSaveDayStatus = (
    dateKey: string,
    status: AttendanceStatus,
    note: string,
    advance: number,
    payment: number,
    advNote?: string,
    payNote?: string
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
          [dateKey]: {
            ...prevSelf,
            s: status,
            n: note,
          },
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
          [dateKey]: {
            ...prevDay,
            s: status,
            n: note,
          },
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
        [dateKey]: { ...acct.days[dateKey], s: status, n: note },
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
    payNote?: string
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
        const existing = currentAccount.selfDays?.[dateKey];
        const nextSelfDays = { ...(currentAccount.selfDays || {}) };
        if (existing?.s || note) {
          nextSelfDays[dateKey] = {
            ...existing,
            s: existing?.s || '',
            n: note,
          };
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
      if (existing?.s || note) {
        nextDays[dateKey] = { ...existing, s: existing?.s || '', n: note };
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
      if (existing?.s || note) {
        nextDays[dateKey] = { ...existing, s: existing?.s || '', n: note };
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
        void saveStaffSelfData(shop.shopId, currentAccount.id, {
          selfMoney: nextSelfMoney,
        });
        setSelectedDateKey(null);
        return;
      }
      if (!effectivePermissions.canManageMoney) return;
      const nextMoney = currentAccount.money.filter(
        (m) => !(m.d === dateKey && isRegularMoneyEntry(m))
      );
      void saveOwnerStaffPatch(shop.shopId, currentAccount.id, {
        money: nextMoney,
      });
      setSelectedDateKey(null);
      return;
    }

    updateCurrentAccount((acct) => ({
      ...acct,
      money: acct.money.filter(
        (m) => !(m.d === dateKey && isRegularMoneyEntry(m))
      ),
    }));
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

  const handleUpdateStaffProfile = (patch: { name?: string; ph?: string }) => {
    if (isCloudActive && shop) {
      if (isCloudStaff) {
        if (!firebaseUser) return;
        void saveStaffSelfProfile(
          shop.shopId,
          currentAccount.id,
          firebaseUser.uid,
          patch
        );
        return;
      }
      const nextName = patch.name ?? currentAccount.name;
      const nextPh = patch.ph ?? (currentAccount.ph || '');
      void saveOwnerStaffPatch(
        shop.shopId,
        currentAccount.id,
        { name: nextName, ph: nextPh },
        { name: nextName }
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
    options?: { setAsDefault?: boolean }
  ) => {
    if (isCloudStaff || (isCloudActive && !effectivePermissions.canEditSalary)) {
      return;
    }
    const cleanRule = sanitizeSalaryRule(rule, defaultSalaryRule);
    const savedDefault = options?.setAsDefault
      ? saveDefaultSalaryRule(cleanRule)
      : null;
    if (savedDefault) {
      setDefaultSalaryRule(savedDefault);
    }
    if (isCloudActive && shop) {
      if (savedDefault) {
        setRoot((prev) => ({
          ...prev,
          defaultSalaryRule: savedDefault,
        }));
      }
      const nextSal = applySalaryRuleToSalMap(currentAccount.sal, cleanRule);
      void saveOwnerStaffPatch(shop.shopId, currentAccount.id, {
        sal: nextSal,
      });
      return;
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
    if (isCloudActive) {
      setSelectedCloudStaffId(id);
      setUpToDate(todayKey);
      return;
    }
    if (id === root.cur) return;
    setRoot((prev) => ({ ...prev, cur: id }));
    setUpToDate(todayKey);
  };

  const handleLockAccountNow = async (accountId: string) => {
    if (isCloudActive) return;
    const target = root.accts.find((a) => a.id === accountId);
    if (!target || (!target.e2ee?.enabled && !target.pin)) return;
    const mk = sessionMasterKeys[accountId];
    const reencrypted =
      target.e2ee?.enabled && mk
        ? await reencryptAccountVault(target, mk)
        : target;
    setRoot((prev) => ({
      ...prev,
      accts: prev.accts.map((a) =>
        a.id === accountId ? stripPrivateFields(reencrypted) : a
      ),
    }));
    setSessionMasterKeys((prev) => {
      const next = { ...prev };
      delete next[accountId];
      return next;
    });
    setUnlockedIds((prev) => {
      const next = { ...prev };
      delete next[accountId];
      return next;
    });
  };

  const handleChangeUserType = (nextType: UserAccountType) => {
    if (isCloudActive) return;
    if (nextType === 'shopkeeper') {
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
        const existingShops = prev.shops && prev.shops.length > 0 ? prev.shops : null;
        if (existingShops) {
          return {
            ...prev,
            userType: 'shopkeeper',
            activeShopId: prev.activeShopId || existingShops[0].id,
          };
        }
        const shopId = 'shop_1';
        const ownerAcct =
          prev.accts.find((a) => a.id === prev.cur) || prev.accts[0];
        const newShop: LocalShop = {
          id: shopId,
          name: savedWorkplace || 'My Shop',
          ownerPhone: normalizeMobileNumber(ownerAcct?.ph) || ownerAcct?.ph || '',
          ownerAccountId: ownerAcct?.id || 'a1',
        };
        return {
          ...prev,
          userType: 'shopkeeper',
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
      setRoot((prev) => ({
        ...prev,
        userType: 'staff',
      }));
    }
  };

  const handleSwitchLocalShop = (shopId: string) => {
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
    setUpToDate(todayKey);
  };

  const handleCreateLocalShop = ({
    shopName,
    ownerName,
    ownerPhone,
  }: {
    shopName: string;
    ownerName: string;
    ownerPhone: string;
  }) => {
    const newShopId = `shop_${Date.now()}`;
    const newOwnerId = `a_${Date.now()}`;
    const cleanPhone = normalizeMobileNumber(ownerPhone);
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
      sal: {},
      stories: [],
      shopId: newShopId,
      roleLabel: 'owner',
    };
    const newShop: LocalShop = {
      id: newShopId,
      name: shopName.trim(),
      ownerPhone: cleanPhone,
      ownerAccountId: newOwnerId,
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
    setUnlockedIds((prev) => ({ ...prev, [newOwnerId]: true }));
    setUpToDate(todayKey);
  };

  const handleSaveAccount = async (
    mode: 'add' | 'edit',
    payload: {
      id?: string;
      name: string;
      ph: string;
      em: string;
      photo: string;
      emo: string;
      passcode?: string;
      ownerPhone?: string;
    }
  ) => {
    if (isCloudActive && shop) {
      if (mode === 'add') {
        if (isCloudStaff || !effectivePermissions.canManageStaff) return;
        let workingShop = shop;
        const cleanOwnerPh = normalizeMobileNumber(
          payload.ownerPhone || shop.ownerPhone
        );
        if (
          cloudRole === 'owner' &&
          firebaseUser &&
          isValidMobileNumber(cleanOwnerPh) &&
          cleanOwnerPh !== normalizeMobileNumber(shop.ownerPhone)
        ) {
          const savedOwnerPh = await updateShopOwnerPhone(
            shop.shopId,
            firebaseUser.uid,
            cleanOwnerPh
          );
          workingShop = { ...shop, ownerPhone: savedOwnerPh };
          setShop(workingShop);
          setUserShops((prev) =>
            prev.map((item) =>
              item.shop.shopId === shop.shopId
                ? { ...item, shop: { ...item.shop, ownerPhone: savedOwnerPh } }
                : item
            )
          );
        }
        const createdId = await addShopStaff(workingShop, {
          ...payload,
          initialSalaryRule: defaultSalaryRule,
        });
        setSelectedCloudStaffId(createdId);
        setUpToDate(todayKey);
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
          await saveOwnerStaffPatch(
            shop.shopId,
            payload.id,
            { name: payload.name, ph: payload.ph, em: payload.em },
            { name: payload.name, photo: payload.photo, emo: payload.emo }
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
      const cleanOwnerPh = normalizeMobileNumber(
        payload.ownerPhone || activeOwnerPhone
      );
      const cleanStaffPh = normalizeMobileNumber(payload.ph);
      if (!isValidMobileNumber(cleanOwnerPh)) {
        throw new Error(
          "Please enter the shop owner's 10-digit mobile number before adding staff"
        );
      }
      if (!isValidMobileNumber(cleanStaffPh)) {
        throw new Error(
          "A valid 10-digit mobile number is required to add a staff member"
        );
      }

      const targetShopId = activeLocalShop?.id || 'shop_1';
      const newId = `a${Date.now()}`;
      const baseAcct: Account = {
        id: newId,
        name: payload.name,
        ph: cleanStaffPh,
        em: payload.em,
        photo: payload.photo,
        emo: payload.emo,
        pin: '',
        days: {},
        money: [],
        sal: {},
        stories: [],
        shopId: targetShopId,
        roleLabel: 'staff',
        phoneVerified: true,
      };

      const applyLocalStaffAdd = (createdAcct: Account) => {
        setRoot((prev) => {
          const shopsBase =
            prev.shops && prev.shops.length > 0 ? prev.shops : localShops;
          const nextShops = shopsBase.map((s) =>
            s.id === targetShopId ? { ...s, ownerPhone: cleanOwnerPh } : s
          );
          const ownerAcctId = nextShops.find(
            (s) => s.id === targetShopId
          )?.ownerAccountId;
          const nextAccts = prev.accts.map((a) =>
            a.id === ownerAcctId
              ? { ...a, ph: cleanOwnerPh, roleLabel: 'owner' as const, shopId: targetShopId }
              : a
          );
          return {
            ...prev,
            userType: 'shopkeeper',
            activeShopId: targetShopId,
            shops: nextShops,
            cur: newId,
            accts: [...nextAccts, createdAcct],
          };
        });
      };

      if (payload.passcode) {
        try {
          const {
            sealedAccount,
            masterKeyBytes,
            recoveryKeyFormatted,
          } = await sealAccountWithNewPasscode(
            baseAcct,
            payload.passcode,
            false
          );
          setSessionMasterKeys((prev) => ({
            ...prev,
            [newId]: masterKeyBytes,
          }));
          setUnlockedIds((prev) => ({ ...prev, [newId]: true }));
          applyLocalStaffAdd(sealedAccount);
          setRecoveryNotice({
            accountName: payload.name,
            key: recoveryKeyFormatted,
          });
          setUpToDate(todayKey);
          return;
        } catch {
          // fallback if WebCrypto fails
        }
      }

      applyLocalStaffAdd(baseAcct);
      setUnlockedIds((prev) => ({ ...prev, [newId]: true }));
      setUpToDate(todayKey);
    } else if (payload.id) {
      const target = root.accts.find((a) => a.id === payload.id);
      if (target && (target.e2ee?.enabled || target.pin) && !unlockedIds[target.id]) {
        return; // Cannot edit a locked account
      }
      const cleanPh = normalizeMobileNumber(payload.ph) || payload.ph.trim();
      setRoot((prev) => ({
        ...prev,
        shops: prev.shops?.map((s) =>
          s.ownerAccountId === payload.id ? { ...s, ownerPhone: cleanPh } : s
        ),
        accts: prev.accts.map((a) => {
          if (a.id !== payload.id) return a;
          return {
            ...a,
            name: payload.name,
            ph: cleanPh,
            em: payload.em,
            photo: payload.photo,
            emo: payload.emo,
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
    if (!target || target.roleLabel === 'owner') return;
    if ((target.e2ee?.enabled || target.pin) && !unlockedIds[id]) {
      setRoot((prev) => ({ ...prev, cur: id }));
      setAccountModal({ open: false, mode: 'list' });
      return;
    }
    target.stories?.forEach((s) => {
      if (s.mediaId) void deleteMediaBlob(s.mediaId);
    });
    setSessionMasterKeys((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setUnlockedIds((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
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

  const handleSwitchShopWorkspace = async (targetShopId: string) => {
    if (!firebaseUser || !targetShopId || targetShopId === shop?.shopId) return;
    const ctx = await switchActiveShop(firebaseUser, targetShopId);
    if (ctx) {
      setShopDirectory([]);
      setShopAccounts([]);
      setFollowedStaffIds(new Set());
      setShopShares([]);
      setShopMembers([]);
      setShopRequests([]);
      setShop(ctx.shop);
      setMember(ctx.member);
      setSelectedCloudStaffId(ctx.member.staffId || '');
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
    return root.accts.filter(
      (a) => !(a.e2ee?.enabled || a.pin) || unlockedIds[a.id]
    );
  }, [isCloudActive, shopDirectory, root.accts, unlockedIds]);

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
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <span>Unlocking Encrypted Vault…</span>
        </div>
      </div>
    );
  }

  const handleCompleteWelcome = ({
    userType,
    name,
    salary,
    workplace,
    phone,
    defaultSalaryRule: selectedRule,
  }: {
    userType: UserAccountType;
    name: string;
    salary: number;
    workplace: string;
    phone: string;
    defaultSalaryRule: SalaryRule;
  }) => {
    const savedRule = saveDefaultSalaryRule(selectedRule || DEFAULT_26_SALARY_RULE);
    setDefaultSalaryRule(savedRule);
    const trimmedName = name.trim();
    const cleanPhone = normalizeMobileNumber(phone);
    if (trimmedName) {
      const mKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
      setRoot((prev) => {
        const firstId = prev.accts[0]?.id || 'a1';
        const isShopkeeper = userType === 'shopkeeper';
        const initialShopId = 'shop_1';
        const nextShops: LocalShop[] | undefined = isShopkeeper
          ? [
              {
                id: initialShopId,
                name: workplace.trim() || 'My Shop',
                ownerPhone: cleanPhone,
                ownerAccountId: firstId,
              },
            ]
          : undefined;
        return {
          ...prev,
          userType,
          defaultSalaryRule: savedRule,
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
    }
    if (workplace.trim()) {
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
    setShowWelcome(false);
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
        onSelectStaff={(staffId) => {
          setSelectedCloudStaffId(staffId);
          setShopTeamOpen(false);
        }}
      />
    ) : null;

  return (
    <>
      {staffPreviewMode ? (
        <StaffBasedPreview
          account={displayAccount}
          year={year}
          monthIndex={monthIndex}
          todayKey={todayKey}
          upToDate={effectiveUpToDate}
          monthStart={monthStart}
          monthEnd={monthEnd}
          calculation={calculation}
          defaultSalaryRule={defaultSalaryRule}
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
          onOpenCloudDemo={() => setCloudDemoOpen(true)}
          onOpenLoanAccount={() => setLoanModalOpen(true)}
          onSaveDefaultLoanEmi={handleSaveDefaultLoanEmi}
          accountsCount={activeAccounts.length}
          firebaseUserEmail={firebaseUser?.email || ''}
          canCreateAccount={canCreateNewAccount}
          userType={effectiveUserType}
          activeShopName={
            isCloudActive ? shop?.name || '' : activeLocalShop?.name || ''
          }
          shopsCount={isCloudActive ? userShops.length : localShops.length}
          onChangeUserType={handleChangeUserType}
          onOpenAccountList={() => setAccountModal({ open: true, mode: 'list' })}
          onOpenCreateAccount={() => setAccountModal({ open: true, mode: 'add' })}
          onOpenEditProfile={() => setAccountModal({ open: true, mode: 'edit' })}
          accountIndex={currentAccountIndex}
          onOpenStoryComposer={(mode) => openStoryComposer(mode)}
          onOpenStoryViewer={() => setStoryViewerAccountId(currentAccount.id)}
          onOpenLegal={(tab) => setLegalTab(tab)}
          onOpenSecurity={
            !isCloudActive ? () => setSecurityModalOpen(true) : undefined
          }
          hasEncryptionEnabled={Boolean(
            currentAccount.e2ee?.enabled || currentAccount.pin
          )}
          dataLockBanner={dataLockBannerNode}
          accountMismatches={currentAccountMismatches}
          mismatchedDates={mismatchedDateSet}
          lockedDates={lockedDateSet}
          isStaffSystemLocked={isStaffSystemLocked}
          isTodayLockedForStaff={isTodayLockedForStaff}
          ownerPhone={activeOwnerPhone}
          onSendMismatchReview={isCloudStaff ? handleSendMismatchReview : undefined}
        />
      ) : (
        <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="border-b border-indigo-200/80 bg-indigo-50/90 dark:border-indigo-900/80 dark:bg-indigo-950/60">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3 px-4 py-1.5 text-xs">
          <span className="truncate font-medium text-indigo-950 dark:text-indigo-200">
            Classic Owner / Shop View
          </span>
          <button
            type="button"
            onClick={() => setUiMode(true)}
            className="min-h-[30px] shrink-0 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Switch to Staff View
          </button>
        </div>
      </div>
      {/* Mobile-Only Top Bar (Desktop mode off) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between gap-2 px-3">
          {/* Zone 1: Brand Wordmark */}
          <span className="font-display whitespace-nowrap shrink-0 text-base font-bold tracking-tight text-slate-900 dark:text-white">
            Attendance
          </span>

          {/* Zone 3: Top-Right Account Pill, Add Staff, Share/Download & Day/Night */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <div className="relative flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-1 py-0.5 sm:px-1.5 sm:py-1 dark:border-slate-700 dark:bg-slate-800">
              <Avatar
                account={currentAccount}
                index={currentAccountIndex}
                size="sm"
                showAddBadge
                onClick={() => setProfileMenuOpen((v) => !v)}
              />
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  handleAccountNameClick();
                }}
                className="inline-flex min-h-[30px] max-w-[68px] items-center gap-0.5 whitespace-nowrap rounded-lg px-1 py-1 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-200/60 sm:min-h-[32px] sm:max-w-[140px] sm:gap-1 sm:px-1.5 sm:text-sm dark:text-slate-100 dark:hover:bg-slate-700/60"
              >
                <span className="truncate">{currentAccount.name}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </button>

            {profileMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setProfileMenuOpen(false)}
                />
                <div
                  role="menu"
                  className="absolute top-12 right-0 z-50 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                >
                  {getLiveStories(currentAccount).length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setStoryViewerAccountId(currentAccount.id);
                      }}
                      className="mb-1 flex min-h-[44px] w-full items-center gap-3 rounded-xl bg-indigo-50 px-3 py-2 text-left text-sm font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-950"
                    >
                      <Eye className="h-4 w-4 shrink-0" />
                      <span className="flex-1">View Status / Reels</span>
                      <span className="font-mono-num text-xs">
                        {getLiveStories(currentAccount).length}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      openStoryComposer('photo');
                    }}
                    className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <ImagePlus className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>Post Photo Status</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      openStoryComposer('reel');
                    }}
                    className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <Clapperboard className="h-4 w-4 shrink-0 text-pink-600 dark:text-pink-400" />
                    <span>Post Video / Reel</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      openStoryComposer('text');
                    }}
                    className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <Type className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <span>Post Text Status</span>
                  </button>

                  <div className="mt-1.5 border-t border-slate-100 pt-1.5 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        openShopTeam('team');
                      }}
                      className="flex min-h-[42px] w-full items-center gap-3 rounded-xl bg-indigo-50/70 px-3 py-2 text-left text-sm font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-200 dark:hover:bg-indigo-950"
                    >
                      <Store className="h-4 w-4 shrink-0" />
                      <span className="flex-1 truncate">
                        {isCloudActive && shop
                          ? `${shop.name} (${cloudRole})`
                          : 'Shop Team & Privacy'}
                      </span>
                    </button>

                    {!isCloudActive && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            setSecurityModalOpen(true);
                          }}
                          className="mt-1 flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-emerald-700 transition-colors hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/60"
                        >
                          <ShieldCheck className="h-4 w-4 shrink-0" />
                          <span className="flex-1">
                            {currentAccount.e2ee?.enabled
                              ? 'E2EE Encryption Active'
                              : 'Enable Encryption Lock'}
                          </span>
                        </button>

                        {(currentAccount.e2ee?.enabled ||
                          currentAccount.pin) && (
                          <button
                            type="button"
                            onClick={() => {
                              setProfileMenuOpen(false);
                              void handleLockAccountNow(currentAccount.id);
                            }}
                            className="flex min-h-[40px] w-full items-center gap-3 rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <Lock className="h-3.5 w-3.5 shrink-0" />
                            <span>Lock Account Now</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  {storyViewerAccounts.some(
                    (a) =>
                      a.id !== currentAccount.id &&
                      getLiveStories(a).length > 0
                  ) && (
                    <div className="mt-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                      <div className="px-3 pb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Other Staff Statuses
                      </div>
                      <div className="flex flex-wrap gap-2 px-2 pb-1">
                        {storyViewerAccounts.map((acct, idx) => {
                          if (
                            acct.id === currentAccount.id ||
                            getLiveStories(acct).length === 0
                          ) {
                            return null;
                          }
                          return (
                            <button
                              key={acct.id}
                              type="button"
                              onClick={() => {
                                setProfileMenuOpen(false);
                                setStoryViewerAccountId(acct.id);
                              }}
                              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <Avatar account={acct} index={idx} size="sm" />
                              <span className="max-w-[80px] truncate">
                                {acct.name}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
            </div>

            {!isCloudActive && (
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  openShopTeam('team');
                }}
                aria-label="Create or join a shop"
                title="Shop Login / Create / Join"
                className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 text-indigo-700 transition-colors hover:bg-indigo-100 sm:h-10 sm:px-3 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-950"
              >
                <Store className="h-4 w-4 shrink-0" />
                <span className="text-xs font-semibold">
                  {firebaseUser ? 'My Shop' : 'Shop Login'}
                </span>
              </button>
            )}

            {isCloudStaff || (isCloudActive && !effectivePermissions.canManageStaff) ? (
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  openShopTeam('team');
                }}
                aria-label="Shop Team, Follow and Data Share"
                title="Shop Team / Follow / Share"
                className="inline-flex h-9 w-9 items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 transition-colors hover:bg-indigo-100 sm:h-10 sm:w-auto sm:px-3 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-950"
              >
                <Store className="h-4 w-4" />
                <span className="hidden sm:inline text-xs font-semibold">
                  Team / Share
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setAccountModal({ open: true, mode: 'add' });
                }}
                aria-label="Add new staff or account"
                title="Add Staff"
                className="inline-flex h-9 w-9 items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 sm:h-10 sm:w-auto sm:px-3 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <UserPlus className="h-4 w-4" />
                <span className="hidden sm:inline text-xs font-semibold">
                  Add Staff
                </span>
              </button>
            )}

            <AppShareDownloadButton />

            <button
              type="button"
              onClick={() =>
                setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
              }
              aria-label={
                theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
              }
              title={theme === 'dark' ? 'Day Mode' : 'Night Mode'}
              className="inline-flex h-9 w-9 items-center justify-center shrink-0 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 sm:h-10 sm:w-10 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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

      {/* Main Content (Mobile-only layout, Desktop mode off) */}
      <main className="mx-auto max-w-lg px-4 pt-4 pb-24">
        <PWAInstallBanner />
        {!isCloudActive && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-slate-900 dark:text-white">
                  100% Private Shop Account — Isolated &amp; Secure Data
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Other shopkeepers or staff can never view your shop name or records.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openShopTeam('team')}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
            >
              <Store className="h-3.5 w-3.5" />
              <span>
                {firebaseUser ? 'Open My Shop' : 'Create Shop / Join Staff'}
              </span>
            </button>
          </div>
        )}
        {/* Cloud Shop Banner (only when inside a multi-user Shop) */}
        {isCloudActive && shop && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs dark:border-indigo-900 dark:bg-indigo-950/40">
            <div className="flex flex-wrap items-center gap-2">
              <Store className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              {userShops.length > 1 ? (
                <select
                  aria-label="Select branch or shop"
                  value={shop.shopId}
                  onChange={(e) => {
                    void handleSwitchShopWorkspace(e.target.value);
                  }}
                  className="max-w-[200px] rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-indigo-800 dark:bg-slate-900 dark:text-white"
                >
                  {userShops.map((item) => (
                    <option key={item.shop.shopId} value={item.shop.shopId}>
                      {item.shop.name} ({item.role})
                    </option>
                  ))}
                </select>
              ) : (
                <span className="font-bold text-slate-900 dark:text-white">
                  {shop.name}
                </span>
              )}
              <span className="rounded bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700 dark:bg-slate-900 dark:text-indigo-300">
                {cloudRole}
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                {isCloudStaff
                  ? '· Private personal records only'
                  : `· ${activeAccounts.length} active staff account(s)`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openShopTeam('team')}
                className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300"
              >
                <Store className="h-3.5 w-3.5" />
                <span>
                  {userShops.length > 1
                    ? `Shops (${userShops.length})`
                    : 'Shop / Team'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => openShopTeam('share')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Send className="h-3.5 w-3.5" />
                <span>
                  Send In-App
                  {receivedSharesCount > 0 ? ` (${receivedSharesCount})` : ''}
                </span>
              </button>
            </div>
          </div>
        )}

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
                defaultSalaryRule={defaultSalaryRule}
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
                onChangeUpToDate={setUpToDate}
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
                defaultDate={effectiveUpToDate}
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

              <LoanEmiSection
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
                    ? '🔒 Loan / EMI entries are locked due to a data mismatch — reconcile with the owner'
                    : cloudRole === 'manager'
                      ? 'Advance and Loan management is disabled for this Manager — request permission from the owner.'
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
            </div>

            <div
              id="backup-section"
              className={mobileTab === 'backup' ? 'block' : 'hidden'}
            >
              <BackupCard
                rootState={root}
                sessionMasterKeys={sessionMasterKeys}
                onRestore={(restored) => {
                  const nextDefault = restored.defaultSalaryRule
                    ? saveDefaultSalaryRule(restored.defaultSalaryRule)
                    : defaultSalaryRule;
                  setDefaultSalaryRule(nextDefault);
                  setRoot({
                    ...restored,
                    defaultSalaryRule: nextDefault,
                  });
                  setUnlockedIds({});
                  setSessionMasterKeys({});
                  setUpToDate(todayKey);
                }}
              />
            </div>
          </div>
        </div>

        {/* Dedicated bottom horizontal banner ad slot */}
        <AdBanner variant="banner" format="horizontal" className="mt-4" />

        {/* Quiet Footer with About, Privacy Policy, Terms & Contact links */}
        <footer className="mt-6 border-t border-slate-200/80 pt-4 pb-2 text-center text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
            <button
              type="button"
              onClick={() => setLegalTab('about')}
              className="hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
            >
              About
            </button>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <button
              type="button"
              onClick={() => setLegalTab('privacy')}
              className="hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
            >
              Privacy Policy
            </button>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <button
              type="button"
              onClick={() => setLegalTab('terms')}
              className="hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
            >
              Terms of Use
            </button>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <button
              type="button"
              onClick={() => setLegalTab('contact')}
              className="hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
            >
              Contact
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
            Attendance — Workforce &amp; Payroll Ledger
          </p>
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
        isOpen={hydrated && showWelcome && !firebaseUser && !isCloudActive}
        onComplete={handleCompleteWelcome}
        onOpenShopLogin={() => {
          setShowWelcome(false);
          openShopTeam('team');
        }}
        onSkip={() => setShowWelcome(false)}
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
        unlockedIds={unlockedIds}
        cloudRole={cloudRole}
        canManageStaff={canCreateNewAccount}
        userType={effectiveUserType}
        localShops={localShops}
        activeShopId={activeLocalShop?.id || ''}
        activeShopName={
          isCloudActive ? shop?.name || '' : activeLocalShop?.name || ''
        }
        ownerPhone={activeOwnerPhone}
        onClose={() => setAccountModal((s) => ({ ...s, open: false }))}
        onSelectAccount={handleSelectAccount}
        onSaveAccount={handleSaveAccount}
        onDeleteAccount={handleDeleteAccount}
        onSwitchLocalShop={handleSwitchLocalShop}
        onCreateLocalShop={handleCreateLocalShop}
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
        onOpenSecurity={() => setSecurityModalOpen(true)}
        onOpenShopTeam={() => openShopTeam('team')}
      />

      <ShopTeamModal
        isOpen={shopTeamOpen}
        initialTab={shopTeamInitialTab}
        firebaseUser={firebaseUser}
        authLoading={authLoading}
        shop={shop}
        member={member}
        userShops={userShops}
        accounts={activeAccounts}
        userType={effectiveUserType}
        defaultPhone={activeOwnerPhone || currentAccount.ph || ''}
        effectivePermissions={effectivePermissions}
        directory={shopDirectory}
        followedStaffIds={followedStaffIds}
        shares={shopShares}
        members={shopMembers}
        currentAccount={currentAccount}
        defaultShareTitle={`${currentAccount.name} — Attendance & Ledger Report`}
        defaultShareText={defaultCloudShareText}
        onClose={() => setShopTeamOpen(false)}
        onGoogleLogin={async () => {
          await signInWithPopup(auth, googleProvider);
        }}
        onGoogleLogout={async () => {
          await signOut(auth);
        }}
        onCreateShop={async (shopName, syncLocal, ownerPhone) => {
          if (!firebaseUser) return;
          const ownerSeed: Account = {
            id: 'a1',
            name:
              firebaseUser.displayName || currentAccount.name || 'Shop Owner',
            ph: ownerPhone,
            em: firebaseUser.email || '',
            photo: currentAccount.photo || '',
            emo: currentAccount.emo || '',
            days: {},
            money: [],
            sal: {},
            stories: [],
          };
          const seedList = syncLocal ? activeAccounts : [ownerSeed];
          const res = await createShopWorkspace(
            firebaseUser,
            shopName,
            seedList,
            ownerPhone
          );
          setShopDirectory([]);
          setShopAccounts([]);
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
        }}
        onJoinShop={async (code, staffPhone) => {
          if (!firebaseUser) return;
          const res = await joinShopByCode(
            firebaseUser,
            code,
            staffPhone,
            currentAccount.name
          );
          setShopDirectory([]);
          setShopAccounts([]);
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
        }}
        onUpdateOwnerPhone={async (ownerPhone) => {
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
        }}
        onSwitchShop={handleSwitchShopWorkspace}
        onRenameShop={async (nextName) => {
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
        }}
        onRegenerateJoinCode={async () => {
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
        }}
        onLeaveShopView={async () => {
          if (!firebaseUser) return;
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
        }}
        onDeleteShop={async (targetShop) => {
          if (!firebaseUser) return;
          // Detach live workspace listeners before deleting parent shop doc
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

          await deleteShopWorkspace(firebaseUser, targetShop);

          const { activeShopId, shopIds } = await ensureUserDoc(firebaseUser);
          const refreshedShops = await loadUserShops(firebaseUser, shopIds);
          setUserShops(refreshedShops);
          if (activeShopId) {
            const nextCtx = await loadActiveShopContext(
              firebaseUser,
              activeShopId
            );
            if (nextCtx) {
              setShop(nextCtx.shop);
              setMember(nextCtx.member);
              setSelectedCloudStaffId(nextCtx.member.staffId || '');
            }
          }
        }}
        onDeleteShopkeeperAccount={async () => {
          if (!firebaseUser) return;
          // Detach live workspace listeners first so no PERMISSION_DENIED fires mid-delete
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
        }}
        onToggleFollow={async (card) => {
          if (!firebaseUser || !shop) return;
          const currentlyFollowing = followedStaffIds.has(card.staffId);
          await toggleFollowTeammate(
            shop,
            firebaseUser.uid,
            card,
            currentlyFollowing
          );
        }}
        onSendShare={async (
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
        }}
        onDeleteShare={async (shareId) => {
          if (!shop) return;
          await deleteInAppShare(shop.shopId, shareId);
        }}
        onOpenAddStaff={() => setAccountModal({ open: true, mode: 'add' })}
        onDeleteStaff={async (staffId) => {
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
        }}
        onToggleManagerRole={async (targetMember, nextRole) => {
          if (!shop || !firebaseUser) return;
          await setMemberRole(shop, targetMember, nextRole);
          const refreshed = await loadActiveShopContext(
            firebaseUser,
            shop.shopId
          );
          if (refreshed) {
            setShop(refreshed.shop);
          }
        }}
        onUpdateManagerPermissions={async (targetMember, permissions) => {
          if (!shop) return;
          await updateManagerPermissions(
            shop.shopId,
            targetMember.uid,
            permissions
          );
        }}
        onOpenStoryViewer={(accountId) => setStoryViewerAccountId(accountId)}
        dataLockPanel={ownerDataLockPanel}
      />

      <CloudShopDemoModal
        isOpen={cloudDemoOpen}
        onClose={() => setCloudDemoOpen(false)}
        onStartRealGoogleLogin={() => openShopTeam('team')}
      />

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
            ? '🔒 Loan / EMI entries are locked due to a data mismatch — reconcile with the owner'
            : cloudRole === 'manager'
              ? 'Advance and Loan management is disabled for this Manager — request permission from the owner.'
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

      <SecurityModal
        isOpen={securityModalOpen}
        account={currentAccount}
        masterKeyBytes={sessionMasterKeys[currentAccount.id]}
        onClose={() => setSecurityModalOpen(false)}
        onUpdateSealedAccount={(updatedAcct, newMk) => {
          setRoot((prev) => ({
            ...prev,
            accts: prev.accts.map((a) =>
              a.id === updatedAcct.id ? updatedAcct : a
            ),
          }));
          if (newMk) {
            setSessionMasterKeys((prev) => ({
              ...prev,
              [updatedAcct.id]: newMk,
            }));
            setUnlockedIds((prev) => ({ ...prev, [updatedAcct.id]: true }));
          } else {
            setSessionMasterKeys((prev) => {
              const next = { ...prev };
              delete next[updatedAcct.id];
              return next;
            });
          }
        }}
        onLockNow={(id) => {
          void handleLockAccountNow(id);
        }}
      />

      {recoveryNotice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setRecoveryNotice(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
              <h3 className="font-display text-base font-bold">
                {recoveryNotice.accountName} — Encryption Enabled
              </h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              This is your <strong>64-character Recovery Key</strong>. If you ever forget your passcode, this is the only way to unlock your data. Copy and store it somewhere safe:
            </p>
            <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50 p-3 font-mono text-xs font-semibold text-indigo-950 break-all dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-100">
              {recoveryNotice.key}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard
                    ?.writeText(recoveryNotice.key)
                    .catch(() => {});
                }}
                className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                Copy Key
              </button>
              <button
                type="button"
                onClick={() => setRecoveryNotice(null)}
                className="min-h-[42px] rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                I Saved It
              </button>
            </div>
          </div>
        </div>
      )}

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

      {hydrated && isLocked && (
        <PinLockScreen
          accounts={root.accts}
          currentAccount={currentAccount}
          onUnlock={(id, decryptedAcct, mk, upgradedRecoveryKey) => {
            setRoot((prev) => ({
              ...prev,
              accts: prev.accts.map((a) => (a.id === id ? decryptedAcct : a)),
            }));
            if (mk) {
              setSessionMasterKeys((prev) => ({ ...prev, [id]: mk }));
            }
            setUnlockedIds((prev) => ({ ...prev, [id]: true }));
            if (upgradedRecoveryKey) {
              setRecoveryNotice({
                accountName: decryptedAcct.name,
                key: upgradedRecoveryKey,
              });
            }
          }}
          onSwitchAccount={handleSelectAccount}
          onCreateNewAccount={() =>
            setAccountModal({ open: true, mode: 'add' })
          }
        />
      )}

      <LegalInfoModal
        activeTab={legalTab}
        onChangeTab={setLegalTab}
        onClose={() => setLegalTab(null)}
      />

      <OfflineIndicator />
      <PWAUpdateToast />
    </>
  );
}
