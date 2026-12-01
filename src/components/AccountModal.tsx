import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Crown,
  ImagePlus,
  Lock,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { Account, LocalShop, ShopRole, UserAccountType } from '../types';
import {
  EMOJI_PRESETS,
  isValidMobileNumber,
  normalizeMobileNumber,
  resizeSquareAvatar,
} from '../utils/hazri';
import { Avatar } from './Avatar';

interface AccountModalProps {
  isOpen: boolean;
  initialMode: 'list' | 'add' | 'edit';
  accounts: Account[];
  currentAccount: Account;
  unlockedIds: Record<string, boolean>;
  cloudRole?: ShopRole | null;
  canManageStaff?: boolean;
  userType?: UserAccountType;
  localShops?: LocalShop[];
  activeShopId?: string;
  activeShopName?: string;
  ownerPhone?: string;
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
      passcode?: string;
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
  onOpenSecurity: () => void;
  onOpenShopTeam?: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  initialMode,
  accounts,
  currentAccount,
  unlockedIds,
  cloudRole,
  canManageStaff,
  userType = 'staff',
  localShops = [],
  activeShopId = '',
  activeShopName = '',
  ownerPhone = '',
  onClose,
  onSelectAccount,
  onSaveAccount,
  onDeleteAccount,
  onSwitchLocalShop,
  onCreateLocalShop,
  onOpenStoryComposer,
  onOpenStoryViewer,
  onOpenSecurity,
  onOpenShopTeam,
}) => {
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
  const [pin, setPin] = useState('');
  const [photo, setPhoto] = useState('');
  const [emo, setEmo] = useState('');
  const [newShopName, setNewShopName] = useState('');
  const [newShopOwnerName, setNewShopOwnerName] = useState('');
  const [newShopOwnerPhone, setNewShopOwnerPhone] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [photoHint, setPhotoHint] = useState(
    'फोटो न खुले तो नीचे से कोई निशान चुन लें'
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const populateForm = (acct: Account | null) => {
    setPin('');
    setFormError('');
    setPhotoHint('फोटो न खुले तो नीचे से कोई निशान चुन लें');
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
    setPhotoHint('फोटो पढ़ रहे हैं…');
    try {
      const dataUrl = await resizeSquareAvatar(file);
      setPhoto(dataUrl);
      setEmo('');
      setPhotoHint('✔ फोटो मिल गई, अब सेव दबाएं');
    } catch {
      setPhotoHint('✖ यह फोटो नहीं खुली, दूसरी चुनें');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError('कृपया नाम लिखें');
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
          'स्टाफ़ जोड़ने के लिए पहले दुकान मालिक का 10 अंकों का मोबाइल नंबर डालना अनिवार्य है'
        );
        return;
      }
      if (!isValidMobileNumber(cleanPhone)) {
        setFormError(
          'दुकान में स्टाफ़ जोड़ने व वेरिफ़ाई करने के लिए स्टाफ़ का 10 अंकों का मोबाइल नंबर अनिवार्य है'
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
          `यह मोबाइल नंबर पहले से "${dupStaff.name}" के स्टाफ़ अकाउंट में जुड़ा है`
        );
        return;
      }
    } else if (phone.trim() && !isValidMobileNumber(cleanPhone)) {
      setFormError('कृपया सही 10 अंकों का मोबाइल नंबर डालें');
      return;
    }

    const trimmedPass = pin.trim();
    setSaving(true);
    try {
      await onSaveAccount(mode === 'add' ? 'add' : 'edit', {
        id: mode === 'edit' ? editId : undefined,
        name: trimmed,
        ph: cleanPhone || phone.trim(),
        em: email.trim(),
        photo,
        emo,
        passcode: trimmedPass.length >= 4 ? trimmedPass : undefined,
        ownerPhone: mode === 'add' ? cleanOwnerPhone : undefined,
      });
      if (mode === 'add' || isStaffRole) {
        onClose();
      } else {
        setMode('list');
      }
    } catch (err) {
      setFormError((err as Error)?.message || 'सेव करने में समस्या आई');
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
      setFormError('कृपया नई दुकान का नाम और मालिक का नाम दोनों लिखें');
      return;
    }
    if (newShopOwnerPhone.trim() && !isValidMobileNumber(oPhone)) {
      setFormError('मोबाइल नंबर डाल रहे हैं तो सही 10 अंकों का नंबर डालें');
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
            <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
              {mode === 'add'
                ? 'दुकान में नया स्टाफ़ जोड़ें'
                : mode === 'edit'
                  ? 'प्रोफ़ाइल बदलें'
                  : mode === 'newShop'
                    ? 'दूसरी दुकान का अकाउंट बनाएं'
                    : isStaffRole
                      ? 'मेरा स्टाफ़ अकाउंट'
                      : activeShopName
                        ? `${activeShopName} — मालिक व स्टाफ़`
                        : 'दुकान मालिक व स्टाफ़'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="बंद करें"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Local Multi-Shop Switcher for Shopkeeper */}
        {!isCloudMode &&
          !isStaffRole &&
          mode === 'list' &&
          localShops.length > 0 && (
            <div className="mt-3 space-y-2 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3 dark:border-indigo-900/60 dark:bg-indigo-950/30">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-indigo-900 dark:text-indigo-200">
                  आपकी दुकानें ({localShops.length})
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
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                  >
                    <Plus className="h-3 w-3" />
                    <span>दूसरी दुकान जोड़ें</span>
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
                स्टाफ़ के रूप में आपका सिर्फ़ <strong>1 अकाउंट</strong> होता है।
                आप पेंसिल आइकन से इसी का नाम, फ़ोटो या नंबर कभी भी बदल सकते हैं।
              </div>
            )}

            {accounts.map((acct, idx) => {
              const isCurrent = acct.id === currentAccount.id;
              const hasLock = Boolean(acct.e2ee?.enabled || acct.pin);
              const isLockedAcct = hasLock && !unlockedIds[acct.id];
              const showContact = (acct.ph || acct.em) && !isLockedAcct;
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
                        if (!isLockedAcct) {
                          onOpenStoryViewer(acct.id);
                        } else {
                          onSelectAccount(acct.id);
                          onClose();
                        }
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
                                <span>मालिक</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-2.5 w-2.5" />
                                <span>स्टाफ़</span>
                              </>
                            )}
                          </span>
                        )}
                        {hasLock && (
                          <ShieldCheck
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isCurrent
                                ? 'text-emerald-200'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          />
                        )}
                      </div>
                      {isLockedAcct ? (
                        <div
                          className={`truncate text-[11px] ${
                            isCurrent
                              ? 'text-indigo-100'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          🔒 Encrypted — खोलने के लिए पासकोड डालें
                        </div>
                      ) : (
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
                              <span>वेरिफ़ाइड</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </button>

                  {!isLockedAcct ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          if (!isCurrent) onSelectAccount(acct.id);
                          populateForm(acct);
                          setMode('edit');
                        }}
                        aria-label={`${acct.name} संपादित करें`}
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
                          aria-label={`${acct.name} हटाएं`}
                          className={`flex h-10 shrink-0 items-center justify-center rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                            isConfirming
                              ? 'bg-red-600 text-white'
                              : isCurrent
                                ? 'text-white/90 hover:bg-white/15'
                                : 'text-slate-500 hover:bg-slate-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-slate-800'
                          }`}
                        >
                          {isConfirming ? 'पक्का?' : <Trash2 className="h-4 w-4" />}
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectAccount(acct.id);
                        onClose();
                      }}
                      aria-label={`${acct.name} लॉक है — खोलें`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Lock className="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}

            <div className="grid grid-cols-2 gap-2 pt-2">
              {allowManageStaff ? (
                <button
                  type="button"
                  onClick={() => {
                    populateForm(null);
                    setMode('add');
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-4 w-4" />
                  <span>स्टाफ़ जोड़ें</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenShopTeam?.();
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Store className="h-4 w-4" />
                  <span>दुकान से जुड़ें</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSecurity();
                }}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-950"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>E2EE सुरक्षा</span>
              </button>
            </div>

            {onOpenShopTeam && allowManageStaff && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenShopTeam();
                }}
                className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200"
              >
                <Store className="h-4 w-4" />
                <span>ऑनलाइन Shop Sync / पहले से बने स्टाफ़ को जोड़ें</span>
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
              <span>Status / Reel लगाएं</span>
            </button>
          </div>
        )}

        {/* Create Second Local Shop Form (Shopkeeper only) */}
        {mode === 'newShop' && !isCloudMode && !isStaffRole && (
          <form onSubmit={handleCreateLocalShopSubmit} className="mt-4 space-y-3">
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs leading-relaxed text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
              आपकी दूसरी दुकान के लिए अलग <strong>दुकान मालिक अकाउंट</strong> बनेगा,
              जिसमें उस दुकान के अलग स्टाफ़, हाज़िरी और हिसाब रहेंगे।
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                दूसरी दुकान का नाम <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={newShopName}
                onChange={(e) => setNewShopName(e.target.value)}
                placeholder="जैसे: शर्मा गारमेंट्स — ब्रांच 2"
                required
                autoFocus
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                इस दुकान के मालिक का नाम <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={newShopOwnerName}
                onChange={(e) => setNewShopOwnerName(e.target.value)}
                placeholder="जैसे: रमेश गुप्ता"
                required
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                मालिक का मोबाइल नंबर (अभी Optional, स्टाफ़ जोड़ते समय ज़रूरी)
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={14}
                value={newShopOwnerPhone}
                onChange={(e) => setNewShopOwnerPhone(e.target.value)}
                placeholder="10 अंकों का मोबाइल नंबर"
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
                वापस
              </button>
              <button
                type="submit"
                className="min-h-[46px] rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                दुकान बनाएं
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
                  <span>मोबाइल नंबर वेरिफ़िकेशन अनिवार्य है</span>
                </div>
                <p className="mt-1 text-[11px]">
                  दुकान से स्टाफ़ जोड़ते समय <strong>मालिक</strong> और{' '}
                  <strong>स्टाफ़</strong> दोनों का 10 अंकों का मोबाइल नंबर ज़रूरी
                  है। अगर स्टाफ़ ने पहले से खुद का अकाउंट बना रखा है, तो इसी नंबर
                  से वेरिफ़ाई होकर वे आपकी शॉप से जुड़ जाएंगे।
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
                <span>फोटो चुनें</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>

              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <Camera className="h-4 w-4" />
                <span>कैमरा</span>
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
                  हटाएं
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
                {mode === 'add' ? 'स्टाफ़ का नाम' : 'नाम'}{' '}
                <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={mode === 'add' ? 'जैसे: मोहन यादव' : 'आपका नाम'}
                required
                autoFocus
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            {/* Shopkeeper's own compulsory mobile number when adding Staff */}
            {mode === 'add' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  दुकान मालिक का मोबाइल नंबर (10 अंक){' '}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={14}
                  value={ownerPhoneInput}
                  onChange={(e) => setOwnerPhoneInput(e.target.value)}
                  placeholder="मालिक का 10 अंकों का मोबाइल नंबर"
                  required
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono-num text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {mode === 'add'
                  ? 'स्टाफ़ का मोबाइल नंबर (10 अंक)'
                  : 'मोबाइल नंबर (Optional)'}{' '}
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
                    ? 'स्टाफ़ का 10 अंकों का मोबाइल नंबर (अनिवार्य)'
                    : '10 अंकों का मोबाइल नंबर'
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
                    स्टाफ़ अपने मोबाइल नंबर या इस Gmail से जुड़ते ही अपना डेटा खुद देख सकेगा।
                  </p>
                )}
              </div>
            )}

            {!isCloudMode &&
              (mode === 'add' ? (
                <input
                  type="password"
                  autoComplete="new-password"
                  maxLength={24}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Encryption Passcode (कम से कम 4 अंक/अक्षर — वैकल्पिक)"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSecurity();
                  }}
                  className="flex min-h-[42px] w-full items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                >
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4" />
                    <span>
                      {editingTarget?.e2ee?.enabled
                        ? 'AES-256 E2EE Lock चालू है — बदलें'
                        : 'Encryption Passcode / E2EE Lock लगाएं'}
                    </span>
                  </span>
                  <span>खोलें →</span>
                </button>
              ))}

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
                वापस
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[46px] rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving
                  ? 'सेव हो रहा है…'
                  : mode === 'add'
                    ? 'स्टाफ़ जोड़ें'
                    : 'सेव करें'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
