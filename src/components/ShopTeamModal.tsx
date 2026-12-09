import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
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
  ShopDoc,
  ShopMemberDoc,
  ShopShareDoc,
  StaffDirectoryCard,
  UserAccountType,
  UserShopSummary,
} from '../types';
import {
  DEFAULT_MANAGER_PERMISSIONS,
  getAccountColorHue,
  isValidMobileNumber,
  normalizeMobileNumber,
} from '../utils/hazri';
import { getPublicAppUrl } from '../utils/appUrl';

interface ShopTeamModalProps {
  isOpen: boolean;
  initialTab?: 'team' | 'share';
  firebaseUser: User | null;
  authLoading: boolean;
  shop: ShopDoc | null;
  member: ShopMemberDoc | null;
  userShops: UserShopSummary[];
  accounts?: Account[];
  userType?: UserAccountType;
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
    ownerPhone: string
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
  initialTab = 'team',
  firebaseUser,
  authLoading,
  shop,
  member,
  userShops,
  accounts = [],
  userType = 'staff',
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
    setCreateOwnerPhone(seedPh);
    setJoinStaffPhone(seedPh);
    setOwnerPhoneDraft(normalizeMobileNumber(shop?.ownerPhone || seedPh));
  }, [
    isOpen,
    initialTab,
    userType,
    defaultShareTitle,
    defaultShareText,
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
      await onCreateShop(shopNameInput.trim(), syncLocal, cleanPhone);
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Shop Team & Multi-User Privacy"
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 pb-safe shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Store className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <h3 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
              Shop Team & Cloud Sync
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step 1: Google Sign-In Gate */}
        {!firebaseUser ? (
          <div className="mt-4 space-y-4">
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 text-xs leading-relaxed text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-100">
              <div className="flex items-center gap-1.5 font-bold text-indigo-800 dark:text-indigo-300">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Quick Setup · Data Lock &amp; Mismatch Protection</span>
              </div>
              <p className="mt-1.5 text-slate-700 dark:text-slate-300">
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
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              <span>
                {busy || authLoading
                  ? 'Signing in…'
                  : 'Sign in with Google'}
              </span>
            </button>

            {errorMsg && (
              <p className="text-center text-xs font-medium text-red-600 dark:text-red-400">
                {errorMsg}
              </p>
            )}
          </div>
        ) : !shop || !member || showCreateJoin ? (
          /* Step 2: Saved Shops Switcher + Create Shop (Owner) OR Join Shop (Staff) */
          <div className="mt-4 space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/60">
              <div className="truncate">
                <span className="font-semibold text-slate-900 dark:text-white">
                  {firebaseUser.displayName || 'User'}
                </span>
                <span className="ml-1.5 text-slate-500 dark:text-slate-400">
                  ({firebaseUser.email})
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {shop && member && showCreateJoin && (
                  <button
                    type="button"
                    onClick={() => setShowCreateJoin(false)}
                    className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    ← Back
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void onGoogleLogout()}
                  className="inline-flex items-center gap-1 font-semibold text-red-600 hover:underline dark:text-red-400"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>

            {userShops.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2 dark:border-slate-800 dark:bg-slate-900">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Your Shops ({userShops.length}) — Select to Open
                </div>
                <div className="space-y-1.5">
                  {userShops.map((item) => {
                    const isActive = item.shop.shopId === shop?.shopId;
                    return (
                      <button
                        key={item.shop.shopId}
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSwitch(item.shop.shopId)}
                        className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                          isActive
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-950 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-100'
                            : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate font-bold">
                            {item.shop.name}
                          </div>
                          <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            Code: {item.shop.joinCode} · {item.role}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                            isActive
                              ? 'bg-indigo-600 text-white'
                              : 'bg-white text-indigo-700 border border-indigo-200 dark:bg-slate-900 dark:text-indigo-300 dark:border-indigo-800'
                          }`}
                        >
                          {isActive ? 'Active ✓' : 'Open'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Simple 2-Tab Quick Setup: Create Shop (Shopkeeper) OR Join Shop (Staff) */}
            <div className="space-y-3">
              <div
                role="tablist"
                aria-label="Shop setup mode"
                className="grid grid-cols-2 rounded-xl border border-slate-200/90 bg-slate-100/90 p-1 dark:border-slate-800 dark:bg-slate-800/70"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={setupTab === 'create'}
                  onClick={() => {
                    setSetupTab('create');
                    setErrorMsg('');
                  }}
                  className={`touch-manipulation flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    setupTab === 'create'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Crown className="h-3.5 w-3.5 text-amber-500" />
                  <span>Shopkeeper</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={setupTab === 'join'}
                  onClick={() => {
                    setSetupTab('join');
                    setErrorMsg('');
                  }}
                  className={`touch-manipulation flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    setupTab === 'join'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <Users className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Staff (Join Shop)</span>
                </button>
              </div>

              {setupTab === 'create' ? (
                <form
                  onSubmit={handleCreate}
                  className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Shop Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={shopNameInput}
                      onChange={(e) => setShopNameInput(e.target.value)}
                      placeholder="e.g., Sharma Textiles"
                      required
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Owner 10-Digit Mobile <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={14}
                      value={createOwnerPhone}
                      onChange={(e) => setCreateOwnerPhone(e.target.value)}
                      placeholder="9876543210"
                      required
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono-num text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <input
                      type="checkbox"
                      checked={syncLocal}
                      onChange={(e) => setSyncLocal(e.target.checked)}
                      className="h-4 w-4 accent-indigo-600"
                    />
                    <span>Include existing local staff &amp; records</span>
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{busy ? 'Creating…' : 'Create Shop & Enable Data Lock'}</span>
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={handleJoin}
                  className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Shop Code <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      placeholder="e.g., SHOP-4K8P2A"
                      required
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm uppercase tracking-wider text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                      Your 10-Digit Mobile <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={14}
                      value={joinStaffPhone}
                      onChange={(e) => setJoinStaffPhone(e.target.value)}
                      placeholder="9876543210"
                      required
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono-num text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <UserCheck className="h-4 w-4" />
                    <span>{busy ? 'Joining…' : 'Join Shop'}</span>
                  </button>
                </form>
              )}
            </div>

            {/* Quiet Delete Account Control */}
            {confirmDeleteMode === 'account' ? (
              <div
                ref={confirmBannerRef}
                className="rounded-2xl border border-red-200 bg-red-50/70 p-3.5 space-y-2.5 dark:border-red-900/70 dark:bg-red-950/30"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>Permanently Delete Cloud Account?</span>
                </div>
                <p className="text-[11px] leading-relaxed text-red-800 dark:text-red-200">
                  Your cloud account <strong>{firebaseUser.email}</strong> and all owned shops ({ownedShopsCount}) will be permanently removed.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleConfirmDeleteAccount()}
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{busy ? 'Deleting…' : 'Yes, Delete Permanently'}</span>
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
            ) : (
              <div className="pt-1 text-center">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmDeleteMode('account')}
                  className="text-xs font-medium text-red-600/80 hover:text-red-600 hover:underline dark:text-red-400/80 dark:hover:text-red-400"
                >
                  Delete Cloud Account
                </button>
              </div>
            )}

            {errorMsg && (
              <p className="text-center text-xs font-medium text-red-600 dark:text-red-400">
                {errorMsg}
              </p>
            )}
          </div>
        ) : (
          /* Step 3: Active Cloud Shop Workspace */
          <div className="mt-4 space-y-3">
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
      </div>
    </div>
  );
};
