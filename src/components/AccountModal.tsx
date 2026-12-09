import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Crown,
  ImagePlus,
  Pencil,
  Phone,
  Plus,
  Sparkles,
  Store,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { Account, LocalShop, ShopRole, UserAccountType } from '../types';
import {
  EMOJI_PRESETS,
  isValidMobileNumber,
  normalizeMobileNumber,
  resizeSquareAvatar,
} from '../utils/hazri';
import {
  BusinessDomainConfig,
  getDomainConfigById,
} from '../utils/businessDomain';
import { Avatar } from './Avatar';

interface AccountModalProps {
  isOpen: boolean;
  initialMode: 'list' | 'add' | 'edit';
  accounts: Account[];
  currentAccount: Account;
  cloudRole?: ShopRole | null;
  canManageStaff?: boolean;
  userType?: UserAccountType;
  localShops?: LocalShop[];
  activeShopId?: string;
  activeShopName?: string;
  ownerPhone?: string;
  shopViewMode?: 'all' | 'single';
  onSelectAllStaff?: () => void;
  onClose: () => void;
  onSelectAccount: (id: string) => void;
  onSaveAccount: (
    mode: 'add' | 'edit',
    payload: {
      id?: string;
      name: string;
      ph: string;
      em: string;
      photo: string;
      emo: string;
      ownerPhone?: string;
    }
  ) => Promise<void> | void;
  onDeleteAccount: (id: string) => void;
  onSwitchLocalShop?: (shopId: string) => void;
  onCreateLocalShop?: (payload: {
    shopName: string;
    ownerName: string;
    ownerPhone: string;
  }) => void;
  onOpenStoryComposer: () => void;
  onOpenStoryViewer: (accountId: string) => void;
  onOpenShopTeam?: () => void;
  domain?: BusinessDomainConfig;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  initialMode,
  accounts,
  currentAccount,
  cloudRole,
  canManageStaff,
  userType = 'staff',
  localShops = [],
  activeShopId = '',
  activeShopName = '',
  ownerPhone = '',
  shopViewMode = 'single',
  onSelectAllStaff,
  onClose,
  onSelectAccount,
  onSaveAccount,
  onDeleteAccount,
  onSwitchLocalShop,
  onCreateLocalShop,
  onOpenStoryComposer,
  onOpenStoryViewer,
  onOpenShopTeam,
  domain,
}) => {
  const activeDomain = domain || getDomainConfigById();
  const isCloudStaff = cloudRole === 'staff';
  const isCloudMode = Boolean(cloudRole);
  const isStaffRole = isCloudMode ? isCloudStaff : userType === 'staff';
  const allowManageStaff =
    !isStaffRole && (isCloudMode ? Boolean(canManageStaff) : true);

  const [mode, setMode] = useState<'list' | 'add' | 'edit' | 'newShop'>(
    initialMode
  );
  const [editId, setEditId] = useState<string>(currentAccount.id);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [ownerPhoneInput, setOwnerPhoneInput] = useState('');
  const [email, setEmail] = useState('');
  const [photo, setPhoto] = useState('');
  const [emo, setEmo] = useState('');
  const [newShopName, setNewShopName] = useState('');
  const [newShopOwnerName, setNewShopOwnerName] = useState('');
  const [newShopOwnerPhone, setNewShopOwnerPhone] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [photoHint, setPhotoHint] = useState(
    'Or pick an avatar icon below if no photo is selected'
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const populateForm = (acct: Account | null) => {
    setFormError('');
    setPhotoHint('Or pick an avatar icon below if no photo is selected');
    setOwnerPhoneInput(ownerPhone || '');
    if (acct) {
      setEditId(acct.id);
      setName(acct.name);
      setPhone(acct.ph || '');
      setEmail(acct.em || '');
      setPhoto(acct.photo || '');
      setEmo(acct.emo || '');
    } else {
      setName('');
      setPhone('');
      setEmail('');
      setPhoto('');
      setEmo('');
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const effectiveMode =
      !allowManageStaff && initialMode === 'add' ? 'edit' : initialMode;
    setMode(effectiveMode);
    setConfirmDeleteId(null);
    setFormError('');
    if (effectiveMode === 'edit') {
      populateForm(currentAccount);
    } else if (effectiveMode === 'add') {
      populateForm(null);
    }
  }, [isOpen, initialMode, currentAccount, allowManageStaff, ownerPhone]);

  useEffect(() => {
    if (!confirmDeleteId) return;
    const t = setTimeout(() => setConfirmDeleteId(null), 3000);
    return () => clearTimeout(t);
  }, [confirmDeleteId]);

  if (!isOpen) return null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoHint('Loading photo…');
    try {
      const dataUrl = await resizeSquareAvatar(file);
      setPhoto(dataUrl);
      setEmo('');
      setPhotoHint('✓ Photo ready — tap Save to apply');
    } catch {
      setPhotoHint('✖ Could not load this image, please try another');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError('Please enter a name');
      return;
    }

    const cleanPhone = normalizeMobileNumber(phone);
    const cleanOwnerPhone = normalizeMobileNumber(
      ownerPhoneInput || ownerPhone
    );

    if (mode === 'add') {
      // Adding a staff member to a shop requires BOTH shopkeeper and staff 10-digit mobile numbers!
      if (!isValidMobileNumber(cleanOwnerPhone)) {
        setFormError(
          `Please enter a valid 10-digit mobile number for the ${activeDomain.ownerLabel.toLowerCase()} first`
        );
        return;
      }
      if (!isValidMobileNumber(cleanPhone)) {
        setFormError(
          `A valid 10-digit ${activeDomain.entitySingular.toLowerCase()} mobile number is required to add and verify`
        );
        return;
      }
      const dupStaff = accounts.find(
        (a) =>
          a.roleLabel !== 'owner' &&
          normalizeMobileNumber(a.ph) === cleanPhone
      );
      if (dupStaff) {
        setFormError(
          `This mobile number is already linked to "${dupStaff.name}"`
        );
        return;
      }
    } else if (phone.trim() && !isValidMobileNumber(cleanPhone)) {
      setFormError('Please enter a valid 10-digit mobile number');
      return;
    }

    setSaving(true);
    try {
      await onSaveAccount(mode === 'add' ? 'add' : 'edit', {
        id: mode === 'edit' ? editId : undefined,
        name: trimmed,
        ph: cleanPhone || phone.trim(),
        em: email.trim(),
        photo,
        emo,
        ownerPhone: mode === 'add' ? cleanOwnerPhone : undefined,
      });
      if (mode === 'add' || isStaffRole) {
        onClose();
      } else {
        setMode('list');
      }
    } catch (err) {
      setFormError((err as Error)?.message || 'Could not save account');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateLocalShopSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const sName = newShopName.trim();
    const oName = newShopOwnerName.trim();
    const oPhone = normalizeMobileNumber(newShopOwnerPhone);
    if (!sName || !oName) {
      setFormError('Please enter both shop name and owner name');
      return;
    }
    if (newShopOwnerPhone.trim() && !isValidMobileNumber(oPhone)) {
      setFormError('Please enter a valid 10-digit mobile number');
      return;
    }
    onCreateLocalShop?.({
      shopName: sName,
      ownerName: oName,
      ownerPhone: oPhone,
    });
    setNewShopName('');
    setNewShopOwnerName('');
    setNewShopOwnerPhone('');
    setMode('list');
  };

  const editingTarget =
    mode === 'edit'
      ? accounts.find((a) => a.id === editId) || currentAccount
      : null;

  const previewInitial = (name.trim().charAt(0) || '+').toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 pb-safe shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />

        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display truncate text-base font-bold text-slate-900 dark:text-white">
              {mode === 'add'
                ? activeDomain.addEntityLabel
                : mode === 'edit'
                  ? 'Edit Profile'
                  : mode === 'newShop'
                    ? `Add Another ${activeDomain.placeSingular}`
                    : isStaffRole
                      ? `My ${activeDomain.entitySingular} Account`
                      : activeShopName
                        ? `${activeShopName} — ${activeDomain.entityPlural}`
                        : `${activeDomain.placeSingular} & ${activeDomain.entityPlural}`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Local Multi-Place Switcher */}
        {!isCloudMode &&
          !isStaffRole &&
          mode === 'list' &&
          localShops.length > 0 && (
            <div
              className={`mt-3 space-y-2 rounded-2xl border p-3 ${activeDomain.theme.accentSoftBorder} ${activeDomain.theme.accentSoftBg}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[11px] font-bold ${activeDomain.theme.accentSoftText}`}>
                  Your {activeDomain.placePlural} ({localShops.length})
                </span>
                {onCreateLocalShop && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormError('');
                      setNewShopName('');
                      setNewShopOwnerName(currentAccount.name || '');
                      setNewShopOwnerPhone(ownerPhone || '');
                      setMode('newShop');
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${activeDomain.theme.accentBg} ${activeDomain.theme.accentBgHover}`}
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add {activeDomain.placeSingular}</span>
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {localShops.map((sh) => {
                  const isActive = sh.id === activeShopId;
                  return (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() => onSwitchLocalShop?.(sh.id)}
                      className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold transition-colors ${
                        isActive
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      <Store className="h-3.5 w-3.5 shrink-0" />
                      <span className="max-w-[130px] truncate">{sh.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

        {/* Account List */}
        {mode === 'list' && (
          <div className="mt-4 space-y-2.5">
            {isStaffRole && (
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 px-3 py-2 text-[11px] leading-relaxed text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
                As staff, you have <strong>1 personal account</strong>. Tap the
                edit button anytime to update your name, photo, or mobile number.
              </div>
            )}

            {!isStaffRole && onSelectAllStaff && (
              <button
                type="button"
                onClick={() => {
                  onSelectAllStaff();
                  onClose();
                }}
                className={`touch-manipulation flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                  shopViewMode === 'all'
                    ? `${activeDomain.theme.accentBg} border-transparent shadow-xs`
                    : `${activeDomain.theme.accentSoftBorder} ${activeDomain.theme.accentSoftBg} ${activeDomain.theme.accentSoftText}`
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    shopViewMode === 'all'
                      ? 'bg-white/20 text-white'
                      : activeDomain.theme.iconBg
                  }`}
                >
                  <Users className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold">
                      {activeDomain.allEntitiesLabel} Overview
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        shopViewMode === 'all'
                          ? 'bg-white/20 text-white'
                          : 'bg-black/5 dark:bg-white/10'
                      }`}
                    >
                      {accounts.filter((a) => a.roleLabel !== 'owner').length ||
                        accounts.length}{' '}
                      {activeDomain.entityPlural}
                    </span>
                  </div>
                  <div
                    className={`mt-0.5 truncate text-xs ${
                      shopViewMode === 'all'
                        ? 'text-white/85'
                        : 'opacity-80'
                    }`}
                  >
                    Combined {activeDomain.tabs.duty}, {activeDomain.tabs.salary} &amp;{' '}
                    {activeDomain.tabs.ledger}
                  </div>
                </div>
              </button>
            )}

            {accounts.map((acct, idx) => {
              const isCurrent =
                !( !isStaffRole && onSelectAllStaff && shopViewMode === 'all') &&
                acct.id === currentAccount.id;
              const showContact = Boolean(acct.ph || acct.em);
              const isConfirming = confirmDeleteId === acct.id;
              const isOwnerAcct = acct.roleLabel === 'owner';
              const isPhoneVerified =
                !isOwnerAcct &&
                isValidMobileNumber(acct.ph) &&
                isValidMobileNumber(ownerPhone);

              return (
                <div
                  key={acct.id}
                  className={`flex items-center gap-2 rounded-xl border p-1.5 ${
                    isCurrent
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="pl-1.5">
                    <Avatar
                      account={acct}
                      index={idx}
                      size="sm"
                      onClick={() => {
                        onOpenStoryViewer(acct.id);
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectAccount(acct.id);
                      onClose();
                    }}
                    className={`flex min-w-0 flex-1 items-center rounded-lg px-2 py-2 text-left transition-colors ${
                      isCurrent
                        ? 'text-white'
                        : 'text-slate-900 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold">
                          {acct.name}
                        </span>
                        {!isStaffRole && (
                          <span
                            className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              isOwnerAcct
                                ? isCurrent
                                  ? 'bg-amber-400/25 text-amber-100'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                                : isCurrent
                                  ? 'bg-white/20 text-white'
                                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                            }`}
                          >
                            {isOwnerAcct ? (
                              <>
                                <Crown className="h-2.5 w-2.5" />
                                <span>{activeDomain.ownerLabel}</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-2.5 w-2.5" />
                                <span>{activeDomain.entitySingular}</span>
                              </>
                            )}
                          </span>
                        )}
                      </div>
                      <div
                        className={`mt-0.5 flex flex-wrap items-center gap-1.5 truncate text-xs ${
                          isCurrent
                            ? 'text-indigo-100'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {showContact && (
                          <span className="font-mono-num">
                            {acct.ph || ''}
                            {acct.ph && acct.em ? ' · ' : ''}
                            {acct.em || ''}
                          </span>
                        )}
                        {isPhoneVerified && (
                          <span
                            className={`inline-flex items-center gap-0.5 text-[10px] font-semibold ${
                              isCurrent
                                ? 'text-emerald-200'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Verified</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!isCurrent) onSelectAccount(acct.id);
                      populateForm(acct);
                      setMode('edit');
                    }}
                    aria-label={`Edit ${acct.name}`}
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors ${
                      isCurrent
                        ? 'text-white/90 hover:bg-white/15'
                        : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>

                  {allowManageStaff && accounts.length > 1 && !isOwnerAcct && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isConfirming) {
                          onDeleteAccount(acct.id);
                          setConfirmDeleteId(null);
                        } else {
                          setConfirmDeleteId(acct.id);
                        }
                      }}
                      aria-label={`Delete ${acct.name}`}
                      className={`flex h-10 shrink-0 items-center justify-center rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                        isConfirming
                          ? 'bg-red-600 text-white'
                          : isCurrent
                            ? 'text-white/90 hover:bg-white/15'
                            : 'text-slate-500 hover:bg-slate-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-slate-800'
                      }`}
                    >
                      {isConfirming ? 'Confirm?' : <Trash2 className="h-4 w-4" />}
                    </button>
                  )}
                </div>
              );
            })}

            <div className="pt-2">
              {allowManageStaff ? (
                <button
                  type="button"
                  onClick={() => {
                    populateForm(null);
                    setMode('add');
                  }}
                  className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold ${activeDomain.theme.accentBg} ${activeDomain.theme.accentBgHover}`}
                >
                  <Plus className="h-4 w-4" />
                  <span>{activeDomain.addEntityLabel}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenShopTeam?.();
                  }}
                  className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold ${activeDomain.theme.accentBg} ${activeDomain.theme.accentBgHover}`}
                >
                  <Store className="h-4 w-4" />
                  <span>Join {activeDomain.placeSingular}</span>
                </button>
              )}
            </div>

            {onOpenShopTeam && allowManageStaff && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenShopTeam();
                }}
                className={`flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${activeDomain.theme.accentSoftBorder} ${activeDomain.theme.accentSoftBg} ${activeDomain.theme.accentSoftText}`}
              >
                <Store className="h-4 w-4" />
                <span>
                  Online {activeDomain.placeSingular} Sync / Link{' '}
                  {activeDomain.entitySingular}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenStoryComposer();
              }}
              className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Sparkles className="h-4 w-4" />
              <span>Add Status / Reel</span>
            </button>
          </div>
        )}

        {/* Create Second Local Shop Form (Shopkeeper only) */}
        {mode === 'newShop' && !isCloudMode && !isStaffRole && (
          <form onSubmit={handleCreateLocalShopSubmit} className="mt-4 space-y-3">
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs leading-relaxed text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
              Creates a separate <strong>{activeDomain.placeSingular}</strong>{' '}
              with its own {activeDomain.entityPlural.toLowerCase()},{' '}
              {activeDomain.tabs.salary.toLowerCase()}, and ledger records.
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {activeDomain.placeSingular} Name{' '}
                <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={newShopName}
                onChange={(e) => setNewShopName(e.target.value)}
                placeholder={activeDomain.copy.workplaceNamePlaceholder}
                required
                autoFocus
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {activeDomain.ownerLabel} Name{' '}
                <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={newShopOwnerName}
                onChange={(e) => setNewShopOwnerName(e.target.value)}
                placeholder="e.g. Ramesh Gupta"
                required
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {activeDomain.ownerLabel} Mobile Number (Optional now)
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={14}
                value={newShopOwnerPhone}
                onChange={(e) => setNewShopOwnerPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono-num text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            {formError && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
                {formError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  setMode('list');
                }}
                className="min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Back
              </button>
              <button
                type="submit"
                className={`min-h-[46px] rounded-xl px-4 py-2.5 text-sm font-semibold ${activeDomain.theme.accentBg} ${activeDomain.theme.accentBgHover}`}
              >
                Create {activeDomain.placeSingular}
              </button>
            </div>
          </form>
        )}

        {/* Add Staff / Edit Profile Form */}
        {(mode === 'add' || mode === 'edit') && (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            {mode === 'add' && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                <div className="flex items-center gap-1.5 font-bold">
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  <span>Mobile Number Verification Required</span>
                </div>
                <p className="mt-1 text-[11px]">
                  {activeDomain.copy.addMemberHint}
                </p>
              </div>
            )}

            {/* Avatar & Upload Controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-indigo-600 text-2xl font-bold text-white">
                {photo ? (
                  <img
                    src={photo}
                    alt="Preview"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{emo || previewInitial}</span>
                )}
              </div>

              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <ImagePlus className="h-4 w-4" />
                <span>Choose Photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>

              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <Camera className="h-4 w-4" />
                <span>Camera</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="user"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>

              {photo && (
                <button
                  type="button"
                  onClick={() => setPhoto('')}
                  className="min-h-[40px] rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Remove
                </button>
              )}
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              {photoHint}
            </p>

            {/* Emoji Selector */}
            <div className="flex flex-wrap gap-2">
              {EMOJI_PRESETS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => {
                    setEmo((prev) => (prev === e ? '' : e));
                    setPhoto('');
                  }}
                  className={`flex h-10 w-10 items-center justify-center rounded-full border text-xl transition-transform active:scale-95 ${
                    emo === e
                      ? 'border-indigo-600 ring-2 ring-indigo-600 dark:border-indigo-400 dark:ring-indigo-400'
                      : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'
                  }`}
                >
                  {e}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {mode === 'add'
                  ? activeDomain.copy.addMemberNameLabel
                  : 'Full Name'}{' '}
                <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  mode === 'add'
                    ? activeDomain.copy.addMemberNamePlaceholder
                    : 'Your name'
                }
                required
                autoFocus
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            {/* Ask for Owner's mobile once if not already saved */}
            {mode === 'add' && !isValidMobileNumber(ownerPhone) && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {activeDomain.ownerLabel} Mobile Number (10 digits){' '}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={14}
                  value={ownerPhoneInput}
                  onChange={(e) => setOwnerPhoneInput(e.target.value)}
                  placeholder={`${activeDomain.ownerLabel} 10-digit mobile number`}
                  required
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono-num text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {mode === 'add'
                  ? activeDomain.copy.addMemberPhoneLabel
                  : 'Mobile Number (Optional)'}{' '}
                {mode === 'add' && <span className="text-red-500">*</span>}
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={14}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={
                  mode === 'add'
                    ? `${activeDomain.entitySingular} 10-digit mobile number`
                    : '10-digit mobile number'
                }
                required={mode === 'add'}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono-num text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            {(!isCloudMode || !isCloudStaff) && (
              <div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Gmail / Email (optional)"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                {isCloudMode && (
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {activeDomain.copy.addMemberHint}
                  </p>
                )}
              </div>
            )}

            {formError && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
                {formError}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  if (isStaffRole) {
                    onClose();
                  } else {
                    setMode('list');
                  }
                }}
                className="min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={saving}
                className={`min-h-[46px] rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60 ${activeDomain.theme.accentBg} ${activeDomain.theme.accentBgHover}`}
              >
                {saving
                  ? 'Saving…'
                  : mode === 'add'
                    ? activeDomain.addEntityLabel
                    : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
