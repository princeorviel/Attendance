import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Copy,
  Crown,
  Eye,
  ExternalLink,
  LogIn,
  LogOut,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  Account,
  ManagerPermissions,
  SalaryRule,
  ShopDoc,
  ShopMemberDoc,
  ShopShareDoc,
  ShopTradeType,
  StaffDirectoryCard,
  UserAccountType,
  UserShopSummary,
} from '../types';
import {
  DEFAULT_26_SALARY_RULE,
  DEFAULT_MANAGER_PERMISSIONS,
  formatSalaryRuleLabel,
  getAccountColorHue,
  isValidMobileNumber,
  normalizeMobileNumber,
} from '../utils/hazri';
import { SHOP_TRADE_TYPE_OPTIONS } from '../utils/businessCatalog';
import { getPublicAppUrl } from '../utils/appUrl';
import { ShopSalaryRuleModal } from './ShopSalaryRuleModal';
import {
  FLOATING_INPUT_CLASS,
  FloatingFieldPill,
  FloatingHeaderRow,
  FloatingPopupOverlay,
  FloatingPrimaryCta,
  FloatingSecondaryPill,
} from './FloatingGlassPrimitives';

interface ShopTeamModalProps {
  isOpen: boolean;
  embedded?: boolean;
  initialTab?: 'team' | 'share';
  firebaseUser: User | null;
  authLoading: boolean;
  shop: ShopDoc | null;
  member: ShopMemberDoc | null;
  userShops: UserShopSummary[];
  accounts?: Account[];
  userType?: UserAccountType;
  defaultShopName?: string;
  defaultPhone?: string;
  effectivePermissions: ManagerPermissions;
  directory: StaffDirectoryCard[];
  followedStaffIds: Set<string>;
  shares: ShopShareDoc[];
  members: ShopMemberDoc[];
  currentAccount: Account;
  defaultShareTitle: string;
  defaultShareText: string;
  onClose: () => void;
  onGoogleLogin: () => Promise<void>;
  onGoogleLogout: () => Promise<void>;
  onCreateShop: (
    shopName: string,
    syncLocal: boolean,
    ownerPhone: string,
    defaultSalaryRule?: SalaryRule,
    tradeType?: ShopTradeType
  ) => Promise<void>;
  onJoinShop: (code: string, staffPhone: string) => Promise<void>;
  onUpdateOwnerPhone?: (ownerPhone: string) => Promise<void>;
  onSwitchShop: (shopId: string) => Promise<void>;
  onRenameShop: (nextName: string) => Promise<void>;
  onRegenerateJoinCode: () => Promise<void>;
  onLeaveShopView: () => Promise<void>;
  onDeleteShop: (shop: ShopDoc) => Promise<void>;
  onDeleteShopkeeperAccount: () => Promise<void>;
  onToggleFollow: (card: StaffDirectoryCard) => Promise<void>;
  onSendShare: (
    recipientUid: string,
    recipientName: string,
    title: string,
    summaryText: string,
    options?: {
      recipientEmail?: string;
      recipientStaffId?: string;
    }
  ) => Promise<void>;
  onDeleteShare: (shareId: string) => Promise<void>;
  onOpenAddStaff: () => void;
  onDeleteStaff: (staffId: string) => Promise<void>;
  onToggleManagerRole: (
    targetMember: ShopMemberDoc,
    nextRole: 'manager' | 'staff'
  ) => Promise<void>;
  onUpdateManagerPermissions: (
    targetMember: ShopMemberDoc,
    permissions: ManagerPermissions
  ) => Promise<void>;
  onOpenStoryViewer: (accountId: string) => void;
  dataLockPanel?: React.ReactNode;
}

export const ShopTeamModal: React.FC<ShopTeamModalProps> = ({
  isOpen,
  embedded = false,
  initialTab = 'team',
  firebaseUser,
  authLoading,
  shop,
  member,
  userShops,
  accounts = [],
  userType = 'staff',
  defaultShopName = '',
  defaultPhone = '',
  effectivePermissions,
  directory,
  followedStaffIds,
  shares,
  members,
  currentAccount,
  defaultShareTitle,
  defaultShareText,
  onClose,
  onGoogleLogin,
  onGoogleLogout,
  onCreateShop,
  onJoinShop,
  onUpdateOwnerPhone,
  onSwitchShop,
  onRenameShop,
  onRegenerateJoinCode,
  onLeaveShopView,
  onDeleteShop,
  onDeleteShopkeeperAccount,
  onToggleFollow,
  onSendShare,
  onDeleteShare,
  onOpenAddStaff,
  onDeleteStaff,
  onToggleManagerRole,
  onUpdateManagerPermissions,
  onOpenStoryViewer,
  dataLockPanel,
}) => {
  const [tab, setTab] = useState<'team' | 'share'>(initialTab);
  const [setupTab, setSetupTab] = useState<'create' | 'join'>(
    userType === 'staff' ? 'join' : 'create'
  );
  const [showCreateJoin, setShowCreateJoin] = useState(false);
  const [editingBranchName, setEditingBranchName] = useState(false);
  const [branchNameDraft, setBranchNameDraft] = useState('');
  const [editingOwnerPhone, setEditingOwnerPhone] = useState(false);
  const [ownerPhoneDraft, setOwnerPhoneDraft] = useState('');
  const [expandedPermUid, setExpandedPermUid] = useState('');
  const [shopNameInput, setShopNameInput] = useState('');
  const [createOwnerPhone, setCreateOwnerPhone] = useState('');
  const [createTradeType, setCreateTradeType] =
    useState<ShopTradeType>('retailer');
  const [createSalaryRule, setCreateSalaryRule] = useState<SalaryRule>(
    DEFAULT_26_SALARY_RULE
  );
  const [createRuleModalOpen, setCreateRuleModalOpen] = useState(false);
  const [syncLocal, setSyncLocal] = useState(true);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joinStaffPhone, setJoinStaffPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [confirmDeleteMode, setConfirmDeleteMode] = useState<
    null | 'shop' | 'account'
  >(null);
  const confirmBannerRef = useRef<HTMLDivElement | null>(null);

  // Share form state (keyed by staffId so both linkedUid and email-invited staff work)
  const [recipientStaffId, setRecipientStaffId] = useState('');
  const [shareTitle, setShareTitle] = useState(defaultShareTitle);
  const [shareBody, setShareBody] = useState(defaultShareText);

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab);
    setSetupTab(userType === 'staff' ? 'join' : 'create');
    setShowCreateJoin(false);
    setEditingBranchName(false);
    setEditingOwnerPhone(false);
    setExpandedPermUid('');
    setConfirmDeleteMode(null);
    setErrorMsg('');
    setStatusMsg('');
    setShareTitle(defaultShareTitle);
    setShareBody(defaultShareText);
    const seedPh = normalizeMobileNumber(defaultPhone || currentAccount.ph || '');
    setShopNameInput(defaultShopName.trim());
    setCreateOwnerPhone(seedPh);
    setCreateTradeType('retailer');
    setCreateSalaryRule(DEFAULT_26_SALARY_RULE);
    setCreateRuleModalOpen(false);
    setJoinStaffPhone(seedPh);
    setOwnerPhoneDraft(normalizeMobileNumber(shop?.ownerPhone || seedPh));
  }, [
    isOpen,
    initialTab,
    userType,
    defaultShareTitle,
    defaultShareText,
    defaultShopName,
    defaultPhone,
    currentAccount.ph,
    shop?.ownerPhone,
  ]);

  useEffect(() => {
    if (confirmDeleteMode && confirmBannerRef.current) {
      confirmBannerRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [confirmDeleteMode]);

  if (!isOpen) return null;

  const isOwner = member?.role === 'owner';
  const isOwnerOrManager =
    member?.role === 'owner' || member?.role === 'manager';

  const accountEmailByStaffId = new Map<string, string>();
  const accountPhoneByStaffId = new Map<string, string>();
  accounts.forEach((a) => {
    const email = (a.linkedEmail || a.em || '').trim().toLowerCase();
    if (email) accountEmailByStaffId.set(a.id, email);
    const ph = normalizeMobileNumber(a.ph);
    if (ph) accountPhoneByStaffId.set(a.id, ph);
  });

  const shareRecipients = directory
    .filter((d) => {
      const isSelf =
        (d.linkedUid && d.linkedUid === firebaseUser?.uid) ||
        d.staffId === member?.staffId;
      if (isSelf) return false;
      const email = accountEmailByStaffId.get(d.staffId) || '';
      return Boolean(d.linkedUid || email);
    })
    .map((d) => ({
      ...d,
      email: accountEmailByStaffId.get(d.staffId) || '',
    }));

  const effectiveRecipientStaffId =
    recipientStaffId &&
    shareRecipients.some((r) => r.staffId === recipientStaffId)
      ? recipientStaffId
      : shareRecipients[0]?.staffId || '';

  const showTempMsg = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3200);
  };

  const handleCopyCode = async () => {
    if (!shop?.joinCode) return;
    try {
      await navigator.clipboard.writeText(shop.joinCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopNameInput.trim()) return;
    const cleanPhone = normalizeMobileNumber(createOwnerPhone);
    if (!isValidMobileNumber(cleanPhone)) {
      setErrorMsg(
        'A valid 10-digit owner mobile number is required to create a shop and add staff.'
      );
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      await onCreateShop(
        shopNameInput.trim(),
        syncLocal,
        cleanPhone,
        createSalaryRule,
        createTradeType
      );
      setShopNameInput('');
      setShowCreateJoin(false);
      showTempMsg('New shop created! Your existing shops remain safe ✓');
    } catch (err) {
      setErrorMsg((err as Error)?.message || 'Unable to create shop');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;
    const cleanPhone = normalizeMobileNumber(joinStaffPhone);
    if (!isValidMobileNumber(cleanPhone)) {
      setErrorMsg(
        'A valid 10-digit mobile number is required to verify and join a shop.'
      );
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      await onJoinShop(joinCodeInput.trim(), cleanPhone);
      setJoinCodeInput('');
      setShowCreateJoin(false);
      showTempMsg('Mobile verified — you have joined the shop ✓');
    } catch (err) {
      setErrorMsg((err as Error)?.message || 'Unable to join shop');
    } finally {
      setBusy(false);
    }
  };

  const handleSwitch = async (targetShopId: string) => {
    if (targetShopId === shop?.shopId) {
      setShowCreateJoin(false);
      setConfirmDeleteMode(null);
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      await onSwitchShop(targetShopId);
      setShowCreateJoin(false);
      setConfirmDeleteMode(null);
      showTempMsg('Switched shop ✓');
    } catch (err) {
      setErrorMsg((err as Error)?.message || 'Unable to switch shop');
    } finally {
      setBusy(false);
    }
  };

  const ownedShopsCount = userShops.filter(
    (item) => item.role === 'owner'
  ).length;

  const handleConfirmDeleteShop = async () => {
    if (!shop || !isOwner) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await onDeleteShop(shop);
      setConfirmDeleteMode(null);
      showTempMsg('Shop and all its records permanently deleted ✓');
    } catch (err) {
      setErrorMsg((err as Error)?.message || 'Unable to delete shop');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (!firebaseUser) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await onDeleteShopkeeperAccount();
      setConfirmDeleteMode(null);
    } catch (err) {
      setErrorMsg(
        (err as Error)?.message || 'Unable to delete cloud account'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSendShareSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = shareRecipients.find(
      (r) => r.staffId === effectiveRecipientStaffId
    );
    if (!target || (!target.linkedUid && !target.email)) {
      setErrorMsg('Please select a connected teammate or a staff member with an email.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      await onSendShare(
        target.linkedUid || '',
        target.name,
        shareTitle.trim() || `${currentAccount.name} Report`,
        shareBody.trim(),
        {
          recipientEmail: target.email,
          recipientStaffId: target.staffId,
        }
      );
      showTempMsg(`Sent in-app statement to ${target.name} ✓`);
    } catch (err) {
      setErrorMsg((err as Error)?.message || 'Unable to send statement');
    } finally {
      setBusy(false);
    }
  };

  const inviteText = shop
    ? `Join our shop "${shop.name}" on the Attendance & Payroll app. Sign in with Google and enter this Shop Code along with your 10-digit mobile number:\n\nShop Code: ${shop.joinCode}\nApp Link: ${getPublicAppUrl()}`
    : '';

  const innerContent = (
    <>
      {/* Step 1: Google Sign-In Gate */}
      {!firebaseUser ? (
        <div className="flex w-full flex-col gap-2.5">
          <div className="rounded-[24px] border border-white/90 bg-white/94 p-4 text-xs leading-relaxed text-slate-700 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
            <div className="flex items-center gap-1.5 font-bold text-[#ff2b7a]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Quick Setup · Data Lock &amp; Mismatch Protection</span>
            </div>
            <p className="mt-1.5 text-slate-600">
              Sign in with Google once to create or join a shop. When the shopkeeper or authorised manager locks daily records, any data mismatch automatically locks the staff account until resolved.
            </p>
          </div>

          <button
            type="button"
            disabled={authLoading || busy}
            onClick={async () => {
              setBusy(true);
              setErrorMsg('');
              try {
                await onGoogleLogin();
              } catch (err) {
                setErrorMsg(
                  (err as Error)?.message || 'Google Sign-In was cancelled or failed'
                );
              } finally {
                setBusy(false);
              }
            }}
            className="touch-manipulation flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#ff2a78] via-[#ec22a1] to-[#c026d3] px-5 text-[14.5px] font-bold text-white shadow-[0_18px_38px_-10px_rgba(236,34,161,0.52)] transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            <span>
              {busy || authLoading ? 'Signing in…' : 'Sign in with Google'}
            </span>
          </button>

          {errorMsg && (
            <p className="rounded-full border border-rose-200 bg-rose-50/95 px-4 py-2 text-center text-xs font-bold text-rose-700 backdrop-blur-2xl">
              {errorMsg}
            </p>
          )}
          <div className="flex justify-center">
            <FloatingSecondaryPill onClick={onClose}>Close</FloatingSecondaryPill>
          </div>
        </div>
      ) : !shop || !member || showCreateJoin ? (
        /* Step 2: Saved Shops Switcher + Create Shop (Owner) OR Join Shop (Staff) */
        <div className="flex w-full flex-col gap-2.5">
          <div className="flex w-full items-center justify-between gap-2 rounded-full border border-white/90 bg-white/92 px-4 py-2 text-xs shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
            <div className="min-w-0 truncate">
              <span className="font-bold text-slate-900">
                {firebaseUser.displayName || 'User'}
              </span>
              <span className="ml-1.5 text-slate-500">
                ({firebaseUser.email})
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {shop && member && showCreateJoin && (
                <button
                  type="button"
                  onClick={() => setShowCreateJoin(false)}
                  className="font-bold text-[#ff2b7a] hover:underline"
                >
                  ← Back
                </button>
              )}
              <button
                type="button"
                onClick={() => void onGoogleLogout()}
                className="inline-flex items-center gap-1 font-bold text-rose-600 hover:underline"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {userShops.length > 0 && (
            <div className="w-full space-y-1.5">
              {userShops.map((item) => {
                const isActive = item.shop.shopId === shop?.shopId;
                return (
                  <button
                    key={item.shop.shopId}
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSwitch(item.shop.shopId)}
                    className={`touch-manipulation flex min-h-[46px] w-full items-center justify-between gap-2 rounded-full border px-4 py-2 text-left text-xs shadow-[0_12px_28px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-all active:scale-[0.98] ${
                      isActive
                        ? 'border-transparent bg-[#ff2b7a] text-white shadow-[0_12px_26px_-8px_rgba(255,43,122,0.52)]'
                        : 'border-white/90 bg-white/94 text-slate-900 hover:bg-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-bold">{item.shop.name}</div>
                      <div
                        className={`font-mono text-[10px] ${
                          isActive ? 'text-white/85' : 'text-slate-500'
                        }`}
                      >
                        Code: {item.shop.joinCode} · {item.role}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-rose-50 text-[#ff2b7a]'
                      }`}
                    >
                      {isActive ? 'Active ✓' : 'Open'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* 2-Tab Segmented Pink/White Pill: Shopkeeper vs Staff (Join Shop) */}
          <div
            role="tablist"
            aria-label="Shop setup mode"
            className="grid w-full grid-cols-2 rounded-full border border-white/85 bg-white/88 p-1 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={setupTab === 'create'}
              onClick={() => {
                setSetupTab('create');
                setErrorMsg('');
              }}
              className={`touch-manipulation flex min-h-[38px] items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-all ${
                setupTab === 'create'
                  ? 'bg-[#ff2b7a] text-white shadow-[0_8px_20px_-6px_rgba(255,43,122,0.6)]'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <Crown className="h-3.5 w-3.5" />
              <span>My Shop (Get Code)</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={setupTab === 'join'}
              onClick={() => {
                setSetupTab('join');
                setErrorMsg('');
              }}
              className={`touch-manipulation flex min-h-[38px] items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-all ${
                setupTab === 'join'
                  ? 'bg-[#ff2b7a] text-white shadow-[0_8px_20px_-6px_rgba(255,43,122,0.6)]'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Join as Staff</span>
            </button>
          </div>

          {setupTab === 'create' ? (
            <form onSubmit={handleCreate} className="flex w-full flex-col gap-2.5">
              <FloatingFieldPill
                label="Shop Name *"
                icon={<Store className="h-4 w-4" />}
              >
                <input
                  type="text"
                  value={shopNameInput}
                  onChange={(e) => setShopNameInput(e.target.value)}
                  placeholder="e.g., Sharma Textiles"
                  required
                  className={FLOATING_INPUT_CLASS}
                />
              </FloatingFieldPill>

              <FloatingFieldPill
                label="Owner 10-Digit Mobile *"
                icon={<Phone className="h-4 w-4" />}
                iconBgClass="bg-sky-50 text-sky-600"
              >
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={14}
                  value={createOwnerPhone}
                  onChange={(e) => setCreateOwnerPhone(e.target.value)}
                  placeholder="9876543210"
                  required
                  className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                />
              </FloatingFieldPill>

              <div className="w-full rounded-[24px] border border-white/90 bg-white/94 p-3 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-[10.5px] font-bold tracking-wide text-slate-500 uppercase">
                    Shop / Trade Type
                  </span>
                  <span className="text-[10.5px] font-bold text-[#ff2b7a]">
                    Retailer · Wholesaler · Trader
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SHOP_TRADE_TYPE_OPTIONS.map((opt) => {
                    const active = createTradeType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCreateTradeType(opt.id)}
                        className={`touch-manipulation min-h-[36px] rounded-full border px-3 py-1 text-[11.5px] font-bold transition-all active:scale-95 ${
                          active
                            ? 'border-[#ff2b7a] bg-[#ff2b7a] text-white shadow-sm'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {(() => {
                const now = new Date();
                const curY = now.getFullYear();
                const curM = now.getMonth();
                const dim = new Date(curY, curM + 1, 0).getDate();
                let workingDays = 0;
                for (let d = 1; d <= dim; d++) {
                  if (new Date(curY, curM, d).getDay() !== 0) workingDays++;
                }
                const ruleLabel = formatSalaryRuleLabel(
                  createSalaryRule,
                  workingDays,
                  dim
                );
                return (
                  <button
                    type="button"
                    onClick={() => setCreateRuleModalOpen(true)}
                    className="touch-manipulation flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 text-left shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-colors hover:bg-white"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                      <SlidersHorizontal className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                        Shop Default Salary Rule (सिर्फ इस Shop के लिए)
                      </span>
                      <span className="block truncate text-[13px] font-bold text-slate-900">
                        {ruleLabel}
                      </span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700">
                      <span>Change</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </button>
                );
              })()}

              <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-white/90 bg-white/92 px-4 py-2 text-xs font-semibold text-slate-700 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur-2xl">
                <input
                  type="checkbox"
                  checked={syncLocal}
                  onChange={(e) => setSyncLocal(e.target.checked)}
                  className="h-4 w-4 accent-[#ff2b7a]"
                />
                <span>Include existing local staff &amp; records</span>
              </label>

              <FloatingPrimaryCta
                type="submit"
                disabled={busy}
                label={busy ? 'Saving Online…' : 'Save Online & Get Shop Code'}
              />
            </form>
          ) : (
            <form onSubmit={handleJoin} className="flex w-full flex-col gap-2.5">
              <FloatingFieldPill
                label="Shop Code *"
                icon={<Store className="h-4 w-4" />}
              >
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g., SHOP-4K8P2A"
                  required
                  className={`${FLOATING_INPUT_CLASS} font-mono uppercase tracking-wider`}
                />
              </FloatingFieldPill>

              <FloatingFieldPill
                label="Your 10-Digit Mobile *"
                icon={<Phone className="h-4 w-4" />}
                iconBgClass="bg-emerald-50 text-emerald-600"
              >
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={14}
                  value={joinStaffPhone}
                  onChange={(e) => setJoinStaffPhone(e.target.value)}
                  placeholder="9876543210"
                  required
                  className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                />
              </FloatingFieldPill>

              <FloatingPrimaryCta
                type="submit"
                disabled={busy}
                label={busy ? 'Joining…' : 'Join Shop'}
              />
            </form>
          )}

          {/* Quiet Delete Account Control */}
          {confirmDeleteMode === 'account' ? (
            <div
              ref={confirmBannerRef}
              className="w-full space-y-2.5 rounded-[24px] border border-rose-200 bg-white/95 p-3.5 shadow-[0_14px_32px_-12px_rgba(225,29,72,0.25)] backdrop-blur-2xl"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Permanently Delete Cloud Account?</span>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-600">
                Your cloud account <strong>{firebaseUser.email}</strong> and all owned shops ({ownedShopsCount}) will be permanently removed.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleConfirmDeleteAccount()}
                  className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full bg-rose-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{busy ? 'Deleting…' : 'Yes, Delete'}</span>
                </button>
                <FloatingSecondaryPill
                  disabled={busy}
                  onClick={() => setConfirmDeleteMode(null)}
                >
                  Cancel
                </FloatingSecondaryPill>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <FloatingSecondaryPill onClick={onClose}>Close</FloatingSecondaryPill>
              <FloatingSecondaryPill
                danger
                disabled={busy}
                onClick={() => setConfirmDeleteMode('account')}
              >
                Delete Cloud Account
              </FloatingSecondaryPill>
            </div>
          )}

          {errorMsg && (
            <p className="rounded-full border border-rose-200 bg-rose-50/95 px-4 py-2 text-center text-xs font-bold text-rose-700 backdrop-blur-2xl">
              {errorMsg}
            </p>
          )}
        </div>
      ) : (
        /* Step 3: Active Cloud Shop Workspace inside Frosted Floating Surface */
        <div className="max-h-[76vh] w-full space-y-3 overflow-y-auto rounded-[28px] border border-white/85 bg-white/94 p-4 shadow-[0_18px_42px_-14px_rgba(15,23,42,0.28)] backdrop-blur-2xl">
            {/* Multi-Shop Switcher Strip */}
            {userShops.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {userShops.map((item) => {
                  const isActive = item.shop.shopId === shop.shopId;
                  return (
                    <button
                      key={item.shop.shopId}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSwitch(item.shop.shopId)}
                      className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold transition-colors ${
                        isActive
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <Store className="h-3.5 w-3.5 shrink-0" />
                      <span className="max-w-[130px] truncate">
                        {item.shop.name}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setShowCreateJoin(true)}
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/70 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Shop / Join</span>
                </button>
              </div>
            )}

            {/* Shop Banner */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  {editingBranchName && isOwner ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!branchNameDraft.trim()) return;
                        setBusy(true);
                        try {
                          await onRenameShop(branchNameDraft.trim());
                          setEditingBranchName(false);
                          showTempMsg('Shop / Branch name updated ✓');
                        } catch (err) {
                          setErrorMsg(
                            (err as Error)?.message || 'Unable to rename shop'
                          );
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        value={branchNameDraft}
                        onChange={(e) => setBranchNameDraft(e.target.value)}
                        required
                        autoFocus
                        className="min-h-[34px] flex-1 rounded-lg border border-indigo-300 bg-white px-2.5 text-xs font-semibold text-slate-900 dark:border-indigo-700 dark:bg-slate-900 dark:text-white"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingBranchName(false)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {shop.name}
                      </span>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => {
                            setBranchNameDraft(shop.name);
                            setEditingBranchName(true);
                          }}
                          aria-label="Rename Shop / Branch"
                          title="Rename Shop / Branch"
                          className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      )}
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                          member.role === 'owner'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                            : member.role === 'manager'
                              ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-300'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                        }`}
                      >
                        {member.role === 'owner'
                          ? 'Owner'
                          : member.role === 'manager'
                            ? 'Manager'
                            : 'Staff'}
                      </span>
                    </div>
                  )}
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {firebaseUser.email}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {userShops.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setShowCreateJoin(true)}
                      className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300"
                    >
                      + New Shop
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void onLeaveShopView()}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Personal Staff
                  </button>
                  {isOwner && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        setConfirmDeleteMode((prev) =>
                          prev === 'shop' ? null : 'shop'
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Delete Shop</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void onGoogleLogout()}
                    className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                  >
                    Sign Out
                  </button>
                </div>
              </div>

              {/* Shopkeeper Verified Mobile Number Strip */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2 text-[11px] dark:border-slate-700">
                {editingOwnerPhone && isOwner && onUpdateOwnerPhone ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const clean = normalizeMobileNumber(ownerPhoneDraft);
                      if (!isValidMobileNumber(clean)) {
                        setErrorMsg('Please enter a valid 10-digit mobile number');
                        return;
                      }
                      setBusy(true);
                      setErrorMsg('');
                      try {
                        await onUpdateOwnerPhone(clean);
                        setEditingOwnerPhone(false);
                        showTempMsg('Shop owner mobile number saved ✓');
                      } catch (err) {
                        setErrorMsg(
                          (err as Error)?.message || 'Failed to save mobile number'
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="flex w-full items-center gap-1.5"
                  >
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={14}
                      value={ownerPhoneDraft}
                      onChange={(e) => setOwnerPhoneDraft(e.target.value)}
                      placeholder="Owner's 10-digit number"
                      required
                      className="min-h-[34px] flex-1 rounded-lg border border-indigo-300 bg-white px-2.5 font-mono-num text-xs text-slate-900 dark:border-indigo-700 dark:bg-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-semibold text-white"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingOwnerPhone(false)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                  </form>
                ) : isValidMobileNumber(shop.ownerPhone) ? (
                  <div className="flex w-full items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>Owner Mobile:</span>
                      <strong className="font-mono-num text-slate-900 dark:text-white">
                        {shop.ownerPhone}
                      </strong>
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
                        Verified ✓
                      </span>
                    </span>
                    {isOwner && onUpdateOwnerPhone && (
                      <button
                        type="button"
                        onClick={() => {
                          setOwnerPhoneDraft(shop.ownerPhone || '');
                          setEditingOwnerPhone(true);
                        }}
                        className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        Change
                      </button>
                    )}
                  </div>
                ) : isOwner && onUpdateOwnerPhone ? (
                  <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    <span>
                      ⚠️ Add the owner&apos;s 10-digit mobile number before adding staff
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOwnerPhoneDraft(
                          normalizeMobileNumber(defaultPhone || currentAccount.ph || '')
                        );
                        setEditingOwnerPhone(true);
                      }}
                      className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700"
                    >
                      Add Number
                    </button>
                  </div>
                ) : null}
              </div>

              {member.role === 'manager' && (
                <div className="mt-2 border-t border-slate-200 pt-2 text-[11px] text-slate-600 dark:border-slate-700 dark:text-slate-300">
                  <strong>Your Manager Permissions:</strong>{' '}
                  {[
                    effectivePermissions.canMarkAttendance && 'Attendance',
                    effectivePermissions.canApproveRequests && 'Request Approval',
                    effectivePermissions.canManageMoney && 'Advance / Payment',
                    effectivePermissions.canEditSalary && 'Salary Edits',
                    effectivePermissions.canManageStaff && 'Manage Staff',
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'View Only (Read-Only)'}
                </div>
              )}

              {isOwnerOrManager && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2.5 dark:border-slate-700">
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      Staff Join Code:{' '}
                    </span>
                    <strong className="font-mono text-indigo-700 dark:text-indigo-300">
                      {shop.joinCode}
                    </strong>
                    {isOwner && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await onRegenerateJoinCode();
                            showTempMsg('New Join Code generated ✓');
                          } catch (err) {
                            setErrorMsg(
                              (err as Error)?.message || 'Failed to regenerate code'
                            );
                          } finally {
                            setBusy(false);
                          }
                        }}
                        title="Generate new Join Code"
                        aria-label="Generate new Join Code"
                        className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-indigo-600 dark:hover:bg-slate-700"
                      >
                        <RefreshCw className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyCode()}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy Code</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('share')}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                    >
                      <Send className="h-3 w-3" />
                      <span>Send to Staff</span>
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(inviteText)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Share Join Code via WhatsApp"
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>WA Invite</span>
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Per-Day Data Lock & Mismatch Resolution Panel (Owner / Authorized Manager) */}
            {dataLockPanel}

            {/* Inline Delete Confirmation Banner (Shop or Entire Shopkeeper ID) */}
            {confirmDeleteMode === 'shop' && isOwner && (
              <div
                ref={confirmBannerRef}
                className="rounded-2xl border border-red-300 bg-red-50 p-3.5 space-y-2.5 dark:border-red-800 dark:bg-red-950/40"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-red-800 dark:text-red-200">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>Permanently delete &ldquo;{shop.name}&rdquo;?</span>
                </div>
                <p className="text-[11px] leading-relaxed text-red-700 dark:text-red-300">
                  This shop&apos;s Join Code ({shop.joinCode}), all staff records,
                  attendance, advances/payroll, and requests will be permanently
                  deleted. Your other shops and account will remain safe.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleConfirmDeleteShop()}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>
                      {busy ? 'Deleting…' : 'Yes, Delete This Shop'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmDeleteMode(null)}
                    className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {confirmDeleteMode === 'account' && (
              <div
                ref={confirmBannerRef}
                className="rounded-2xl border border-red-300 bg-red-50 p-3.5 space-y-2.5 dark:border-red-800 dark:bg-red-950/40"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-red-800 dark:text-red-200">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>Permanently delete entire Shopkeeper ID?</span>
                </div>
                <p className="text-[11px] leading-relaxed text-red-700 dark:text-red-300">
                  The account for <strong>{firebaseUser.email}</strong>, all{' '}
                  <strong>{ownedShopsCount}</strong> owned shop(s), and their
                  complete staff and attendance data will be permanently erased.
                  This action cannot be undone.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleConfirmDeleteAccount()}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>
                      {busy
                        ? 'Deleting ID…'
                        : 'Yes, Permanently Delete My ID'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmDeleteMode(null)}
                    className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Tabs */}
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setTab('team')}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === 'team'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Team &amp; Follow ({directory.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('share')}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === 'share'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                In-App Share / Inbox ({shares.length})
              </button>
            </div>

            {statusMsg && (
              <p className="text-center text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {statusMsg}
              </p>
            )}
            {errorMsg && (
              <p className="text-center text-xs font-semibold text-red-600 dark:text-red-400">
                {errorMsg}
              </p>
            )}

            {tab === 'team' ? (
              <div className="space-y-2.5">
                {!isOwnerOrManager && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-[11px] leading-relaxed text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                    🔒 <strong>Strict Privacy:</strong> You can only view your own attendance and salary. All other teammates&apos; records remain completely private — you can <strong>Follow</strong> them or <strong>Share</strong> your summary.
                  </div>
                )}

                {effectivePermissions.canManageStaff && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAddStaff();
                    }}
                    className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>Add New Staff Account (Unlimited)</span>
                  </button>
                )}

                <div className="space-y-2">
                  {directory.map((card, idx) => {
                    const isSelf =
                      card.linkedUid === firebaseUser.uid ||
                      card.staffId === member.staffId;
                    const isFollowing = followedStaffIds.has(card.staffId);
                    const hue = getAccountColorHue(idx);
                    const hasStories = (card.stories || []).some(
                      (s) => Date.now() - s.ts < 86400000
                    );
                    const matchedMember = isOwner
                      ? members.find(
                          (m) =>
                            m.uid === card.linkedUid && m.uid !== shop.ownerUid
                        )
                      : undefined;

                    return (
                      <div
                        key={card.staffId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-2.5 dark:border-slate-800"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (hasStories) {
                                onClose();
                                onOpenStoryViewer(card.staffId);
                              }
                            }}
                            style={
                              card.photo
                                ? undefined
                                : { backgroundColor: `hsl(${hue}, 56%, 46%)` }
                            }
                            className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-bold text-white ${
                              hasStories
                                ? 'ring-2 ring-pink-500 ring-offset-2 dark:ring-offset-slate-900'
                                : ''
                            }`}
                          >
                            {card.photo ? (
                              <img
                                src={card.photo}
                                alt={card.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span>
                                {card.emo || card.name.charAt(0).toUpperCase()}
                              </span>
                            )}
                          </button>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {card.name}
                              </span>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {card.roleLabel}
                              </span>
                              {isSelf && (
                                <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                                  (You)
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="font-mono-num">
                                {card.followersCount}
                              </span>{' '}
                              Followers
                              {card.linkedUid ? ' · Login linked ✓' : ' · Login pending'}
                              {accountPhoneByStaffId.get(card.staffId)
                                ? ` · 📞 ${accountPhoneByStaffId.get(card.staffId)}`
                                : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => void onToggleFollow(card)}
                              className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                                isFollowing
                                  ? 'border border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                                  : 'bg-indigo-600 text-white hover:bg-indigo-700'
                              }`}
                            >
                              {isFollowing ? 'Following ✓' : '+ Follow'}
                            </button>
                          )}

                          {!isSelf &&
                            (card.linkedUid ||
                              accountEmailByStaffId.get(card.staffId)) && (
                              <button
                                type="button"
                                title="Send data in-app to this member"
                                onClick={() => {
                                  setRecipientStaffId(card.staffId);
                                  setTab('share');
                                }}
                                className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300"
                              >
                                <Send className="h-3 w-3" />
                                <span>Send</span>
                              </button>
                            )}

                          {isOwner && matchedMember && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  void onToggleManagerRole(
                                    matchedMember,
                                    matchedMember.role === 'manager'
                                      ? 'staff'
                                      : 'manager'
                                  )
                                }
                                className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300"
                              >
                                {matchedMember.role === 'manager'
                                  ? 'Remove Manager'
                                  : 'Make Manager'}
                              </button>
                              {matchedMember.role === 'manager' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedPermUid((prev) =>
                                      prev === matchedMember.uid
                                        ? ''
                                        : matchedMember.uid
                                    )
                                  }
                                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                                >
                                  Permissions
                                </button>
                              )}
                            </>
                          )}

                          {effectivePermissions.canManageStaff &&
                            card.linkedUid !== shop.ownerUid &&
                            directory.length > 1 && (
                              <button
                                type="button"
                                aria-label={`Remove ${card.name}`}
                                onClick={() => void onDeleteStaff(card.staffId)}
                                className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                        </div>

                        {isOwner &&
                          matchedMember &&
                          matchedMember.role === 'manager' &&
                          expandedPermUid === matchedMember.uid && (
                            <div className="mt-2 w-full border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800">
                              <div className="mb-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                Scoped Manager Permissions for {matchedMember.displayName}:
                              </div>
                              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                {(
                                  [
                                    {
                                      key: 'canMarkAttendance',
                                      label: 'Mark staff attendance',
                                    },
                                    {
                                      key: 'canApproveRequests',
                                      label: 'Approve self-punch / leave',
                                    },
                                    {
                                      key: 'canManageMoney',
                                      label: 'Add advance / payment',
                                    },
                                    {
                                      key: 'canEditSalary',
                                      label: 'Edit monthly salary',
                                    },
                                    {
                                      key: 'canManageStaff',
                                      label: 'Add or remove staff',
                                    },
                                  ] as Array<{
                                    key: keyof ManagerPermissions;
                                    label: string;
                                  }>
                                ).map((permItem) => {
                                  const currentPerms: ManagerPermissions = {
                                    ...DEFAULT_MANAGER_PERMISSIONS,
                                    ...(matchedMember.permissions || {}),
                                  };
                                  const checked = currentPerms[permItem.key];
                                  return (
                                    <label
                                      key={permItem.key}
                                      className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => {
                                          const nextPerms: ManagerPermissions =
                                            {
                                              ...currentPerms,
                                              [permItem.key]: !checked,
                                            };
                                          void onUpdateManagerPermissions(
                                            matchedMember,
                                            nextPerms
                                          );
                                        }}
                                        className="h-3.5 w-3.5 accent-indigo-600"
                                      />
                                      <span>{permItem.label}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* In-App Share Tab */
              <div className="space-y-4">
                <form
                  onSubmit={handleSendShareSubmit}
                  className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Send Data to Staff / Owner (In-App)
                  </div>

                  {shareRecipients.length === 0 ? (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Add a staff member&apos;s email or have them join via the Shop Join Code to send records directly in-app.
                    </p>
                  ) : (
                    <>
                      <select
                        value={effectiveRecipientStaffId}
                        onChange={(e) => setRecipientStaffId(e.target.value)}
                        className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      >
                        {shareRecipients.map((r) => (
                          <option key={r.staffId} value={r.staffId}>
                            {r.name} ({r.roleLabel})
                            {r.linkedUid ? ' · Connected' : ` · ${r.email}`}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        value={shareTitle}
                        onChange={(e) => setShareTitle(e.target.value)}
                        placeholder="Title"
                        required
                        className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />

                      <textarea
                        rows={4}
                        value={shareBody}
                        onChange={(e) => setShareBody(e.target.value)}
                        required
                        className="w-full rounded-xl border border-slate-200 bg-white p-2.5 font-mono text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />

                      <button
                        type="submit"
                        disabled={busy}
                        className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>{busy ? 'Sending…' : 'Send In-App'}</span>
                      </button>
                    </>
                  )}
                </form>

                {/* Shared Messages Inbox */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Shared Records (Inbox &amp; Sent)
                  </div>
                  {shares.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      No in-app shared records yet.
                    </p>
                  ) : (
                    shares.map((sh) => {
                      const isSentByMe = sh.senderUid === firebaseUser.uid;
                      return (
                        <div
                          key={sh.shareId}
                          className="rounded-xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-bold text-slate-900 dark:text-white">
                                {sh.title}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {isSentByMe
                                  ? `Sent by you → ${sh.recipientName}`
                                  : `Sent by ${sh.senderName} → You`}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void onDeleteShare(sh.shareId)}
                              aria-label="Delete"
                              className="p-1 text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <pre className="mt-2 max-h-36 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-2 font-mono text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {sh.summaryText}
                          </pre>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Bottom Danger Zone for Active Shop Workspace */}
            <div className="mt-4 rounded-2xl border border-red-200/80 bg-red-50/40 p-3.5 dark:border-red-900/60 dark:bg-red-950/20">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-300">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>Danger Zone — Delete Options</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-red-700/80 dark:text-red-300/80">
                    {isOwner
                      ? 'Delete only this shop or permanently delete your entire Shopkeeper ID.'
                      : 'Permanently delete your Cloud ID.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {isOwner && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmDeleteMode('shop')}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-red-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-slate-900 dark:text-red-300"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Delete Shop</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmDeleteMode('account')}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-red-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Delete Shopkeeper ID</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

      {createRuleModalOpen && (() => {
        const now = new Date();
        const curY = now.getFullYear();
        const curM = now.getMonth();
        const dim = new Date(curY, curM + 1, 0).getDate();
        let workingDays = 0;
        for (let d = 1; d <= dim; d++) {
          if (new Date(curY, curM, d).getDay() !== 0) workingDays++;
        }
        return (
          <ShopSalaryRuleModal
            open={createRuleModalOpen}
            shopName={shopNameInput.trim() || 'New Shop'}
            year={curY}
            monthIndex={curM}
            daysInMonth={dim}
            totalWorkingDays={workingDays}
            sampleSalary={10000}
            activeRule={createSalaryRule}
            confirmLabel="Set Rule for This Shop"
            onClose={() => setCreateRuleModalOpen(false)}
            onApplyRule={(nextRule) => {
              setCreateSalaryRule(nextRule);
              setCreateRuleModalOpen(false);
            }}
            onToast={(msg) => setErrorMsg(msg)}
          />
        );
      })()}
    </>
  );

  if (embedded) {
    return (
      <div className="flex w-full flex-col items-center gap-2.5">
        {innerContent}
      </div>
    );
  }

  return (
    <FloatingPopupOverlay
      onClose={onClose}
      ariaLabel="Shop Team & Multi-User Privacy"
      maxWidthClass={!firebaseUser || !shop || !member || showCreateJoin ? 'max-w-[395px]' : 'max-w-xl'}
    >
      <FloatingHeaderRow
        onBack={onClose}
        title="Staff Code & Cloud Sync"
        subtitle={
          shop && member && !showCreateJoin
            ? `${shop.name} · Code: ${shop.joinCode}`
            : 'Get Shop Code & online backup for your shop'
        }
      />
      {innerContent}
    </FloatingPopupOverlay>
  );
};
