import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Crown,
  ImagePlus,
  IndianRupee,
  Mail,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Store,
  Trash2,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Account,
  LocalShop,
  SalaryRule,
  ShopRole,
  ShopTradeType,
  UserAccountType,
} from '../types';
import {
  DEFAULT_26_SALARY_RULE,
  EMOJI_PRESETS,
  buildFixedDaysSalaryRule,
  formatRs,
  formatSalaryRuleLabel,
  isShopSalaryRuleConfirmed,
  isValidMobileNumber,
  markShopSalaryRuleConfirmed,
  normalizeMobileNumber,
  readStaffSalaryInputFromSalMap,
  resizeSquareAvatar,
} from '../utils/hazri';
import {
  BusinessDomainConfig,
  getDomainConfigById,
} from '../utils/businessDomain';
import { SHOP_TRADE_TYPE_OPTIONS } from '../utils/businessCatalog';
import { Avatar } from './Avatar';
import { ShopSalaryRuleModal } from './ShopSalaryRuleModal';
import {
  FloatingHeaderRow,
  FloatingPopupOverlay,
  FloatingSecondaryPill,
  floatingPillToggleClass,
} from './FloatingGlassPrimitives';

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
  ) => Promise<void> | void;
  onDeleteAccount: (id: string) => void;
  onSwitchLocalShop?: (shopId: string) => void;
  onCreateLocalShop?: (payload: {
    shopName: string;
    ownerName: string;
    ownerPhone: string;
    defaultSalaryRule?: SalaryRule;
    tradeType?: ShopTradeType;
  }) => void;
  onDeleteLocalShop?: (shopId: string) => void;
  salaryRuleShopKey?: string;
  shopDefaultSalaryRule?: SalaryRule;
  onChangeShopDefaultSalaryRule?: (
    rule: SalaryRule,
    options?: { setAsDefault?: boolean; applyToAllStaff?: boolean }
  ) => void;
  onOpenStoryComposer: () => void;
  onOpenStoryViewer: (accountId: string) => void;
  onOpenShopTeam?: () => void;
  domain?: BusinessDomainConfig;
  currentYM?: string;
}

const POST_SUGGESTIONS_BY_DOMAIN: Record<string, string[]> = {
  factory: ['Machine Operator', 'Helper', 'Driver', 'Supervisor', 'Packer', 'Loader'],
  transport: ['Delivery Rider', 'Truck / Van Driver', 'Booking Clerk', 'Loader / Helper', 'Hub Supervisor', 'Dispatcher'],
  office: ['Computer Operator', 'Accountant', 'Receptionist', 'Sales Executive', 'Driver', 'Manager'],
  company: ['Computer Operator', 'Accountant', 'Sales Executive', 'Manager', 'Technician', 'Driver'],
  clinic: ['Compounder', 'Nurse', 'Receptionist', 'Lab Technician', 'Driver', 'Helper'],
  default: ['Salesman', 'Driver', 'Computer Operator', 'Cashier', 'Helper', 'Delivery Boy'],
};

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
  onDeleteLocalShop,
  salaryRuleShopKey = '',
  shopDefaultSalaryRule,
  onChangeShopDefaultSalaryRule,
  onOpenStoryComposer,
  onOpenStoryViewer,
  onOpenShopTeam,
  domain,
  currentYM,
}) => {
  const activeDomain = domain || getDomainConfigById();
  const resolvedYM =
    currentYM ||
    (() => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    })();
  const postSuggestions =
    POST_SUGGESTIONS_BY_DOMAIN[activeDomain.id] ||
    POST_SUGGESTIONS_BY_DOMAIN.default;
  const isCloudStaff = cloudRole === 'staff';
  const isCloudMode = Boolean(cloudRole);
  const isStaffRole = isCloudMode ? isCloudStaff : userType === 'staff';
  const allowManageStaff =
    !isStaffRole && (isCloudMode ? Boolean(canManageStaff) : true);

  const [mode, setMode] = useState<'list' | 'add' | 'edit' | 'newShop'>(
    initialMode
  );
  const [activeSegment, setActiveSegment] = useState<'details' | 'allowances'>(
    'details'
  );
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const [editId, setEditId] = useState<string>(currentAccount.id);
  const [name, setName] = useState('');
  const [post, setPost] = useState('');
  const [salaryType, setSalaryType] = useState<'monthly' | 'daily'>('monthly');
  const [salaryAmount, setSalaryAmount] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [photo, setPhoto] = useState('');
  const [emo, setEmo] = useState('');

  // Per-staff TA / DA / Sales Commission controls (blank by default; never auto-filled)
  const [enableTa, setEnableTa] = useState(false);
  const [taMode, setTaMode] = useState<'monthly' | 'per_day'>('monthly');
  const [taAmount, setTaAmount] = useState('');
  const [enableDa, setEnableDa] = useState(false);
  const [daPercent, setDaPercent] = useState('');
  const [enableCommission, setEnableCommission] = useState(false);
  const [commissionRate, setCommissionRate] = useState('');

  const [newShopName, setNewShopName] = useState('');
  const [newShopOwnerName, setNewShopOwnerName] = useState('');
  const [newShopOwnerPhone, setNewShopOwnerPhone] = useState('');
  const [newShopTradeType, setNewShopTradeType] =
    useState<ShopTradeType>('retailer');
  const [newShopSalaryRule, setNewShopSalaryRule] = useState<SalaryRule>(
    DEFAULT_26_SALARY_RULE
  );
  const [salaryRulePickerTarget, setSalaryRulePickerTarget] = useState<
    null | 'newShop' | 'firstStaff'
  >(null);
  const [showFirstTimeRuleStep, setShowFirstTimeRuleStep] = useState(false);
  const [quickPreset, setQuickPreset] = useState<
    'calendar_days' | 'working_days' | 'fixed_30' | 'fixed_26'
  >('fixed_26');
  const [quickSundayPaid, setQuickSundayPaid] = useState(false);
  const [confirmDeleteShopId, setConfirmDeleteShopId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [photoHint, setPhotoHint] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const populateForm = (acct: Account | null) => {
    setFormError('');
    setPhotoHint('');
    setActiveSegment('details');
    setShowEmojiPicker(false);
    if (acct) {
      setEditId(acct.id);
      setName(acct.name);
      setPost(acct.post || '');
      const existingSal = readStaffSalaryInputFromSalMap(acct.sal, resolvedYM);
      setSalaryType(existingSal.salaryType);
      setSalaryAmount(existingSal.amount > 0 ? String(existingSal.amount) : '');
      setPhone(acct.ph || '');
      setEmail(acct.em || '');
      setPhoto(acct.photo || '');
      setEmo(acct.emo || '');
      setEnableTa(Boolean(acct.taEnabled));
      setTaMode(acct.taMode === 'per_day' ? 'per_day' : 'monthly');
      setTaAmount(
        acct.taEnabled && (acct.taAmount || 0) > 0 ? String(acct.taAmount) : ''
      );
      setEnableDa(Boolean(acct.daEnabled));
      setDaPercent(
        acct.daEnabled && (acct.daPercent || 0) > 0 ? String(acct.daPercent) : ''
      );
      setEnableCommission(Boolean(acct.commissionEnabled));
      setCommissionRate(
        acct.commissionEnabled && (acct.commissionRate || 0) > 0
          ? String(acct.commissionRate)
          : ''
      );
    } else {
      setName('');
      setPost('');
      setSalaryType('monthly');
      setSalaryAmount('');
      setPhone('');
      setEmail('');
      setPhoto('');
      setEmo('');
      setEnableTa(false);
      setTaMode('monthly');
      setTaAmount('');
      setEnableDa(false);
      setDaPercent('');
      setEnableCommission(false);
      setCommissionRate('');
    }
  };

  const resolvedShopRuleKey = salaryRuleShopKey || activeShopId || '';
  const nonOwnerStaffCount = accounts.filter(
    (a) => a.roleLabel !== 'owner'
  ).length;

  const shouldPromptFirstTimeSalaryRule = () =>
    activeDomain.mode === 'payroll' &&
    allowManageStaff &&
    Boolean(onChangeShopDefaultSalaryRule) &&
    Boolean(resolvedShopRuleKey) &&
    nonOwnerStaffCount === 0 &&
    !isShopSalaryRuleConfirmed(resolvedShopRuleKey);

  const initQuickRuleDraft = (rule: SalaryRule) => {
    if (rule.basis === 'calendar_days') {
      setQuickPreset('calendar_days');
      setQuickSundayPaid(rule.sundayPaid !== false);
    } else if (rule.basis === 'working_days') {
      setQuickPreset('working_days');
      setQuickSundayPaid(false);
    } else if (rule.customDays === 30) {
      setQuickPreset('fixed_30');
      setQuickSundayPaid(Boolean(rule.sundayPaid));
    } else {
      setQuickPreset('fixed_26');
      setQuickSundayPaid(Boolean(rule.sundayPaid));
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const effectiveMode =
      !allowManageStaff && initialMode === 'add' ? 'edit' : initialMode;
    setMode(effectiveMode);
    setConfirmDeleteId(null);
    setFormError('');
    setNewShopTradeType('retailer');
    setNewShopSalaryRule(DEFAULT_26_SALARY_RULE);
    setSalaryRulePickerTarget(null);
    if (effectiveMode === 'edit') {
      setShowFirstTimeRuleStep(false);
      populateForm(currentAccount);
    } else if (effectiveMode === 'add') {
      populateForm(null);
      const needsPrompt = shouldPromptFirstTimeSalaryRule();
      setShowFirstTimeRuleStep(needsPrompt);
      if (needsPrompt) {
        initQuickRuleDraft(shopDefaultSalaryRule || DEFAULT_26_SALARY_RULE);
      }
    } else {
      setShowFirstTimeRuleStep(false);
    }
  }, [isOpen, initialMode, currentAccount, allowManageStaff, resolvedShopRuleKey]);

  useEffect(() => {
    if (!confirmDeleteId) return;
    const t = setTimeout(() => setConfirmDeleteId(null), 3000);
    return () => clearTimeout(t);
  }, [confirmDeleteId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !salaryRulePickerTarget) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, salaryRulePickerTarget]);

  if (!isOpen) return null;

  const editingTarget =
    mode === 'edit'
      ? accounts.find((a) => a.id === editId) || currentAccount
      : null;

  const showAllowanceTab =
    allowManageStaff &&
    (mode === 'add' || (mode === 'edit' && editingTarget?.roleLabel !== 'owner'));

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoHint('Loading photo…');
    try {
      const dataUrl = await resizeSquareAvatar(file);
      setPhoto(dataUrl);
      setEmo('');
      setPhotoHint('Photo ready');
    } catch {
      setPhotoHint('Could not load this image');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const trimmed = name.trim();
    if (!trimmed) {
      setActiveSegment('details');
      setFormError('Please enter staff name');
      return;
    }

    const cleanPhone = normalizeMobileNumber(phone);

    if (phone.trim() && !isValidMobileNumber(cleanPhone)) {
      setActiveSegment('details');
      setFormError('Please enter a valid 10-digit mobile number (or leave blank)');
      return;
    }

    if (mode === 'add' && isValidMobileNumber(cleanPhone)) {
      const dupStaff = accounts.find(
        (a) =>
          a.roleLabel !== 'owner' &&
          normalizeMobileNumber(a.ph) === cleanPhone
      );
      if (dupStaff) {
        setActiveSegment('details');
        setFormError(
          `This mobile number is already linked to "${dupStaff.name}"`
        );
        return;
      }
    }

    const parsedTa = enableTa ? Math.max(0, Math.round(Number(taAmount) || 0)) : 0;
    const parsedDa = enableDa
      ? Math.max(0, Math.min(100, Number(daPercent) || 0))
      : 0;
    const parsedCommRate = enableCommission
      ? Math.max(0, Math.min(100, Number(commissionRate) || 0))
      : 0;
    const parsedSalary = Math.max(0, Math.round(Number(salaryAmount) || 0));

    setSaving(true);
    try {
      await onSaveAccount(mode === 'add' ? 'add' : 'edit', {
        id: mode === 'edit' ? editId : undefined,
        name: trimmed,
        post: post.trim(),
        ph: cleanPhone || '',
        em: email.trim(),
        photo,
        emo,
        ...(showAllowanceTab
          ? {
              salaryType,
              salaryAmount: parsedSalary > 0 ? parsedSalary : undefined,
              taEnabled: enableTa,
              taAmount: parsedTa,
              taMode: enableTa ? taMode : 'monthly',
              daEnabled: enableDa,
              daPercent: parsedDa,
              commissionEnabled: enableCommission,
              commissionRate: parsedCommRate,
            }
          : {}),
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
      defaultSalaryRule: newShopSalaryRule,
      tradeType: newShopTradeType,
    });
    setNewShopName('');
    setNewShopOwnerName('');
    setNewShopOwnerPhone('');
    setNewShopTradeType('retailer');
    setNewShopSalaryRule(DEFAULT_26_SALARY_RULE);
    setMode('list');
  };

  const resolvedDateParts = resolvedYM.split('-');
  const ruleYear = Number(resolvedDateParts[0]) || new Date().getFullYear();
  const ruleMonthIndex = Math.max(
    0,
    Math.min(11, (Number(resolvedDateParts[1]) || new Date().getMonth() + 1) - 1)
  );
  const ruleDaysInMonth = new Date(ruleYear, ruleMonthIndex + 1, 0).getDate();
  let ruleWorkingDays = 0;
  for (let d = 1; d <= ruleDaysInMonth; d++) {
    if (new Date(ruleYear, ruleMonthIndex, d).getDay() !== 0) ruleWorkingDays++;
  }
  const effectiveShopRule = shopDefaultSalaryRule || DEFAULT_26_SALARY_RULE;

  const previewInitial = (name.trim().charAt(0) || '+').toUpperCase();

  // =========================================================================
  // FLOATING FROSTED-GLASS PILL POPUP (3rd Pic Layout) for Add Staff / Edit / New Shop
  // =========================================================================
  if (mode === 'add' || mode === 'edit' || mode === 'newShop') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          mode === 'add'
            ? activeDomain.addEntityLabel
            : mode === 'newShop'
              ? `Add ${activeDomain.placeSingular}`
              : 'Edit Profile'
        }
        onClick={onClose}
        className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-slate-950/28 px-4 py-6 backdrop-blur-[6px] pt-safe pb-safe"
      >
        {mode === 'newShop' && !isCloudMode && !isStaffRole ? (
          <form
            onSubmit={handleCreateLocalShopSubmit}
            onClick={(e) => e.stopPropagation()}
            className="my-auto flex w-full max-w-[366px] flex-col items-center gap-3"
          >
            {/* Row 1: Floating Back + Title Pill */}
            <div className="flex w-full items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  setMode('list');
                }}
                aria-label="Back"
                className="touch-manipulation flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/85 bg-white/92 text-slate-900 shadow-[0_14px_32px_-12px_rgba(15,23,42,0.28)] backdrop-blur-2xl transition-transform active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="flex h-11 flex-1 items-center justify-center rounded-full border border-white/85 bg-white/88 px-5 text-[13.5px] font-bold text-slate-900 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
                Add Another {activeDomain.placeSingular}
              </div>
            </div>

            <label className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-50 text-[#ff2b7a]">
                <Building2 className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                  {activeDomain.placeSingular} Name *
                </span>
                <input
                  type="text"
                  value={newShopName}
                  onChange={(e) => setNewShopName(e.target.value)}
                  placeholder={activeDomain.copy.workplaceNamePlaceholder}
                  required
                  autoFocus
                  className="w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                />
              </span>
            </label>

            <label className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fuchsia-50 text-fuchsia-600">
                <User className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                  {activeDomain.ownerLabel} Name *
                </span>
                <input
                  type="text"
                  value={newShopOwnerName}
                  onChange={(e) => setNewShopOwnerName(e.target.value)}
                  placeholder="e.g. Ramesh Gupta"
                  required
                  className="w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                />
              </span>
            </label>

            <label className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-600">
                <Phone className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                  {activeDomain.ownerLabel} Mobile Number (Optional)
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={14}
                  value={newShopOwnerPhone}
                  onChange={(e) => setNewShopOwnerPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="font-mono-num w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-sans placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                />
              </span>
            </label>

            {/* Trade / Shop Business Type Selector */}
            <div className="w-full rounded-[24px] border border-white/90 bg-white/94 p-3 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-[10.5px] font-bold tracking-wide text-slate-500 uppercase">
                  Shop / Trade Type
                </span>
                <span className="text-[10.5px] font-bold text-[#ff2b7a]">
                  Cash Galla & Retail Hub
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SHOP_TRADE_TYPE_OPTIONS.map((opt) => {
                  const active = newShopTradeType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setNewShopTradeType(opt.id)}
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

            {/* Independent Default Salary Rule for New Shop */}
            <button
              type="button"
              onClick={() => setSalaryRulePickerTarget('newShop')}
              className="touch-manipulation flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 text-left shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-colors hover:bg-white"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                <SlidersHorizontal className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                  {activeDomain.placeSingular} Default Salary Rule
                </span>
                <span className="block truncate text-[13px] font-bold text-slate-900">
                  {formatSalaryRuleLabel(
                    newShopSalaryRule,
                    ruleWorkingDays,
                    ruleDaysInMonth
                  )}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700">
                <span>Change</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </button>

            {formError && (
              <p className="w-full rounded-full border border-rose-200 bg-rose-50/95 px-4 py-2 text-center text-xs font-semibold text-rose-700 shadow-sm">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="touch-manipulation mt-1 flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#ff2a78] via-[#ec22a1] to-[#c026d3] px-5 text-[15px] font-bold text-white shadow-[0_18px_38px_-10px_rgba(236,34,161,0.52)] transition-transform active:scale-[0.98]"
            >
              <Check className="h-4.5 w-4.5" />
              <span>Create {activeDomain.placeSingular}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFormError('');
                setMode('list');
              }}
              className="touch-manipulation inline-flex h-10 items-center rounded-full border border-white/90 bg-white/86 px-5 text-[12.5px] font-semibold text-slate-600 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur-2xl transition-transform active:scale-95"
            >
              Cancel
            </button>
          </form>
        ) : mode === 'add' && showFirstTimeRuleStep ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="my-auto flex w-full max-w-[368px] flex-col items-center gap-3"
          >
            {/* Row 1: Floating Back + Compact 1-Time Title Pill */}
            <div className="flex w-full items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="touch-manipulation flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/85 bg-white/92 text-slate-900 shadow-[0_14px_32px_-12px_rgba(15,23,42,0.28)] backdrop-blur-2xl transition-transform active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full border border-white/85 bg-white/90 px-4 text-[13px] font-bold text-slate-900 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
                <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600" />
                <span>Default Salary Rule</span>
              </div>
            </div>

            {/* Compact 1-Screen Quick Rule Card (No scrolling, zero friction) */}
            <div className="w-full space-y-3 rounded-[28px] border border-white/90 bg-white/94 p-4 shadow-[0_18px_44px_-14px_rgba(15,23,42,0.26)] backdrop-blur-2xl">
              <div>
                <div className="text-[14px] font-extrabold text-slate-900">
                  Set a default salary rule before adding staff
                </div>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                  {activeShopName
                    ? `${activeShopName} के लिए सिर्फ 1 बार चुनें — बाद में Salary टैब से बदल सकते हैं।`
                    : 'सिर्फ 1 बार चुनें — बाद में Salary टैब से कभी भी बदल सकते हैं।'}
                </p>
              </div>

              {/* Quick Sunday Toggle (only when not Working Days) */}
              {quickPreset !== 'working_days' && (
                <div className="grid grid-cols-2 gap-1 rounded-full bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setQuickSundayPaid(false)}
                    className={`touch-manipulation rounded-full py-1.5 text-[11.5px] font-bold transition-all ${
                      !quickSundayPaid
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Sunday Unpaid
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickSundayPaid(true)}
                    className={`touch-manipulation rounded-full py-1.5 text-[11.5px] font-bold transition-all ${
                      quickSundayPaid
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Sunday Paid
                  </button>
                </div>
              )}

              {/* 4 Quick Presets in exact user sequence: 31, 27, 30, 26 */}
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    {
                      key: 'calendar_days',
                      title: `${ruleDaysInMonth} दिन (Month)`,
                      sub: 'महीने के असली दिन',
                    },
                    {
                      key: 'working_days',
                      title: `${ruleWorkingDays} दिन (Working)`,
                      sub: 'रविवार छोड़कर',
                    },
                    {
                      key: 'fixed_30',
                      title: '30 Days Fixed',
                      sub: 'हर महीने 30 दिन',
                    },
                    {
                      key: 'fixed_26',
                      title: '26 Days Fixed',
                      sub: 'दुकान के लिए आम',
                    },
                  ] as const
                ).map((item) => {
                  const active = quickPreset === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setQuickPreset(item.key)}
                      className={`touch-manipulation flex flex-col items-start rounded-2xl border px-3 py-2.5 text-left transition-all active:scale-[0.97] ${
                        active
                          ? 'border-indigo-600 bg-indigo-600 text-white shadow-[0_10px_22px_-8px_rgba(79,70,229,0.55)]'
                          : 'border-slate-200 bg-slate-50/90 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="text-[12.5px] font-extrabold leading-tight">
                          {item.title}
                        </span>
                        {active && <Check className="h-3.5 w-3.5 shrink-0 stroke-[3]" />}
                      </div>
                      <span
                        className={`mt-0.5 text-[10px] font-medium ${
                          active ? 'text-indigo-100' : 'text-slate-500'
                        }`}
                      >
                        {item.sub}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Compact link for Custom / Daily Wages (only if needed) */}
              <button
                type="button"
                onClick={() => setSalaryRulePickerTarget('firstStaff')}
                className="touch-manipulation flex w-full items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-[11.5px] font-bold text-slate-700 transition-colors hover:bg-slate-100"
              >
                <span>Custom Days / Daily Wages (दिहाड़ी)</span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              </button>
            </div>

            {/* 1-Tap Save & Continue to Add Staff */}
            <button
              type="button"
              onClick={() => {
                const chosenRule: SalaryRule =
                  quickPreset === 'calendar_days'
                    ? { basis: 'calendar_days', sundayPaid: quickSundayPaid }
                    : quickPreset === 'working_days'
                      ? { basis: 'working_days' }
                      : quickPreset === 'fixed_30'
                        ? buildFixedDaysSalaryRule(30, quickSundayPaid)
                        : buildFixedDaysSalaryRule(26, quickSundayPaid);
                onChangeShopDefaultSalaryRule?.(chosenRule, {
                  setAsDefault: true,
                  applyToAllStaff: true,
                });
                if (resolvedShopRuleKey) {
                  markShopSalaryRuleConfirmed(resolvedShopRuleKey);
                }
                setShowFirstTimeRuleStep(false);
              }}
              className="touch-manipulation flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#ff2a78] via-[#ec22a1] to-[#c026d3] px-5 text-[14.5px] font-bold text-white shadow-[0_18px_38px_-10px_rgba(236,34,161,0.52)] transition-transform active:scale-[0.98]"
            >
              <Check className="h-4.5 w-4.5" />
              <span>Save &amp; Continue to Add Staff</span>
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="my-auto flex w-full max-w-[366px] flex-col items-center gap-3"
          >
            {/* Row 1: Floating Circular Back Pill + Segmented Switcher Pill */}
            <div className="flex w-full items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="touch-manipulation flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/85 bg-white/92 text-slate-900 shadow-[0_14px_32px_-12px_rgba(15,23,42,0.28)] backdrop-blur-2xl transition-transform active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>

              {showAllowanceTab ? (
                <div className="grid flex-1 grid-cols-2 rounded-full border border-white/85 bg-white/80 p-1 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
                  <button
                    type="button"
                    onClick={() => setActiveSegment('details')}
                    className={`touch-manipulation h-9 rounded-full text-[13px] font-bold transition-all ${
                      activeSegment === 'details'
                        ? 'bg-[#ff2b7a] text-white shadow-[0_10px_22px_-6px_rgba(255,43,122,0.58)]'
                        : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    {mode === 'add' ? activeDomain.addEntityLabel : 'Edit Staff'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSegment('allowances')}
                    className={`touch-manipulation h-9 rounded-full text-[13px] font-bold transition-all ${
                      activeSegment === 'allowances'
                        ? 'bg-[#ff2b7a] text-white shadow-[0_10px_22px_-6px_rgba(255,43,122,0.58)]'
                        : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    TA / DA
                  </button>
                </div>
              ) : (
                <div className="flex h-11 flex-1 items-center justify-center rounded-full border border-white/85 bg-white/88 px-5 text-[13.5px] font-bold text-slate-900 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
                  {mode === 'add' ? activeDomain.addEntityLabel : 'Edit Profile'}
                </div>
              )}
            </div>

            {/* ===================== STAFF DETAILS PILLS ===================== */}
            {activeSegment === 'details' && (
              <div className="flex w-full flex-col items-center gap-2.5">
                {/* Compact Floating Avatar + Photo / Camera / Icon Pills */}
                <div className="flex w-full items-center justify-center gap-2">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-gradient-to-br from-[#ff2a78] to-[#9333ea] text-lg font-bold text-white shadow-[0_12px_26px_-10px_rgba(236,34,161,0.55)]">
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

                  <label className="touch-manipulation inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-white/90 bg-white/92 px-3.5 text-[12px] font-bold text-slate-800 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-transform active:scale-95">
                    <ImagePlus className="h-3.5 w-3.5 text-[#ff2b7a]" />
                    <span>Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>

                  <label className="touch-manipulation inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-white/90 bg-white/92 px-3.5 text-[12px] font-bold text-slate-800 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-transform active:scale-95">
                    <Camera className="h-3.5 w-3.5 text-fuchsia-600" />
                    <span>Camera</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="user"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => setShowEmojiPicker((v) => !v)}
                    aria-label="Pick avatar icon"
                    className={`touch-manipulation inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-transform active:scale-95 ${
                      showEmojiPicker || emo
                        ? 'border-[#ff2b7a] bg-[#ff2b7a] text-white shadow-[0_10px_22px_-8px_rgba(255,43,122,0.55)]'
                        : 'border-white/90 bg-white/92 text-slate-700 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl'
                    }`}
                  >
                    <Smile className="h-4 w-4" />
                  </button>
                </div>

                {photoHint && (
                  <p className="rounded-full bg-white/85 px-3 py-0.5 text-[11px] font-semibold text-slate-700 backdrop-blur-xl">
                    {photoHint}
                  </p>
                )}

                {showEmojiPicker && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 py-0.5">
                    {EMOJI_PRESETS.map((e) => (
                      <button
                        key={e}
                        type="button"
                        onClick={() => {
                          setEmo((prev) => (prev === e ? '' : e));
                          setPhoto('');
                          setShowEmojiPicker(false);
                        }}
                        className={`touch-manipulation flex h-10 w-10 items-center justify-center rounded-full border text-xl transition-transform active:scale-95 ${
                          emo === e
                            ? 'border-[#ff2b7a] bg-white ring-2 ring-[#ff2b7a]'
                            : 'border-white/90 bg-white/92 shadow-sm backdrop-blur-xl'
                        }`}
                      >
                        {e}
                      </button>
                    ))}
                    {photo && (
                      <button
                        type="button"
                        onClick={() => {
                          setPhoto('');
                          setShowEmojiPicker(false);
                        }}
                        className="touch-manipulation h-9 rounded-full border border-white/90 bg-white/92 px-3 text-[11px] font-bold text-rose-600 shadow-sm"
                      >
                        Remove Photo
                      </button>
                    )}
                  </div>
                )}

                {/* Staff Name Pill */}
                <label className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-50 text-[#ff2b7a]">
                    <User className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                      {mode === 'add'
                        ? activeDomain.copy.addMemberNameLabel
                        : 'Full Name'}{' '}
                      *
                    </span>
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
                      className="w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                    />
                  </span>
                </label>

                {/* Staff Post / Designation Pill + Quick Suggestions */}
                <label className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                    <Briefcase className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                      Post / Designation (Optional)
                    </span>
                    <input
                      type="text"
                      maxLength={80}
                      value={post}
                      onChange={(e) => setPost(e.target.value)}
                      placeholder={`e.g. ${postSuggestions.slice(0, 2).join(', ')}`}
                      className="w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                    />
                  </span>
                </label>

                <div className="flex w-full items-center gap-1.5 overflow-x-auto px-0.5 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {postSuggestions.map((item) => {
                    const active = post.trim().toLowerCase() === item.toLowerCase();
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setPost(active ? '' : item)}
                        className={`touch-manipulation shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition-all active:scale-95 ${
                          active
                            ? 'border-transparent bg-[#ff2b7a] text-white shadow-[0_8px_18px_-6px_rgba(255,43,122,0.55)]'
                            : 'border-white/90 bg-white/88 text-slate-700 shadow-sm backdrop-blur-xl hover:bg-white'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>

                {/* Salary Pill with Inline Monthly / Daily Switch */}
                {showAllowanceTab && (
                  <div className="flex min-h-[56px] w-full items-center gap-2.5 rounded-full border border-white/90 bg-white/94 px-3.5 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                      <IndianRupee className="h-4 w-4" />
                    </span>
                    <label className="min-w-0 flex-1">
                      <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                        {salaryType === 'monthly'
                          ? 'Monthly Salary (₹)'
                          : 'Daily Rate (₹ / Day)'}
                      </span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        step={salaryType === 'monthly' ? 500 : 50}
                        value={salaryAmount}
                        onChange={(e) => setSalaryAmount(e.target.value)}
                        placeholder={salaryType === 'monthly' ? 'e.g. 12000' : 'e.g. 500'}
                        className="font-mono-num w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-sans placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                      />
                    </label>
                    <div className="flex shrink-0 items-center rounded-full bg-slate-100/95 p-0.5">
                      <button
                        type="button"
                        onClick={() => setSalaryType('monthly')}
                        className={`touch-manipulation rounded-full px-2.5 py-1.5 text-[11px] font-bold transition-all ${
                          salaryType === 'monthly'
                            ? 'bg-[#ff2b7a] text-white shadow-[0_6px_14px_-4px_rgba(255,43,122,0.55)]'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Monthly
                      </button>
                      <button
                        type="button"
                        onClick={() => setSalaryType('daily')}
                        className={`touch-manipulation rounded-full px-2.5 py-1.5 text-[11px] font-bold transition-all ${
                          salaryType === 'daily'
                            ? 'bg-[#ff2b7a] text-white shadow-[0_6px_14px_-4px_rgba(255,43,122,0.55)]'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Daily
                      </button>
                    </div>
                  </div>
                )}

                {/* Staff Mobile Number Pill (Staff's own mobile ONLY — never Owner's) */}
                <label className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-600">
                    <Phone className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                      {mode === 'add'
                        ? `${activeDomain.entitySingular} Mobile Number (Optional)`
                        : 'Mobile Number (Optional)'}
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={14}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="font-mono-num w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-sans placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                    />
                  </span>
                </label>

                {/* Gmail / Email Pill */}
                {(!isCloudMode || !isCloudStaff) && (
                  <label className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fuchsia-50 text-fuchsia-600">
                      <Mail className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                        Gmail / Email (Optional)
                      </span>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="staff@gmail.com"
                        className="w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                      />
                    </span>
                  </label>
                )}
              </div>
            )}

            {/* ===================== PER-STAFF TA / DA PILLS ===================== */}
            {activeSegment === 'allowances' && showAllowanceTab && (
              <div className="flex w-full flex-col items-center gap-2.5">
                <div className="rounded-full border border-white/85 bg-white/88 px-4 py-2 text-center text-[12px] font-semibold text-slate-700 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#ff2b7a]" />
                    Allowances &amp; Commission for {name.trim() || 'this staff'}
                  </span>
                </div>

                <div className="flex w-full flex-wrap items-center justify-center gap-2">
                  {(
                    [
                      ['TA Allowance', enableTa, () => setEnableTa((v) => !v), 'pink'],
                      ['DA Allowance', enableDa, () => setEnableDa((v) => !v), 'pink'],
                      [
                        'Sales Commission',
                        enableCommission,
                        () => setEnableCommission((v) => !v),
                        'teal',
                      ],
                    ] as Array<[string, boolean, () => void, 'pink' | 'teal']>
                  ).map(([label, isOn, toggle, tone]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={toggle}
                      className={`touch-manipulation inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[13px] font-bold transition-all active:scale-95 ${
                        isOn
                          ? tone === 'teal'
                            ? 'bg-teal-600 text-white shadow-[0_12px_26px_-8px_rgba(13,148,136,0.58)]'
                            : 'bg-[#ff2b7a] text-white shadow-[0_12px_26px_-8px_rgba(255,43,122,0.58)]'
                          : 'border border-white/90 bg-white/92 text-slate-800 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl hover:bg-white'
                      }`}
                    >
                      {isOn && <Check className="h-3.5 w-3.5" />}
                      <span>{label}</span>
                    </button>
                  ))}
                </div>

                {enableTa && (
                  <div className="flex w-full items-center rounded-full border border-white/85 bg-white/88 p-1 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur-2xl">
                    {(
                      [
                        ['monthly', 'Monthly Fixed'],
                        ['per_day', 'Per-Day / Trip (Driver)'],
                      ] as const
                    ).map(([mKey, mLabel]) => (
                      <button
                        key={mKey}
                        type="button"
                        onClick={() => setTaMode(mKey)}
                        className={`touch-manipulation flex-1 rounded-full py-2 text-[12px] font-bold transition-all ${
                          taMode === mKey
                            ? mKey === 'per_day'
                              ? 'bg-amber-500 text-white shadow-[0_8px_20px_-6px_rgba(245,158,11,0.55)]'
                              : 'bg-[#ff2b7a] text-white shadow-[0_8px_20px_-6px_rgba(255,43,122,0.55)]'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {mLabel}
                      </button>
                    ))}
                  </div>
                )}

                {(enableTa || enableDa) && (
                  <div
                    className={`grid w-full gap-2 ${
                      enableTa && enableDa ? 'grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    {enableTa && (
                      <label className="flex min-h-[54px] items-center rounded-full border border-white/90 bg-white/94 px-5 py-1.5 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                        <span className="min-w-0 flex-1">
                          <span className="block text-[10px] font-semibold text-slate-500">
                            {taMode === 'per_day'
                              ? 'Default Trip TA (₹ / Trip, Optional)'
                              : 'Monthly TA — Travel Allowance (₹)'}
                          </span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            value={taAmount}
                            onChange={(e) => setTaAmount(e.target.value)}
                            placeholder={
                              taMode === 'per_day'
                                ? 'e.g. 200 (or leave blank)'
                                : 'Enter amount (e.g. 500)'
                            }
                            className="font-mono-num w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-sans placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                          />
                        </span>
                      </label>
                    )}
                    {enableDa && (
                      <label className="flex min-h-[54px] items-center rounded-full border border-white/90 bg-white/94 px-5 py-1.5 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                        <span className="min-w-0 flex-1">
                          <span className="block text-[10px] font-semibold text-slate-500">
                            DA — Dearness Allowance (% of Basic)
                          </span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={100}
                            value={daPercent}
                            onChange={(e) => setDaPercent(e.target.value)}
                            placeholder="Enter % (e.g. 10)"
                            className="font-mono-num w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-sans placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                          />
                        </span>
                      </label>
                    )}
                  </div>
                )}

                {enableCommission && (
                  <div className="w-full space-y-1.5">
                    <label className="flex min-h-[54px] items-center rounded-full border border-teal-200/90 bg-white/94 px-5 py-1.5 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl focus-within:border-teal-500 focus-within:ring-2 focus-within:ring-teal-500/20">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[10px] font-semibold text-teal-700">
                          Default Sales Commission (% of Sales, Optional)
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={100}
                          step="any"
                          value={commissionRate}
                          onChange={(e) => setCommissionRate(e.target.value)}
                          placeholder="e.g. 2% (or enter direct ₹ daily)"
                          className="font-mono-num w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-sans placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                        />
                      </span>
                    </label>
                    <p className="rounded-2xl border border-teal-200/90 bg-teal-50/90 px-3.5 py-2 text-center text-[11px] font-semibold text-teal-900 backdrop-blur-xl">
                      Tap any calendar date to enter daily sales or direct commission (₹) — auto-added to monthly salary.
                    </p>
                  </div>
                )}

                {enableTa && taMode === 'per_day' && (
                  <p className="rounded-2xl border border-amber-200/90 bg-amber-50/90 px-3.5 py-2 text-center text-[11px] font-semibold text-amber-900 backdrop-blur-xl">
                    Tap any calendar date to add Trip TA (₹) — auto-added to monthly salary.
                  </p>
                )}
              </div>
            )}

            {formError && (
              <p className="w-full rounded-full border border-rose-200 bg-rose-50/95 px-4 py-2 text-center text-xs font-semibold text-rose-700 shadow-sm">
                {formError}
              </p>
            )}

            {/* Primary Vibrant Gradient Pill CTA (3rd Pic Signature) */}
            <button
              type="submit"
              disabled={saving}
              className="touch-manipulation mt-1 flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#ff2a78] via-[#ec22a1] to-[#c026d3] px-5 text-[15px] font-bold text-white shadow-[0_18px_38px_-10px_rgba(236,34,161,0.52)] transition-transform active:scale-[0.98] disabled:opacity-60"
            >
              <Check className="h-4.5 w-4.5" />
              <span>
                {saving
                  ? 'Saving…'
                  : mode === 'add'
                    ? activeDomain.addEntityLabel
                    : 'Save Changes'}
              </span>
            </button>

            {/* Secondary Floating Pills */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {!isStaffRole && (
                <button
                  type="button"
                  onClick={() => {
                    setFormError('');
                    setMode('list');
                  }}
                  className="touch-manipulation inline-flex h-10 items-center gap-1.5 rounded-full border border-white/90 bg-white/92 px-4 text-[12.5px] font-semibold text-slate-800 shadow-[0_10px_26px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-transform active:scale-95"
                >
                  <Users className="h-3.5 w-3.5 text-[#ff2b7a]" />
                  <span>{activeDomain.allEntitiesLabel}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="touch-manipulation inline-flex h-10 items-center rounded-full border border-white/90 bg-white/86 px-5 text-[12.5px] font-semibold text-slate-600 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur-2xl transition-transform active:scale-95"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {salaryRulePickerTarget && (
          <ShopSalaryRuleModal
            open={Boolean(salaryRulePickerTarget)}
            shopName={
              salaryRulePickerTarget === 'newShop'
                ? newShopName.trim() || `New ${activeDomain.placeSingular}`
                : activeShopName || activeDomain.placeSingular
            }
            year={ruleYear}
            monthIndex={ruleMonthIndex}
            daysInMonth={ruleDaysInMonth}
            totalWorkingDays={ruleWorkingDays}
            sampleSalary={
              salaryType === 'monthly' && Number(salaryAmount) > 0
                ? Number(salaryAmount)
                : 10000
            }
            activeRule={
              salaryRulePickerTarget === 'newShop'
                ? newShopSalaryRule
                : effectiveShopRule
            }
            confirmLabel={
              salaryRulePickerTarget === 'newShop'
                ? `Set for New ${activeDomain.placeSingular}`
                : `Save for ${activeShopName || activeDomain.placeSingular}`
            }
            onClose={() => setSalaryRulePickerTarget(null)}
            onApplyRule={(nextRule) => {
              if (salaryRulePickerTarget === 'newShop') {
                setNewShopSalaryRule(nextRule);
              } else {
                if (nextRule.customDailyRate && nextRule.customDailyRate > 0) {
                  setSalaryType('daily');
                  setSalaryAmount(String(nextRule.customDailyRate));
                  onChangeShopDefaultSalaryRule?.(nextRule, {
                    setAsDefault: true,
                    applyToAllStaff: false,
                  });
                } else {
                  setSalaryType('monthly');
                  onChangeShopDefaultSalaryRule?.(nextRule, {
                    setAsDefault: true,
                    applyToAllStaff: true,
                  });
                }
                if (resolvedShopRuleKey) {
                  markShopSalaryRuleConfirmed(resolvedShopRuleKey);
                }
                setShowFirstTimeRuleStep(false);
              }
              setSalaryRulePickerTarget(null);
            }}
            onToast={(msg) => setFormError(msg)}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // ACCOUNT / STAFF LIST FLOATING FROSTED-GLASS POPUP (mode === 'list')
  // =========================================================================
  const listTitle = isStaffRole
    ? `My ${activeDomain.entitySingular} Account`
    : activeShopName
      ? `${activeShopName} — ${activeDomain.entityPlural}`
      : `${activeDomain.placeSingular} & ${activeDomain.entityPlural}`;

  return (
    <FloatingPopupOverlay
      onClose={onClose}
      ariaLabel={listTitle}
      maxWidthClass="max-w-[390px]"
    >
      <FloatingHeaderRow
        onBack={onClose}
        title={listTitle}
        subtitle={
          isStaffRole
            ? 'Personal staff profile'
            : `${accounts.length} ${accounts.length === 1 ? activeDomain.entitySingular : activeDomain.entityPlural}`
        }
      />

      {/* Local Multi-Place Switcher */}
      {!isCloudMode && !isStaffRole && localShops.length > 0 && (
        <div className="flex w-full flex-col items-center gap-2">
          <div className="flex w-full flex-wrap items-center justify-center gap-1.5">
            {localShops.map((sh) => {
              const isActive = sh.id === activeShopId;
              return (
                <div key={sh.id} className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteShopId(null);
                      onSwitchLocalShop?.(sh.id);
                    }}
                    className={floatingPillToggleClass(isActive)}
                  >
                    <Store className="h-3.5 w-3.5 shrink-0" />
                    <span className="max-w-[120px] truncate">{sh.name}</span>
                  </button>
                  {onDeleteLocalShop && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDeleteShopId((prev) =>
                          prev === sh.id ? null : sh.id
                        )
                      }
                      title={`Delete ${sh.name}`}
                      aria-label={`Delete ${sh.name}`}
                      className={`touch-manipulation flex h-9 w-9 shrink-0 items-center justify-center rounded-full border shadow-sm transition-colors ${
                        confirmDeleteShopId === sh.id
                          ? 'border-rose-600 bg-rose-600 text-white'
                          : 'border-white/90 bg-white/94 text-rose-600 hover:bg-rose-50'
                      }`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
            {onCreateLocalShop && (
              <button
                type="button"
                onClick={() => {
                  setFormError('');
                  setConfirmDeleteShopId(null);
                  setNewShopName('');
                  setNewShopOwnerName(currentAccount.name || '');
                  setNewShopOwnerPhone(ownerPhone || '');
                  setMode('newShop');
                }}
                className="touch-manipulation inline-flex h-10 items-center gap-1 rounded-full border border-white/90 bg-white/94 px-3.5 text-[12px] font-bold text-[#ff2b7a] shadow-[0_10px_24px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl transition-transform active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add {activeDomain.placeSingular}</span>
              </button>
            )}
          </div>

          {confirmDeleteShopId && onDeleteLocalShop && (
            <div className="flex w-full items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50/95 px-3.5 py-2.5 shadow-sm backdrop-blur-xl">
              <p className="min-w-0 flex-1 text-[11.5px] font-bold leading-snug text-rose-800">
                "{localShops.find((s) => s.id === confirmDeleteShopId)?.name || activeDomain.placeSingular}" को हमेशा के लिए Delete करें?
              </p>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteShopId(null)}
                  className="touch-manipulation rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetId = confirmDeleteShopId;
                    setConfirmDeleteShopId(null);
                    onDeleteLocalShop(targetId);
                  }}
                  className="touch-manipulation rounded-full bg-rose-600 px-3 py-1 text-[11px] font-extrabold text-white hover:bg-rose-700"
                >
                  Delete
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {isStaffRole && (
        <div className="w-full rounded-[24px] border border-white/85 bg-white/90 px-4 py-2.5 text-center text-[11.5px] font-medium leading-relaxed text-slate-700 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
          As staff, you have <strong className="text-slate-900">1 personal account</strong>. Tap edit anytime to update your name, photo, or mobile number.
        </div>
      )}

      {/* All Staff Overview Floating Pill */}
      {!isStaffRole && onSelectAllStaff && (
        <button
          type="button"
          onClick={() => {
            onSelectAllStaff();
            onClose();
          }}
          className={`touch-manipulation flex w-full items-center gap-3 rounded-full border px-3.5 py-2.5 text-left shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-all active:scale-[0.98] ${
            shopViewMode === 'all'
              ? 'border-transparent bg-gradient-to-r from-[#ff2a78] via-[#ec22a1] to-[#c026d3] text-white shadow-[0_14px_32px_-10px_rgba(236,34,161,0.5)]'
              : 'border-white/90 bg-white/94 text-slate-900'
          }`}
        >
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
              shopViewMode === 'all'
                ? 'bg-white/20 text-white'
                : 'bg-rose-50 text-[#ff2b7a]'
            }`}
          >
            <Users className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[13.5px] font-bold">
                {activeDomain.allEntitiesLabel} Overview
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  shopViewMode === 'all'
                    ? 'bg-white/20 text-white'
                    : 'bg-rose-50 text-[#ff2b7a]'
                }`}
              >
                {accounts.filter((a) => a.roleLabel !== 'owner').length ||
                  accounts.length}{' '}
                {activeDomain.entityPlural}
              </span>
            </div>
            <div
              className={`truncate text-[11px] font-medium ${
                shopViewMode === 'all' ? 'text-white/85' : 'text-slate-500'
              }`}
            >
              Combined {activeDomain.tabs.duty}, {activeDomain.tabs.salary} &amp;{' '}
              {activeDomain.tabs.ledger}
            </div>
          </div>
        </button>
      )}

      {/* Floating Frosted Staff Pills */}
      <div className="flex max-h-[46vh] w-full flex-col gap-2 overflow-y-auto px-0.5 py-0.5">
        {accounts.map((acct, idx) => {
          const isCurrent =
            !(!isStaffRole && onSelectAllStaff && shopViewMode === 'all') &&
            acct.id === currentAccount.id;
          const showContact = Boolean(acct.ph || acct.em);
          const isConfirming = confirmDeleteId === acct.id;
          const isOwnerAcct = acct.roleLabel === 'owner';
          const isPhoneVerified =
            !isOwnerAcct && isValidMobileNumber(acct.ph);

          return (
            <div
              key={acct.id}
              className={`flex w-full items-center gap-2 rounded-full border p-1.5 shadow-[0_14px_32px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-all ${
                isCurrent
                  ? 'border-transparent bg-[#ff2b7a] text-white shadow-[0_14px_30px_-10px_rgba(255,43,122,0.52)]'
                  : 'border-white/90 bg-white/94 text-slate-900'
              }`}
            >
              <div className="pl-1">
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
                className="flex min-w-0 flex-1 items-center rounded-full px-1.5 py-1.5 text-left"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-[13.5px] font-bold">
                      {acct.name}
                    </span>
                    {!isStaffRole && (
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isOwnerAcct
                            ? isCurrent
                              ? 'bg-white/20 text-white'
                              : 'bg-amber-100 text-amber-800'
                            : isCurrent
                              ? 'bg-white/20 text-white'
                              : 'bg-emerald-50 text-emerald-700'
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
                    {!isOwnerAcct && acct.post && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isCurrent
                            ? 'bg-white/20 text-white'
                            : 'bg-indigo-50 text-indigo-700'
                        }`}
                      >
                        {acct.post}
                      </span>
                    )}
                    {!isOwnerAcct &&
                      (() => {
                        const salInfo = readStaffSalaryInputFromSalMap(
                          acct.sal,
                          resolvedYM
                        );
                        if (salInfo.amount <= 0) return null;
                        return (
                          <span
                            className={`font-mono-num rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              isCurrent
                                ? 'bg-white/20 text-white'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {formatRs(salInfo.amount)}
                            {salInfo.salaryType === 'daily' ? '/day' : '/mo'}
                          </span>
                        );
                      })()}
                    {!isOwnerAcct &&
                      acct.taEnabled &&
                      (acct.taMode === 'per_day' || (acct.taAmount || 0) > 0) && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isCurrent
                              ? 'bg-white/20 text-white'
                              : acct.taMode === 'per_day'
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-rose-50 text-[#ff2b7a]'
                          }`}
                        >
                          {acct.taMode === 'per_day'
                            ? (acct.taAmount || 0) > 0
                              ? `TA ₹${acct.taAmount}/trip`
                              : 'Trip TA'
                            : `TA ₹${acct.taAmount}`}
                        </span>
                      )}
                    {!isOwnerAcct && acct.commissionEnabled && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isCurrent
                            ? 'bg-white/20 text-white'
                            : 'bg-teal-50 text-teal-800'
                        }`}
                      >
                        {(acct.commissionRate || 0) > 0
                          ? `Comm ${acct.commissionRate}%`
                          : 'Commission'}
                      </span>
                    )}
                  </div>
                  <div
                    className={`mt-0.5 flex flex-wrap items-center gap-1.5 truncate text-[11px] font-medium ${
                      isCurrent ? 'text-white/85' : 'text-slate-500'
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
                        className={`inline-flex items-center gap-0.5 text-[10px] font-bold ${
                          isCurrent ? 'text-white' : 'text-emerald-600'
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
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors active:scale-95 ${
                  isCurrent
                    ? 'bg-white/20 text-white hover:bg-white/30'
                    : 'bg-slate-100/90 text-slate-600 hover:bg-slate-200/80'
                }`}
              >
                <Pencil className="h-3.5 w-3.5" />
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
                  className={`flex h-9 shrink-0 items-center justify-center rounded-full px-2.5 text-[11px] font-bold transition-colors active:scale-95 ${
                    isConfirming
                      ? 'bg-red-600 text-white'
                      : isCurrent
                        ? 'bg-white/20 text-white hover:bg-white/30'
                        : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                  }`}
                >
                  {isConfirming ? 'Confirm?' : <Trash2 className="h-3.5 w-3.5" />}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Primary Gradient CTA */}
      {allowManageStaff ? (
        <button
          type="button"
          onClick={() => {
            populateForm(null);
            const needsPrompt = shouldPromptFirstTimeSalaryRule();
            setShowFirstTimeRuleStep(needsPrompt);
            if (needsPrompt) {
              initQuickRuleDraft(effectiveShopRule);
            }
            setMode('add');
          }}
          className="touch-manipulation mt-1 flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#ff2a78] via-[#ec22a1] to-[#c026d3] px-5 text-[14.5px] font-bold text-white shadow-[0_18px_38px_-10px_rgba(236,34,161,0.52)] transition-transform active:scale-[0.98]"
        >
          <Plus className="h-4.5 w-4.5" />
          <span>{activeDomain.addEntityLabel}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenShopTeam?.();
          }}
          className="touch-manipulation mt-1 flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#ff2a78] via-[#ec22a1] to-[#c026d3] px-5 text-[14.5px] font-bold text-white shadow-[0_18px_38px_-10px_rgba(236,34,161,0.52)] transition-transform active:scale-[0.98]"
        >
          <Store className="h-4.5 w-4.5" />
          <span>Join {activeDomain.placeSingular}</span>
        </button>
      )}

      {/* Secondary Floating Pills */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {onOpenShopTeam && allowManageStaff && (
          <FloatingSecondaryPill
            onClick={() => {
              onClose();
              onOpenShopTeam();
            }}
          >
            <Store className="h-3.5 w-3.5 text-[#ff2b7a]" />
            <span>Sync / Link {activeDomain.entitySingular}</span>
          </FloatingSecondaryPill>
        )}

        <FloatingSecondaryPill
          onClick={() => {
            onClose();
            onOpenStoryComposer();
          }}
        >
          <Sparkles className="h-3.5 w-3.5 text-[#c026d3]" />
          <span>Status / Reel</span>
        </FloatingSecondaryPill>

        <FloatingSecondaryPill onClick={onClose}>Close</FloatingSecondaryPill>
      </div>
    </FloatingPopupOverlay>
  );
};
