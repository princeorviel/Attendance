import React, { useEffect, useState } from 'react';
import {
  BedDouble,
  Briefcase,
  Building2,
  Check,
  ChevronRight,
  CloudOff,
  Factory,
  GraduationCap,
  HardHat,
  Home,
  LayoutGrid,
  Link2,
  Loader2,
  LogOut,
  Plus,
  Store,
  Trash2,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  PersonalStaffAccountDoc,
  UserAccountType,
  UserShopSummary,
} from '../types';
import { isValidMobileNumber, normalizeMobileNumber } from '../utils/hazri';

const PERSONAL_STAFF_ROLE_PILLS = [
  'Shop Staff',
  'Employee',
  'Worker',
  'Tenant',
  'Student',
  'Driver',
  'Technician',
  'Other',
];

interface WorkspaceSwitcherModalProps {
  isOpen: boolean;
  onClose?: () => void;
  initialTab: 'owner' | 'staff';
  ownedShops: UserShopSummary[];
  staffShops: UserShopSummary[];
  personalStaffAccounts: PersonalStaffAccountDoc[];
  activeShopId?: string;
  activePersonalAccountId?: string;
  activeUserType?: UserAccountType;
  userName?: string;
  userEmail?: string;
  defaultPhone?: string;
  onSelectBusiness: (summary: UserShopSummary) => Promise<void>;
  onAddNewBusiness: () => void;
  onSelectStaffShop: (summary: UserShopSummary) => Promise<void>;
  onSelectPersonalStaffAccount: (
    account: PersonalStaffAccountDoc
  ) => Promise<void>;
  onCreatePersonalStaffAccount: (
    workplace: string,
    roleType: string
  ) => Promise<void>;
  onSelectPersonalStaff: () => Promise<void>;
  onJoinShopByCode: (
    code: string,
    phone: string,
    mergePersonal?: PersonalStaffAccountDoc | null
  ) => Promise<void>;
  onDeleteBusiness?: (summary: UserShopSummary) => Promise<void>;
  onLeaveStaffShop?: (summary: UserShopSummary) => Promise<void>;
  onDeletePersonalStaffAccount?: (
    account: PersonalStaffAccountDoc
  ) => Promise<void>;
  onSignOut?: () => void;
}

function getBusinessTypeIcon(typeId?: string) {
  switch (typeId) {
    case 'office':
      return { Icon: Briefcase, gradient: 'from-blue-500 to-indigo-600' };
    case 'company':
      return { Icon: Building2, gradient: 'from-indigo-500 to-violet-600' };
    case 'factory':
      return { Icon: Factory, gradient: 'from-slate-700 to-slate-900' };
    case 'transport':
      return { Icon: Truck, gradient: 'from-sky-500 to-cyan-600' };
    case 'service':
      return { Icon: BedDouble, gradient: 'from-rose-500 to-pink-600' };
    case 'coaching':
      return { Icon: GraduationCap, gradient: 'from-violet-500 to-purple-600' };
    case 'landlord':
      return { Icon: Home, gradient: 'from-amber-500 to-orange-600' };
    case 'contractor':
      return { Icon: HardHat, gradient: 'from-orange-500 to-red-600' };
    case 'other':
      return { Icon: LayoutGrid, gradient: 'from-fuchsia-500 to-pink-600' };
    default:
      return { Icon: Store, gradient: 'from-pink-500 to-rose-500' };
  }
}

function getPersonalRoleIcon(roleType?: string) {
  const lower = (roleType || '').toLowerCase();
  if (lower.includes('tenant') || lower.includes('rent')) return Home;
  if (lower.includes('student') || lower.includes('coach'))
    return GraduationCap;
  if (
    lower.includes('driver') ||
    lower.includes('courier') ||
    lower.includes('transport')
  )
    return Truck;
  if (lower.includes('employee') || lower.includes('office')) return Briefcase;
  if (lower.includes('worker') || lower.includes('site')) return HardHat;
  if (lower.includes('shop')) return Store;
  return UserCheck;
}

export const WorkspaceSwitcherModal: React.FC<WorkspaceSwitcherModalProps> = ({
  isOpen,
  onClose,
  initialTab,
  ownedShops,
  staffShops,
  personalStaffAccounts,
  activeShopId,
  activePersonalAccountId,
  activeUserType,
  userName,
  userEmail,
  defaultPhone = '',
  onSelectBusiness,
  onAddNewBusiness,
  onSelectStaffShop,
  onSelectPersonalStaffAccount,
  onCreatePersonalStaffAccount,
  onSelectPersonalStaff,
  onJoinShopByCode,
  onDeleteBusiness,
  onLeaveStaffShop,
  onDeletePersonalStaffAccount,
  onSignOut,
}) => {
  const [tab, setTab] = useState<'owner' | 'staff'>(initialTab);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showJoinForm, setShowJoinForm] = useState(false);
  const [syncTargetPersonal, setSyncTargetPersonal] =
    useState<PersonalStaffAccountDoc | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [joinPhone, setJoinPhone] = useState(defaultPhone);

  const [showCreatePersonalForm, setShowCreatePersonalForm] = useState(false);
  const [newWorkplaceName, setNewWorkplaceName] = useState('');
  const [newRoleType, setNewRoleType] = useState('Shop Staff');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab);
    setBusyId(null);
    setConfirmDeleteId(null);
    setShowJoinForm(false);
    setSyncTargetPersonal(null);
    setJoinCode('');
    setJoinPhone(defaultPhone || '');
    setShowCreatePersonalForm(false);
    setNewWorkplaceName('');
    setNewRoleType('Shop Staff');
    setErrorMsg('');
  }, [isOpen, initialTab, defaultPhone]);

  if (!isOpen) return null;

  const isBusy = busyId !== null;
  const totalStaffWorkspaces = staffShops.length + personalStaffAccounts.length;

  const handleOpenBusiness = async (item: UserShopSummary) => {
    setErrorMsg('');
    setBusyId(item.shop.shopId);
    try {
      await onSelectBusiness(item);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to open business right now.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenStaffShop = async (item: UserShopSummary) => {
    setErrorMsg('');
    setBusyId(item.shop.shopId);
    try {
      await onSelectStaffShop(item);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to open shop right now.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenPersonalAccount = async (item: PersonalStaffAccountDoc) => {
    setErrorMsg('');
    setBusyId(item.accountId);
    try {
      await onSelectPersonalStaffAccount(item);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to open account right now.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleCreatePersonalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPlace = newWorkplaceName.trim();
    if (!cleanPlace) {
      setErrorMsg(
        'Shop / Office / Rent Property का नाम लिखें (जैसे: Saree Sansar या Room Rent)'
      );
      return;
    }
    setErrorMsg('');
    setBusyId('__create_personal__');
    try {
      await onCreatePersonalStaffAccount(cleanPlace, newRoleType);
      setNewWorkplaceName('');
      setShowCreatePersonalForm(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'नया Personal Account बनाने में समस्या आई।'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenPersonalStaffFallback = async () => {
    setErrorMsg('');
    setBusyId('__personal__');
    try {
      await onSelectPersonalStaff();
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to open staff tracker.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = joinCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '');
    const cleanPhone = normalizeMobileNumber(joinPhone);
    if (!cleanCode) {
      setErrorMsg('Owner से मिला Join Code डालें (जैसे: SHOP-LF78A49Z)');
      return;
    }
    if (!isValidMobileNumber(cleanPhone)) {
      setErrorMsg('अपना 10-digit Mobile Number डालें।');
      return;
    }
    setErrorMsg('');
    setBusyId('__join__');
    try {
      await onJoinShopByCode(cleanCode, cleanPhone, syncTargetPersonal);
      setJoinCode('');
      setSyncTargetPersonal(null);
      setShowJoinForm(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Join Code नहीं मिला — Owner से सही code लें।'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDeleteBusiness = async (item: UserShopSummary) => {
    if (!onDeleteBusiness) return;
    setErrorMsg('');
    setBusyId(`del_${item.shop.shopId}`);
    try {
      await onDeleteBusiness(item);
      setConfirmDeleteId(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Shop delete करने में समस्या आई। दुबारा प्रयास करें।'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDeletePersonal = async (item: PersonalStaffAccountDoc) => {
    if (!onDeletePersonalStaffAccount) return;
    setErrorMsg('');
    setBusyId(`del_${item.accountId}`);
    try {
      await onDeletePersonalStaffAccount(item);
      setConfirmDeleteId(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Account delete करने में समस्या आई।'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmLeaveStaffShop = async (item: UserShopSummary) => {
    if (!onLeaveStaffShop) return;
    setErrorMsg('');
    setBusyId(`leave_${item.shop.shopId}`);
    try {
      await onLeaveStaffShop(item);
      setConfirmDeleteId(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Shop हटाने में समस्या आई। दुबारा प्रयास करें।'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Switch Business or Staff Workspace"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose && !isBusy) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-slate-950/28 p-4 backdrop-blur-[5px] pt-safe pb-safe"
    >
      <div className="flex w-full max-w-[386px] flex-col items-center gap-3">
        {/* Top Row: Close Button + Segmented Glass Switch (Businesses | Staff) */}
        <div className="flex w-full items-center gap-2">
          {onClose && (
            <button
              type="button"
              disabled={isBusy}
              onClick={onClose}
              aria-label="Close switcher"
              className="touch-manipulation flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/85 bg-white/85 text-slate-800 shadow-lg backdrop-blur-xl transition-colors hover:bg-white"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          )}

          <div className="grid flex-1 grid-cols-2 gap-1 rounded-full border border-white/85 bg-white/78 p-1 shadow-lg backdrop-blur-2xl">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setTab('owner');
                setErrorMsg('');
              }}
              className={`touch-manipulation h-9 rounded-full text-xs font-extrabold transition-all ${
                tab === 'owner'
                  ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-white/60'
              }`}
            >
              Businesses ({ownedShops.length})
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setTab('staff');
                setErrorMsg('');
              }}
              className={`touch-manipulation h-9 rounded-full text-xs font-extrabold transition-all ${
                tab === 'staff'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-white/60'
              }`}
            >
              Staff / Member ({totalStaffWorkspaces})
            </button>
          </div>
        </div>

        {/* Signed-in identity badge */}
        {(userName || userEmail) && (
          <div className="flex max-w-full items-center gap-2 rounded-full border border-white/85 bg-white/86 px-3.5 py-1.5 text-[11px] font-semibold text-slate-700 shadow-sm backdrop-blur-xl">
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
            <span className="truncate">
              {userName ? `${userName} · ` : ''}
              {userEmail}
            </span>
          </div>
        )}

        {/* Section Title Pill */}
        <div className="rounded-full border border-white/90 bg-white/90 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
          {tab === 'owner'
            ? ownedShops.length > 0
              ? 'अपना Shop / Business चुनें'
              : 'नया Business शुरू करें'
            : totalStaffWorkspaces > 0
              ? 'जिस Shop / Office / Property में जाना है उसे चुनें'
              : 'बिना Code अपना Account बनाएँ या Code से जुड़ें'}
        </div>

        {/* ============================================================ */}
        {/* TAB 1: OWNER / BUSINESSES POP-UP LIST                        */}
        {/* ============================================================ */}
        {tab === 'owner' ? (
          <div className="flex max-h-[54vh] w-full flex-col gap-2.5 overflow-y-auto px-0.5 py-0.5">
            {ownedShops.map((item) => {
              const biz = item.shop.businessProfile;
              const { Icon, gradient } = getBusinessTypeIcon(
                biz?.businessTypeId
              );
              const isCurrent =
                activeUserType !== 'staff' &&
                activeShopId === item.shop.shopId;
              const subTypeText =
                biz?.businessSubType ||
                biz?.businessTypeLabel ||
                (item.role === 'manager' ? 'Manager' : 'Shop');
              const isLoadingThis = busyId === item.shop.shopId;
              const isDeletingThis = busyId === `del_${item.shop.shopId}`;
              const isConfirmingDelete = confirmDeleteId === item.shop.shopId;
              const canDelete = item.role === 'owner' && Boolean(onDeleteBusiness);

              return (
                <div key={item.shop.shopId} className="w-full space-y-1.5">
                  <div
                    className={`flex min-h-[72px] w-full items-center gap-2 rounded-full border px-3 pr-3 text-slate-900 shadow-[0_18px_42px_-14px_rgba(15,23,42,0.28)] backdrop-blur-2xl transition-all ${
                      isCurrent
                        ? 'border-pink-400/90 bg-white/96 ring-2 ring-pink-500/20'
                        : 'border-white/85 bg-white/82 hover:bg-white/95'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleOpenBusiness(item)}
                      className="touch-manipulation group flex min-w-0 flex-1 items-center gap-3.5 py-2 text-left active:scale-[0.98] disabled:opacity-60"
                    >
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-white shadow-md ${gradient}`}
                      >
                        {isLoadingThis ? (
                          <Loader2 className="h-5 w-5 animate-spin" />
                        ) : (
                          <Icon className="h-5.5 w-5.5" />
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-display truncate text-[15.5px] font-extrabold text-slate-900">
                            {item.shop.name}
                          </span>
                          {item.role === 'manager' && (
                            <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-[9.5px] font-extrabold text-indigo-700">
                              Manager
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] font-semibold text-slate-600">
                          <span className="truncate">{subTypeText}</span>
                          {item.shop.joinCode && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-[10.5px] text-emerald-700">
                                {item.shop.joinCode}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    {canDelete && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={(e) => {
                          e.stopPropagation();
                          setErrorMsg('');
                          setConfirmDeleteId((prev) =>
                            prev === item.shop.shopId ? null : item.shop.shopId
                          );
                        }}
                        title={`Delete ${item.shop.name}`}
                        aria-label={`Delete ${item.shop.name}`}
                        className={`touch-manipulation flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-50 ${
                          isConfirmingDelete
                            ? 'bg-rose-600 text-white'
                            : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                        }`}
                      >
                        {isDeletingThis ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}

                    {isCurrent ? (
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                        <Check className="h-4 w-4" />
                      </span>
                    ) : (
                      <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
                    )}
                  </div>

                  {isConfirmingDelete && (
                    <div className="flex items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50/95 px-3.5 py-2.5 shadow-sm backdrop-blur-xl">
                      <p className="min-w-0 flex-1 text-[11.5px] font-bold leading-snug text-rose-800">
                        "{item.shop.name}" को हमेशा के लिए Delete करें?
                      </p>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="touch-manipulation rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleConfirmDeleteBusiness(item)}
                          className="touch-manipulation inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-extrabold text-white shadow-xs hover:bg-rose-700 disabled:opacity-60"
                        >
                          {isDeletingThis && (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          )}
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Add New Business Pill */}
            <button
              type="button"
              disabled={isBusy}
              onClick={onAddNewBusiness}
              className="touch-manipulation flex h-[56px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-pink-500 via-rose-500 to-fuchsia-600 px-5 text-[14px] font-extrabold text-white shadow-xl shadow-pink-500/35 transition-transform active:scale-[0.97] disabled:opacity-60"
            >
              <Plus className="h-5 w-5" />
              <span>नया Business जोड़ें (Shop · Factory · Office · Hotel)</span>
            </button>
          </div>
        ) : (
          /* ============================================================ */
          /* TAB 2: STAFF / MEMBER WORKPLACES (SYNCED + PRIVATE NO-CODE)  */
          /* ============================================================ */
          <div className="flex max-h-[56vh] w-full flex-col gap-2.5 overflow-y-auto px-0.5 py-0.5">
            {/* 2A. Owner-Synced Cloud Shops / Offices / Properties */}
            {staffShops.map((item) => {
              const biz = item.shop.businessProfile;
              const { Icon } = getBusinessTypeIcon(biz?.businessTypeId);
              const isCurrent =
                activeUserType === 'staff' && activeShopId === item.shop.shopId;
              const isLoadingThis = busyId === item.shop.shopId;
              const isLeavingThis = busyId === `leave_${item.shop.shopId}`;
              const isConfirmingLeave =
                confirmDeleteId === `staff_${item.shop.shopId}`;
              const shopTypeLabel =
                biz?.businessSubType || biz?.businessTypeLabel || 'Staff Member';

              return (
                <div key={item.shop.shopId} className="w-full space-y-1.5">
                  <div
                    className={`flex min-h-[70px] w-full items-center gap-2 rounded-full border px-3 pr-3 text-slate-900 shadow-[0_18px_42px_-14px_rgba(15,23,42,0.28)] backdrop-blur-2xl transition-all ${
                      isCurrent
                        ? 'border-emerald-400 bg-white/96 ring-2 ring-emerald-500/20'
                        : 'border-white/85 bg-white/84 hover:bg-white/95'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleOpenStaffShop(item)}
                      className="touch-manipulation group flex min-w-0 flex-1 items-center gap-3.5 py-2 text-left active:scale-[0.98] disabled:opacity-60"
                    >
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/30">
                        {isLoadingThis ? (
                          <Loader2 className="h-5 w-5 animate-spin" />
                        ) : biz?.businessTypeId ? (
                          <Icon className="h-5.5 w-5.5" />
                        ) : (
                          <UserCheck className="h-5.5 w-5.5" />
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-display truncate text-[15.5px] font-extrabold text-slate-900">
                            {item.shop.name}
                          </span>
                          <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[9.5px] font-extrabold text-emerald-700">
                            Synced
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] font-semibold text-slate-600">
                          <span className="truncate">{shopTypeLabel}</span>
                          {item.shop.joinCode && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-[10.5px] text-emerald-700">
                                {item.shop.joinCode}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    {onLeaveStaffShop && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setErrorMsg('');
                          setConfirmDeleteId((prev) =>
                            prev === `staff_${item.shop.shopId}`
                              ? null
                              : `staff_${item.shop.shopId}`
                          );
                        }}
                        title={`Remove ${item.shop.name}`}
                        aria-label={`Remove ${item.shop.name}`}
                        className={`touch-manipulation flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-50 ${
                          isConfirmingLeave
                            ? 'bg-rose-600 text-white'
                            : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                        }`}
                      >
                        {isLeavingThis ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}

                    {isCurrent ? (
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                        <Check className="h-4 w-4" />
                      </span>
                    ) : (
                      <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
                    )}
                  </div>

                  {isConfirmingLeave && (
                    <div className="flex items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50/95 px-3.5 py-2.5 shadow-sm backdrop-blur-xl">
                      <p className="min-w-0 flex-1 text-[11.5px] font-bold leading-snug text-rose-800">
                        "{item.shop.name}" को अपनी Staff लिस्ट से हटाएँ?
                      </p>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="touch-manipulation rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleConfirmLeaveStaffShop(item)}
                          className="touch-manipulation inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-extrabold text-white shadow-xs hover:bg-rose-700 disabled:opacity-60"
                        >
                          {isLeavingThis && (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          )}
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* 2B. Private Self-Created (No-Code) Staff Accounts — NOT synced until Code entered */}
            {personalStaffAccounts.map((item) => {
              const RoleIcon = getPersonalRoleIcon(item.roleType);
              const isCurrent =
                activeUserType === 'staff' &&
                !activeShopId &&
                activePersonalAccountId === item.accountId;
              const isLoadingThis = busyId === item.accountId;
              const isDeletingThis = busyId === `del_${item.accountId}`;
              const isConfirmingDelete = confirmDeleteId === item.accountId;

              return (
                <div key={item.accountId} className="w-full space-y-1.5">
                  <div
                    className={`flex min-h-[72px] w-full items-center gap-1.5 rounded-full border px-3 pr-3 text-slate-900 shadow-[0_18px_42px_-14px_rgba(15,23,42,0.24)] backdrop-blur-2xl transition-all ${
                      isCurrent
                        ? 'border-teal-400 bg-white/96 ring-2 ring-teal-500/20'
                        : 'border-white/85 bg-white/84 hover:bg-white/95'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleOpenPersonalAccount(item)}
                      className="touch-manipulation flex min-w-0 flex-1 items-center gap-3 py-2 text-left active:scale-[0.98] disabled:opacity-60"
                    >
                      <span className="flex h-11.5 w-11.5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-slate-700 to-slate-900 text-white shadow-md">
                        {isLoadingThis ? (
                          <Loader2 className="h-5 w-5 animate-spin" />
                        ) : (
                          <RoleIcon className="h-5 w-5" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-display truncate text-[15px] font-extrabold text-slate-900">
                          {item.workplace}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 truncate text-[10.5px] font-semibold text-slate-600">
                          <span className="truncate">{item.roleType}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 text-amber-700">
                            <CloudOff className="h-3 w-3 shrink-0" />
                            <span>Private (Sync नहीं)</span>
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* 1-Tap Link & Sync with Owner's Code */}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setSyncTargetPersonal(item);
                        setShowJoinForm(true);
                        setShowCreatePersonalForm(false);
                        setErrorMsg('');
                      }}
                      title="Owner का Code डालकर Sync करें"
                      className="touch-manipulation inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 text-[11px] font-extrabold text-emerald-700 ring-1 ring-emerald-200 transition-colors hover:bg-emerald-100 active:scale-[0.96] disabled:opacity-60"
                    >
                      <Link2 className="h-3 w-3" />
                      <span>Sync</span>
                    </button>

                    {onDeletePersonalStaffAccount && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setErrorMsg('');
                          setConfirmDeleteId((prev) =>
                            prev === item.accountId ? null : item.accountId
                          );
                        }}
                        title={`Delete ${item.workplace}`}
                        aria-label={`Delete ${item.workplace}`}
                        className={`touch-manipulation flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-50 ${
                          isConfirmingDelete
                            ? 'bg-rose-600 text-white'
                            : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                        }`}
                      >
                        {isDeletingThis ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}

                    {isCurrent && (
                      <span className="flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full bg-teal-600 text-white shadow-xs">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>

                  {isConfirmingDelete && (
                    <div className="flex items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50/95 px-3.5 py-2.5 shadow-sm backdrop-blur-xl">
                      <p className="min-w-0 flex-1 text-[11.5px] font-bold leading-snug text-rose-800">
                        "{item.workplace}" account को Delete करें?
                      </p>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="touch-manipulation rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleConfirmDeletePersonal(item)}
                          className="touch-manipulation inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-extrabold text-white shadow-xs hover:bg-rose-700 disabled:opacity-60"
                        >
                          {isDeletingThis && (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          )}
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* 2C. Create New Private (No-Code) Account Inline Form */}
            {!showCreatePersonalForm ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setShowCreatePersonalForm(true);
                  setShowJoinForm(false);
                  setSyncTargetPersonal(null);
                  setErrorMsg('');
                }}
                className="touch-manipulation flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-600 px-5 text-[13.5px] font-extrabold text-white shadow-xl shadow-emerald-500/30 transition-transform active:scale-[0.97] disabled:opacity-60"
              >
                <Plus className="h-4.5 w-4.5" />
                <span>नया Account बनाएँ (बिना Code · खुद के लिए)</span>
              </button>
            ) : (
              <form
                onSubmit={(e) => void handleCreatePersonalSubmit(e)}
                className="w-full space-y-2.5 rounded-[26px] border border-white/90 bg-white/92 p-3.5 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.28)] backdrop-blur-2xl"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-extrabold text-slate-800">
                    नया Personal Account (बिना Code)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreatePersonalForm(false);
                      setErrorMsg('');
                    }}
                    className="text-[11px] font-bold text-slate-500 hover:text-slate-800"
                  >
                    Cancel
                  </button>
                </div>

                <input
                  type="text"
                  value={newWorkplaceName}
                  onChange={(e) => {
                    setNewWorkplaceName(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="नाम (जैसे: Saree Sansar · Apex Office · Room Rent)"
                  aria-label="Workplace or Property Name"
                  className="h-11 w-full rounded-full border border-slate-200 bg-white px-4 text-[13.5px] font-semibold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                />

                <div className="flex flex-wrap gap-1.5">
                  {PERSONAL_STAFF_ROLE_PILLS.map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setNewRoleType(role)}
                      className={`touch-manipulation rounded-full px-3 py-1 text-[11px] font-bold transition-all ${
                        newRoleType === role
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>

                <p className="px-1 text-[10.5px] leading-snug text-slate-500">
                  ये data सिर्फ आपके पास Private रहेगा (Shop से Sync नहीं होगा)। बाद में जब चाहें Code डालकर Owner के साथ Sync कर सकते हैं।
                </p>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="touch-manipulation flex h-11 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 text-sm font-extrabold text-white shadow-md active:scale-[0.98] disabled:opacity-60"
                >
                  {busyId === '__create_personal__' && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <span>Create &amp; Open</span>
                </button>
              </form>
            )}

            {/* 2D. Join / Sync with Owner's Shop Code Inline Glass Form */}
            {!showJoinForm ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setSyncTargetPersonal(null);
                  setShowJoinForm(true);
                  setShowCreatePersonalForm(false);
                  setErrorMsg('');
                }}
                className="touch-manipulation flex h-[50px] w-full items-center justify-center gap-2 rounded-full border border-white/90 bg-white/88 px-5 text-[13px] font-extrabold text-slate-900 shadow-md backdrop-blur-2xl transition-all hover:bg-white active:scale-[0.97] disabled:opacity-60"
              >
                <Link2 className="h-4 w-4 text-emerald-600" />
                <span>Code से Shop / Office जुड़ें (Live Sync)</span>
              </button>
            ) : (
              <form
                onSubmit={(e) => void handleJoinSubmit(e)}
                className="w-full space-y-2 rounded-[26px] border border-white/90 bg-white/92 p-3.5 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.28)] backdrop-blur-2xl"
              >
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="truncate text-xs font-extrabold text-slate-800">
                    {syncTargetPersonal
                      ? `"${syncTargetPersonal.workplace}" को Code से Sync करें`
                      : 'Owner / Landlord का Join Code डालें'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowJoinForm(false);
                      setSyncTargetPersonal(null);
                      setErrorMsg('');
                    }}
                    className="shrink-0 text-[11px] font-bold text-slate-500 hover:text-slate-800"
                  >
                    Cancel
                  </button>
                </div>
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Code (जैसे: SHOP-LF78A49Z)"
                  aria-label="Join Code"
                  className="h-11 w-full rounded-full border border-slate-200 bg-white px-4 font-mono text-[13px] font-bold uppercase tracking-wider text-slate-900 placeholder:font-sans placeholder:font-medium placeholder:tracking-normal placeholder:normal-case placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                />
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={joinPhone}
                  onChange={(e) =>
                    setJoinPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                  }
                  placeholder="अपना 10-Digit Mobile Number"
                  aria-label="10-Digit Mobile Number"
                  className="h-11 w-full rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                />
                {syncTargetPersonal && (
                  <p className="px-1 text-[10.5px] leading-snug text-emerald-700">
                    Code जुड़ते ही "{syncTargetPersonal.workplace}" की आपकी recorded Attendance, Salary &amp; Ledger इस Shop से अपने आप Sync हो जाएगी।
                  </p>
                )}
                <button
                  type="submit"
                  disabled={isBusy}
                  className="touch-manipulation flex h-11 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 text-sm font-extrabold text-white shadow-md active:scale-[0.98] disabled:opacity-60"
                >
                  {busyId === '__join__' && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <span>
                    {syncTargetPersonal
                      ? 'Verify & Sync Now'
                      : 'Verify & Join'}
                  </span>
                </button>
              </form>
            )}

            {/* Legacy quick fallback only if zero accounts exist yet */}
            {totalStaffWorkspaces === 0 && !showCreatePersonalForm && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleOpenPersonalStaffFallback()}
                className="touch-manipulation flex h-[48px] w-full items-center justify-between gap-3 rounded-full border border-white/85 bg-white/75 px-4 text-left text-slate-700 shadow-sm backdrop-blur-2xl transition-all hover:bg-white active:scale-[0.98] disabled:opacity-60"
              >
                <span className="text-xs font-bold">
                  सीधे Default Personal Tracker खोलें
                </span>
                {busyId === '__personal__' ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-emerald-600" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                )}
              </button>
            )}
          </div>
        )}

        {errorMsg && (
          <p className="w-full rounded-full border border-rose-200 bg-rose-50/95 px-4 py-2 text-center text-xs font-bold text-rose-600 shadow-xs">
            {errorMsg}
          </p>
        )}

        {/* Subtle Sign Out Pill when opened post-login */}
        {onSignOut && (
          <button
            type="button"
            disabled={isBusy}
            onClick={onSignOut}
            className="touch-manipulation inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/75 px-4 py-1.5 text-[11.5px] font-bold text-slate-700 shadow-xs backdrop-blur-md transition-colors hover:bg-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out / Switch Login</span>
          </button>
        )}
      </div>
    </div>
  );
};
