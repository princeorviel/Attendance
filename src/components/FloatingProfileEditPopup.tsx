import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Camera,
  Check,
  Cloud,
  Copy,
  LogIn,
  LogOut,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  Store,
  Tag,
  User,
  Users,
} from 'lucide-react';
import type { BusinessSetupProfile, ShopTradeType } from '../types';
import {
  ALL_BUSINESS_CATEGORY_OPTIONS,
  SHOP_TRADE_TYPE_OPTIONS,
  findCategoryOptionByKeyOrType,
  formatShopBusinessLabel,
} from '../utils/businessCatalog';
import { isValidMobileNumber, normalizeMobileNumber } from '../utils/hazri';

export interface UnifiedCloudProfileBridge {
  isSignedIn: boolean;
  authLoading: boolean;
  userName?: string;
  userEmail?: string;
  isConnected: boolean;
  activeShopName?: string;
  activeJoinCode?: string;
  memberRole?: string;
  defaultPhone?: string;
  savedShops?: Array<{
    shopId: string;
    name: string;
    joinCode: string;
    role: string;
  }>;
  onGoogleLogin: () => Promise<void>;
  onGoogleLogout: () => Promise<void>;
  onSaveOnlineAndGetCode: (
    shopName: string,
    ownerPhone: string
  ) => Promise<void>;
  onSyncConnectedProfile?: (
    shopName: string,
    ownerPhone: string
  ) => Promise<void>;
  onSwitchShop: (shopId: string) => Promise<void>;
  onJoinShopByCode?: (code: string, phone: string) => Promise<void>;
  renderAdvancedCloudPanel?: (closePopup: () => void) => React.ReactNode;
}

export interface FloatingProfileFieldValues {
  primaryName: string;
  businessType?: string;
  shopTradeType?: ShopTradeType;
  city?: string;
  phone?: string;
  ownerName?: string;
  workplace?: string;
  post?: string;
  staffAddress?: string;
  workplaceType?: string;
  workplaceLocation?: string;
  rulesPatch?: Partial<
    Pick<
      BusinessSetupProfile,
      | 'enableEsic'
      | 'enablePf'
      | 'enablePt'
      | 'enableTds'
      | 'enableTa'
      | 'enableDa'
      | 'defaultTaAmount'
      | 'defaultDaPercent'
    >
  >;
  staffAllowancePatch?: {
    taEnabled: boolean;
    taAmount: number;
    taMode: 'monthly' | 'per_day';
    daEnabled: boolean;
    daPercent: number;
    commissionEnabled: boolean;
    commissionRate: number;
  };
}

interface FloatingProfileEditPopupProps {
  open: boolean;
  onClose: () => void;
  mode: 'business' | 'personal';
  initialSegment?: 'details' | 'rules';
  /** Domain id used to show quick tappable sub-type pills (e.g. 'shopkeeper', 'office', 'service', 'coaching', 'landlord', 'contractor') */
  businessTypeId?: string;
  /** Optional custom sub-type chip list override */
  quickSubtypes?: string[];
  primaryLabel: string;
  primaryPlaceholder?: string;
  typeLabel?: string;
  typePlaceholder?: string;
  cityLabel?: string;
  ownerLabel?: string;
  workplaceLabel?: string;
  initialValues: {
    primaryName: string;
    businessType?: string;
    shopTradeType?: ShopTradeType;
    city?: string;
    phone?: string;
    ownerName?: string;
    workplace?: string;
    post?: string;
    staffAddress?: string;
    workplaceType?: string;
    workplaceLocation?: string;
  };
  businessProfile?: BusinessSetupProfile | null;
  /** When true (editing an individual staff member), shows a dedicated per-staff TA / DA tab */
  showStaffAllowanceTab?: boolean;
  staffAllowance?: {
    taEnabled?: boolean;
    taAmount?: number;
    taMode?: 'monthly' | 'per_day';
    daEnabled?: boolean;
    daPercent?: number;
    commissionEnabled?: boolean;
    commissionRate?: number;
  } | null;
  showPhone?: boolean;
  showOwnerName?: boolean;
  showCity?: boolean;
  showType?: boolean;
  showWorkplace?: boolean;
  onSave: (values: FloatingProfileFieldValues) => void;
  onChangePhoto?: () => void;
  onSwitchBusiness?: () => void;
  /** Unified Cloud Backup, Shop Code & Team bridge merged directly inside Edit Profile */
  cloudBridge?: UnifiedCloudProfileBridge | null;
  initialExpandJoinCode?: boolean;
  saveButtonLabel?: string;
}

export const FloatingProfileEditPopup: React.FC<
  FloatingProfileEditPopupProps
> = ({
  open,
  onClose,
  mode,
  initialSegment = 'details',
  businessTypeId,
  quickSubtypes,
  primaryLabel,
  primaryPlaceholder,
  typeLabel = 'Business Type',
  typePlaceholder = 'जैसे: कपड़े, बर्तन दुकान, किराना',
  cityLabel = 'City / District',
  ownerLabel = 'Owner Name',
  workplaceLabel = 'Workplace / Shop',
  initialValues,
  businessProfile,
  showStaffAllowanceTab = false,
  staffAllowance,
  showPhone = true,
  showOwnerName = false,
  showCity = true,
  showType = true,
  showWorkplace = false,
  onSave,
  onChangePhoto,
  onSwitchBusiness,
  cloudBridge = null,
  initialExpandJoinCode = false,
  saveButtonLabel = 'Save Profile',
}) => {
  const [activeSegment, setActiveSegment] = useState<'details' | 'rules'>(
    initialSegment
  );
  const [showTypePicker, setShowTypePicker] = useState(false);
  const [primaryName, setPrimaryName] = useState(initialValues.primaryName);
  const [businessType, setBusinessType] = useState(
    initialValues.businessType || ''
  );
  const [shopTradeType, setShopTradeType] = useState<ShopTradeType>(
    initialValues.shopTradeType || businessProfile?.shopTradeType || 'retailer'
  );
  const [city, setCity] = useState(initialValues.city || '');
  const [phone, setPhone] = useState(initialValues.phone || '');
  const [ownerName, setOwnerName] = useState(initialValues.ownerName || '');
  const [workplace, setWorkplace] = useState(initialValues.workplace || '');
  const [post, setPost] = useState(initialValues.post || '');
  const [staffAddress, setStaffAddress] = useState(
    initialValues.staffAddress || ''
  );
  const [workplaceType, setWorkplaceType] = useState(
    initialValues.workplaceType || ''
  );
  const [workplaceLocation, setWorkplaceLocation] = useState(
    initialValues.workplaceLocation || ''
  );

  // Merged Cloud & Shop Code state inside the single Edit Profile flow
  const [joinCodeDraft, setJoinCodeDraft] = useState('');
  const [showJoinInput, setShowJoinInput] = useState(false);
  const [showAdvancedCloud, setShowAdvancedCloud] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudError, setCloudError] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // Rules & Tax toggles (shop-wide when business mode, or per-staff TA/DA when showStaffAllowanceTab)
  const [enableEsic, setEnableEsic] = useState(
    Boolean(businessProfile?.enableEsic)
  );
  const [enablePf, setEnablePf] = useState(Boolean(businessProfile?.enablePf));
  const [enablePt, setEnablePt] = useState(Boolean(businessProfile?.enablePt));
  const [enableTds, setEnableTds] = useState(
    Boolean(businessProfile?.enableTds)
  );
  const [enableTa, setEnableTa] = useState(
    showStaffAllowanceTab
      ? Boolean(staffAllowance?.taEnabled)
      : Boolean(businessProfile?.enableTa)
  );
  const [taMode, setTaMode] = useState<'monthly' | 'per_day'>(
    staffAllowance?.taMode === 'per_day' ? 'per_day' : 'monthly'
  );
  const [enableDa, setEnableDa] = useState(
    showStaffAllowanceTab
      ? Boolean(staffAllowance?.daEnabled)
      : Boolean(businessProfile?.enableDa)
  );
  const [taAmount, setTaAmount] = useState(() => {
    if (showStaffAllowanceTab) {
      return staffAllowance?.taEnabled && (staffAllowance.taAmount || 0) > 0
        ? String(staffAllowance.taAmount)
        : '';
    }
    return businessProfile?.enableTa && businessProfile.defaultTaAmount > 0
      ? String(businessProfile.defaultTaAmount)
      : '';
  });
  const [daPercent, setDaPercent] = useState(() => {
    if (showStaffAllowanceTab) {
      return staffAllowance?.daEnabled && (staffAllowance.daPercent || 0) > 0
        ? String(staffAllowance.daPercent)
        : '';
    }
    return businessProfile?.enableDa && businessProfile.defaultDaPercent > 0
      ? String(businessProfile.defaultDaPercent)
      : '';
  });
  const [enableCommission, setEnableCommission] = useState(
    showStaffAllowanceTab ? Boolean(staffAllowance?.commissionEnabled) : false
  );
  const [commissionRate, setCommissionRate] = useState(() =>
    showStaffAllowanceTab &&
    staffAllowance?.commissionEnabled &&
    (staffAllowance.commissionRate || 0) > 0
      ? String(staffAllowance.commissionRate)
      : ''
  );

  useEffect(() => {
    if (!open) return;
    setActiveSegment(initialSegment);
    setShowTypePicker(false);
    setJoinCodeDraft('');
    setShowJoinInput(Boolean(initialExpandJoinCode));
    setShowAdvancedCloud(false);
    setCloudBusy(false);
    setCloudError('');
    setCopiedCode(false);
    setPrimaryName(initialValues.primaryName);
    setBusinessType(initialValues.businessType || '');
    setShopTradeType(
      initialValues.shopTradeType || businessProfile?.shopTradeType || 'retailer'
    );
    setCity(initialValues.city || '');
    setPhone(initialValues.phone || cloudBridge?.defaultPhone || '');
    setOwnerName(initialValues.ownerName || '');
    setWorkplace(initialValues.workplace || '');
    setPost(initialValues.post || '');
    setStaffAddress(initialValues.staffAddress || '');
    setWorkplaceType(initialValues.workplaceType || '');
    setWorkplaceLocation(initialValues.workplaceLocation || '');
    setEnableEsic(Boolean(businessProfile?.enableEsic));
    setEnablePf(Boolean(businessProfile?.enablePf));
    setEnablePt(Boolean(businessProfile?.enablePt));
    setEnableTds(Boolean(businessProfile?.enableTds));
    if (showStaffAllowanceTab) {
      setEnableTa(Boolean(staffAllowance?.taEnabled));
      setTaMode(staffAllowance?.taMode === 'per_day' ? 'per_day' : 'monthly');
      setEnableDa(Boolean(staffAllowance?.daEnabled));
      setTaAmount(
        staffAllowance?.taEnabled && (staffAllowance.taAmount || 0) > 0
          ? String(staffAllowance.taAmount)
          : ''
      );
      setDaPercent(
        staffAllowance?.daEnabled && (staffAllowance.daPercent || 0) > 0
          ? String(staffAllowance.daPercent)
          : ''
      );
      setEnableCommission(Boolean(staffAllowance?.commissionEnabled));
      setCommissionRate(
        staffAllowance?.commissionEnabled &&
          (staffAllowance.commissionRate || 0) > 0
          ? String(staffAllowance.commissionRate)
          : ''
      );
    } else {
      setEnableTa(Boolean(businessProfile?.enableTa));
      setTaMode('monthly');
      setEnableDa(Boolean(businessProfile?.enableDa));
      setTaAmount(
        businessProfile?.enableTa && businessProfile.defaultTaAmount > 0
          ? String(businessProfile.defaultTaAmount)
          : ''
      );
      setDaPercent(
        businessProfile?.enableDa && businessProfile.defaultDaPercent > 0
          ? String(businessProfile.defaultDaPercent)
          : ''
      );
      setEnableCommission(false);
      setCommissionRate('');
    }
  }, [
    open,
    initialSegment,
    initialExpandJoinCode,
    initialValues.primaryName,
    initialValues.businessType,
    initialValues.shopTradeType,
    initialValues.city,
    initialValues.phone,
    cloudBridge?.defaultPhone,
    initialValues.ownerName,
    initialValues.workplace,
    initialValues.post,
    initialValues.staffAddress,
    initialValues.workplaceType,
    initialValues.workplaceLocation,
    businessProfile,
    showStaffAllowanceTab,
    staffAllowance?.taEnabled,
    staffAllowance?.taAmount,
    staffAllowance?.taMode,
    staffAllowance?.daEnabled,
    staffAllowance?.daPercent,
    staffAllowance?.commissionEnabled,
    staffAllowance?.commissionRate,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showAdvancedCloud) {
          setShowAdvancedCloud(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, showAdvancedCloud]);

  if (!open) return null;

  const hasBusinessRulesTab = mode === 'business' && Boolean(businessProfile);
  const hasSecondTab = hasBusinessRulesTab || showStaffAllowanceTab;

  // Build quick tappable sub-type pills matching the active category
  const subtypeSuggestions: string[] = (() => {
    if (quickSubtypes && quickSubtypes.length > 0) return quickSubtypes;
    if (!businessTypeId) return [];
    const matchingCategories = ALL_BUSINESS_CATEGORY_OPTIONS.filter(
      (c) => c.businessTypeId === businessTypeId || c.key === businessTypeId
    );
    if (matchingCategories.length > 0) {
      return matchingCategories
        .flatMap((c) => c.subtypes.map((s) => s.label))
        .slice(0, 8);
    }
    return findCategoryOptionByKeyOrType(businessTypeId)
      .subtypes.map((s) => s.label)
      .slice(0, 8);
  })();

  const handleCopyCode = async () => {
    if (!cloudBridge?.activeJoinCode) return;
    try {
      await navigator.clipboard.writeText(cloudBridge.activeJoinCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleGoogleSignIn = async () => {
    if (!cloudBridge) return;
    setCloudBusy(true);
    setCloudError('');
    try {
      await cloudBridge.onGoogleLogin();
    } catch (err) {
      setCloudError(
        (err as Error)?.message || 'Google Sign-In failed. Please try again.'
      );
    } finally {
      setCloudBusy(false);
    }
  };

  const handleJoinWithCode = async () => {
    if (!cloudBridge?.onJoinShopByCode) return;
    const cleanCode = joinCodeDraft.trim().toUpperCase();
    const cleanPhone = normalizeMobileNumber(phone);
    if (!cleanCode) {
      setCloudError('Shop Code dalein (jaise: SHOP-4K8P2A)');
      return;
    }
    if (!isValidMobileNumber(cleanPhone)) {
      setCloudError('Join karne ke liye upar 10-digit Mobile Number dalein');
      return;
    }
    setCloudBusy(true);
    setCloudError('');
    try {
      if (!cloudBridge.isSignedIn) {
        await cloudBridge.onGoogleLogin();
      }
      await cloudBridge.onJoinShopByCode(cleanCode, cleanPhone);
      onClose();
    } catch (err) {
      setCloudError((err as Error)?.message || 'Invalid Shop Code.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCloudError('');

    const trimmedName = primaryName.trim();
    const cleanPhone = normalizeMobileNumber(phone);

    // Automatically keep THIS current business account online (no second account or extra checkbox)
    if (
      mode === 'business' &&
      cloudBridge &&
      !cloudBridge.isConnected &&
      cloudBridge.isSignedIn &&
      trimmedName &&
      isValidMobileNumber(cleanPhone)
    ) {
      setCloudBusy(true);
      try {
        await cloudBridge.onSaveOnlineAndGetCode(trimmedName, cleanPhone);
      } catch (err) {
        setCloudError(
          (err as Error)?.message || 'Online backup sync failed. Saved locally.'
        );
      } finally {
        setCloudBusy(false);
      }
    } else if (
      mode === 'business' &&
      cloudBridge?.isConnected &&
      cloudBridge.onSyncConnectedProfile
    ) {
      // Keep connected cloud shop name & phone synced seamlessly on Save Changes
      try {
        await cloudBridge.onSyncConnectedProfile(trimmedName, cleanPhone);
      } catch {
        // local save still succeeds even if offline
      }
    }

    const isTradeBusiness =
      mode === 'business' &&
      (!businessTypeId ||
        businessTypeId === 'shopkeeper' ||
        businessTypeId === 'company');

    onSave({
      primaryName: trimmedName,
      businessType: businessType.trim(),
      shopTradeType: isTradeBusiness ? shopTradeType : undefined,
      city: city.trim(),
      phone: phone.trim(),
      ownerName: ownerName.trim(),
      workplace: workplace.trim(),
      post: post.trim(),
      staffAddress: staffAddress.trim(),
      workplaceType: workplaceType.trim(),
      workplaceLocation: workplaceLocation.trim(),
      rulesPatch: hasBusinessRulesTab
        ? {
            enableEsic,
            enablePf,
            enablePt,
            enableTds,
            enableTa,
            enableDa,
            defaultTaAmount: enableTa ? Math.max(0, Number(taAmount) || 0) : 0,
            defaultDaPercent: enableDa
              ? Math.max(0, Math.min(100, Number(daPercent) || 0))
              : 0,
          }
        : undefined,
      staffAllowancePatch: showStaffAllowanceTab
        ? {
            taEnabled: enableTa,
            taAmount: enableTa ? Math.max(0, Number(taAmount) || 0) : 0,
            taMode: enableTa ? taMode : 'monthly',
            daEnabled: enableDa,
            daPercent: enableDa
              ? Math.max(0, Math.min(100, Number(daPercent) || 0))
              : 0,
            commissionEnabled: enableCommission,
            commissionRate: enableCommission
              ? Math.max(0, Math.min(100, Number(commissionRate) || 0))
              : 0,
          }
        : undefined,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit profile"
      onClick={onClose}
      className="fixed inset-0 z-[110] flex flex-col items-center justify-center overflow-y-auto bg-slate-950/28 px-4 py-6 backdrop-blur-[6px] pt-safe pb-safe"
    >
      {/* Zero-Box Floating Frosted-Glass Pill Stack */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`my-auto flex w-full flex-col items-center gap-3 ${
          showAdvancedCloud ? 'max-w-[420px]' : 'max-w-[366px]'
        }`}
      >
        {/* Row 1: Floating Circular Back Pill + Floating 2-Tab Switcher Pill */}
        <div className="flex w-full items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (showAdvancedCloud) {
                setShowAdvancedCloud(false);
              } else {
                onClose();
              }
            }}
            aria-label={showAdvancedCloud ? 'Back to profile' : 'Close editor'}
            className="touch-manipulation flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/85 bg-white/92 text-slate-900 shadow-[0_14px_32px_-12px_rgba(15,23,42,0.28)] backdrop-blur-2xl transition-transform active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          {showAdvancedCloud ? (
            <div className="flex h-11 flex-1 items-center justify-center rounded-full border border-white/85 bg-white/88 px-5 text-[13.5px] font-bold text-slate-900 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
              Team &amp; Cloud Settings
            </div>
          ) : hasSecondTab ? (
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
                {showStaffAllowanceTab ? 'Edit Staff' : 'Edit Profile'}
              </button>
              <button
                type="button"
                onClick={() => setActiveSegment('rules')}
                className={`touch-manipulation h-9 rounded-full text-[13px] font-bold transition-all ${
                  activeSegment === 'rules'
                    ? 'bg-[#ff2b7a] text-white shadow-[0_10px_22px_-6px_rgba(255,43,122,0.58)]'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                {showStaffAllowanceTab ? 'TA / DA' : 'Tax & Rules'}
              </button>
            </div>
          ) : (
            <div className="flex h-11 flex-1 items-center justify-center rounded-full border border-white/85 bg-white/88 px-5 text-[13.5px] font-bold text-slate-900 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
              Edit Profile
            </div>
          )}
        </div>

        {/* ===================== ADVANCED TEAM / CLOUD DRAWER (OPTIONAL) ===================== */}
        {showAdvancedCloud && cloudBridge?.renderAdvancedCloudPanel ? (
          <div className="flex w-full flex-col items-center gap-2.5">
            {cloudBridge.renderAdvancedCloudPanel(onClose)}
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="flex w-full flex-col items-center gap-3"
          >
            {/* ===================== UNIFIED PROFILE + CLOUD PILLS ===================== */}
            {activeSegment === 'details' && (
              <div className="flex w-full flex-col items-center gap-2.5">
                {/* 1. Single-Account Online Backup Status Bar (no duplicate/old accounts list) */}
                {cloudBridge && (
                  <>
                    {cloudBridge.isConnected && cloudBridge.activeJoinCode ? (
                      <div className="flex w-full items-center justify-between gap-2 rounded-full border border-emerald-200/90 bg-emerald-50/95 px-4 py-2 shadow-[0_12px_28px_-12px_rgba(16,185,129,0.22)] backdrop-blur-2xl">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-700">
                            <span className="h-2 w-2 rounded-full bg-emerald-500" />
                            <span>Online Backup · Private Join Code</span>
                          </div>
                          <div className="truncate font-mono text-[13px] font-extrabold tracking-wider text-slate-900">
                            {cloudBridge.activeJoinCode}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyCode()}
                            className="touch-manipulation inline-flex h-8 items-center gap-1 rounded-full bg-white px-3 text-[11px] font-bold text-emerald-700 shadow-2xs active:scale-95"
                          >
                            {copiedCode ? (
                              <>
                                <Check className="h-3 w-3" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                          {cloudBridge.renderAdvancedCloudPanel && (
                            <button
                              type="button"
                              onClick={() => setShowAdvancedCloud(true)}
                              className="touch-manipulation inline-flex h-8 items-center gap-1 rounded-full bg-[#ff2b7a] px-3 text-[11px] font-bold text-white shadow-2xs active:scale-95"
                            >
                              <Users className="h-3 w-3" />
                              <span>Team</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ) : cloudBridge.isSignedIn ? (
                      <div className="flex w-full items-center justify-between gap-2 rounded-full border border-white/90 bg-white/92 px-4 py-2 text-[11.5px] shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                        <div className="flex min-w-0 items-center gap-1.5 truncate">
                          <Cloud className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span className="truncate font-bold text-slate-800">
                            {cloudBridge.userEmail ||
                              cloudBridge.userName ||
                              'Google Connected'}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={cloudBusy}
                          onClick={() => {
                            onClose();
                            void cloudBridge.onGoogleLogout();
                          }}
                          className="inline-flex shrink-0 items-center gap-1 font-bold text-rose-600 hover:underline disabled:opacity-50"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={cloudBusy || cloudBridge.authLoading}
                        onClick={() => void handleGoogleSignIn()}
                        className="touch-manipulation flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-white/90 bg-white/92 px-4 text-[12.5px] font-bold text-slate-800 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl transition-transform active:scale-[0.98] disabled:opacity-60"
                      >
                        <LogIn className="h-3.5 w-3.5 text-[#ff2b7a]" />
                        <span>
                          {cloudBusy || cloudBridge.authLoading
                            ? 'Signing in…'
                            : 'Sign in with Google · Auto Online Backup'}
                        </span>
                      </button>
                    )}
                  </>
                )}

                {/* 2. Primary Name Floating Glass Pill (ONE shared field for Profile + Cloud) */}
                <label className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-50 text-[#ff2b7a]">
                    {mode === 'business' ? (
                      <Building2 className="h-4 w-4" />
                    ) : (
                      <User className="h-4 w-4" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                      {primaryLabel}
                    </span>
                    <input
                      type="text"
                      value={primaryName}
                      onChange={(e) => setPrimaryName(e.target.value)}
                      placeholder={primaryPlaceholder || primaryLabel}
                      className="w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                    />
                  </span>
                </label>

                {/* 3. Business Type Floating Glass Pill (other types stay hidden unless user taps Change) */}
                {mode === 'business' && showType && (
                  <>
                    <div className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fuchsia-50 text-fuchsia-600">
                        <Tag className="h-4 w-4" />
                      </span>
                      <label className="min-w-0 flex-1">
                        <span className="block truncate text-[10px] font-semibold leading-tight text-slate-500">
                          {typeLabel}
                          {mode === 'business' &&
                            (!businessTypeId ||
                              businessTypeId === 'shopkeeper' ||
                              businessTypeId === 'company') &&
                            ` · ${formatShopBusinessLabel(
                              businessType,
                              shopTradeType,
                              businessTypeId
                            )}`}
                        </span>
                        <input
                          type="text"
                          value={businessType}
                          onChange={(e) => setBusinessType(e.target.value)}
                          placeholder={typePlaceholder}
                          className="w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                        />
                      </label>
                      {subtypeSuggestions.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowTypePicker((v) => !v)}
                          className="touch-manipulation shrink-0 rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-700 transition-colors hover:bg-slate-200 active:scale-95"
                        >
                          {showTypePicker ? 'Done' : 'Change'}
                        </button>
                      )}
                    </div>

                    {showTypePicker && subtypeSuggestions.length > 0 && (
                      <div className="flex w-full flex-col items-center gap-2.5 py-0.5">
                        <div className="flex w-full flex-wrap items-center justify-center gap-1.5">
                          {subtypeSuggestions.map((item) => {
                            const active =
                              businessType.trim().toLowerCase() ===
                              item.trim().toLowerCase();
                            return (
                              <button
                                key={item}
                                type="button"
                                onClick={() => {
                                  setBusinessType(item);
                                  const isTradeBiz =
                                    mode === 'business' &&
                                    (!businessTypeId ||
                                      businessTypeId === 'shopkeeper' ||
                                      businessTypeId === 'company');
                                  if (!isTradeBiz) {
                                    setShowTypePicker(false);
                                  }
                                }}
                                className={`touch-manipulation h-9 max-w-full truncate rounded-full px-3.5 text-[12px] font-bold transition-all active:scale-95 ${
                                  active
                                    ? 'bg-[#ff2b7a] text-white shadow-[0_10px_22px_-6px_rgba(255,43,122,0.58)]'
                                    : 'border border-white/90 bg-white/92 text-slate-800 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.22)] backdrop-blur-xl hover:bg-white'
                                }`}
                              >
                                {item}
                              </button>
                            );
                          })}
                        </div>

                        {mode === 'business' &&
                          (!businessTypeId ||
                            businessTypeId === 'shopkeeper' ||
                            businessTypeId === 'company') && (
                            <div className="w-full rounded-[24px] border border-white/90 bg-white/92 p-3 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
                              <div className="mb-2 flex items-center justify-between gap-2 px-1">
                                <span className="text-[10.5px] font-extrabold tracking-wide text-slate-600 uppercase">
                                  Retail / Wholesale Type
                                </span>
                                <span className="truncate text-[11px] font-extrabold text-emerald-700">
                                  {formatShopBusinessLabel(
                                    businessType,
                                    shopTradeType,
                                    businessTypeId
                                  )}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center justify-center gap-1.5">
                                {SHOP_TRADE_TYPE_OPTIONS.map((opt) => {
                                  const active = shopTradeType === opt.id;
                                  const optIsRetail =
                                    opt.id === 'retailer' ||
                                    opt.id === 'retail_wholesale';
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() => setShopTradeType(opt.id)}
                                      className={`touch-manipulation h-8 rounded-full border px-3 text-[11.5px] font-bold transition-all active:scale-95 ${
                                        active
                                          ? optIsRetail
                                            ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                                            : 'border-slate-900 bg-slate-900 text-white shadow-xs'
                                          : 'border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50'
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
                  </>
                )}

                {/* Workplace + Staff Profile Details Pills (Personal Staff mode) */}
                {showWorkplace && (
                  <>
                    <label className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                        <Tag className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                          Post / काम
                        </span>
                        <input
                          type="text"
                          value={post}
                          onChange={(e) => setPost(e.target.value)}
                          placeholder="जैसे: Salesman, Cashier, Accountant"
                          className="w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                        />
                      </span>
                    </label>

                    <label className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-600">
                        <MapPin className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                          Staff Address / पता
                        </span>
                        <input
                          type="text"
                          value={staffAddress}
                          onChange={(e) => setStaffAddress(e.target.value)}
                          placeholder="जैसे: Shastri Nagar, Raipur"
                          className="w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                        />
                      </span>
                    </label>

                    <label className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                        <Building2 className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                          {workplaceLabel}
                        </span>
                        <input
                          type="text"
                          value={workplace}
                          onChange={(e) => setWorkplace(e.target.value)}
                          placeholder="जैसे: Saree Sansar / Apex Office"
                          className="w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                        />
                      </span>
                    </label>

                    <label className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fuchsia-50 text-fuchsia-600">
                        <Store className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                          Shop / Office का प्रकार
                        </span>
                        <input
                          type="text"
                          value={workplaceType}
                          onChange={(e) => setWorkplaceType(e.target.value)}
                          placeholder="जैसे: कपड़े / Garments, CA Office"
                          className="w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                        />
                      </span>
                    </label>

                    <label className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                        <MapPin className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                          Shop / Company की Location
                        </span>
                        <input
                          type="text"
                          value={workplaceLocation}
                          onChange={(e) => setWorkplaceLocation(e.target.value)}
                          placeholder="जैसे: Main Market, Raipur"
                          className="w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                        />
                      </span>
                    </label>
                  </>
                )}

                {/* 4. City / District Pill */}
                {showCity && (
                  <label className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                      <MapPin className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                        {businessProfile?.stateName
                          ? `${cityLabel} · ${businessProfile.stateName}`
                          : cityLabel}
                      </span>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g. Bilaspur, Raipur"
                        className="w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                      />
                    </span>
                  </label>
                )}

                {/* Owner / Landlord Name Pill */}
                {showOwnerName && (
                  <label className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                      <User className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                        {ownerLabel}
                      </span>
                      <input
                        type="text"
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        placeholder={ownerLabel}
                        className="w-full bg-transparent text-[14px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                      />
                    </span>
                  </label>
                )}

                {/* 5. Mobile Number Pill (ONE shared field — entering 10-digit mobile turns THIS account online on Save) */}
                {showPhone && (
                  <label className="flex min-h-[54px] w-full items-center gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-600">
                      <Phone className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                        {mode === 'business' &&
                        cloudBridge &&
                        !cloudBridge.isConnected
                          ? 'Mobile Number · Auto Online Backup & Code'
                          : 'Mobile Number'}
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
                )}

                {/* 6b. Inline Join Shop / Join Another Shop with Code (Personal & Connected Staff) */}
                {mode === 'personal' &&
                  cloudBridge &&
                  (!cloudBridge.isConnected ||
                    cloudBridge.memberRole === 'staff') &&
                  cloudBridge.onJoinShopByCode && (
                    <div className="w-full space-y-2">
                      {!showJoinInput ? (
                        <button
                          type="button"
                          onClick={() => {
                            setShowJoinInput(true);
                            setCloudError('');
                          }}
                          className="touch-manipulation flex min-h-[44px] w-full items-center justify-between gap-2 rounded-full border border-white/90 bg-white/92 px-4 text-xs font-bold text-slate-800 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.18)] backdrop-blur-2xl active:scale-[0.98]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Store className="h-4 w-4 text-emerald-600" />
                            <span>
                              {cloudBridge.isConnected
                                ? 'दूसरी Shop से जुड़ें (Join Another Shop)'
                                : 'Have a Shop Code? Join Shop'}
                            </span>
                          </span>
                          <span className="text-[11px] font-bold text-emerald-600">
                            Enter Code →
                          </span>
                        </button>
                      ) : (
                        <div className="flex w-full items-center gap-2 rounded-full border border-white/90 bg-white/94 px-3 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
                          <input
                            type="text"
                            value={joinCodeDraft}
                            onChange={(e) =>
                              setJoinCodeDraft(e.target.value.toUpperCase())
                            }
                            placeholder="SHOP-4K8P2A"
                            className="min-w-0 flex-1 bg-transparent pl-2 font-mono text-[13px] font-bold uppercase tracking-wider text-slate-900 placeholder:font-sans placeholder:font-medium placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={cloudBusy}
                            onClick={() => void handleJoinWithCode()}
                            className="touch-manipulation h-9 shrink-0 rounded-full bg-[#ff2b7a] px-4 text-[12px] font-bold text-white shadow-xs active:scale-95 disabled:opacity-60"
                          >
                            {cloudBusy ? 'Joining…' : 'Join'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                {cloudError && (
                  <p className="w-full rounded-full border border-rose-200 bg-rose-50/95 px-4 py-2 text-center text-[11.5px] font-bold text-rose-700 backdrop-blur-2xl">
                    {cloudError}
                  </p>
                )}
              </div>
            )}

            {/* ===================== TAX & RULES / PER-STAFF TA & DA PILLS ===================== */}
            {activeSegment === 'rules' && hasSecondTab && (
              <div className="flex w-full flex-col items-center gap-2.5">
                <div className="rounded-full border border-white/85 bg-white/88 px-4 py-2 text-center text-[12px] font-semibold text-slate-700 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#ff2b7a]" />
                    {showStaffAllowanceTab
                      ? `Allowances & Commission for ${primaryName || 'this staff'}`
                      : `Tap to turn ON / OFF · ${businessProfile?.stateName || 'India'}`}
                  </span>
                </div>

                {/* Interactive Floating Compliance / Allowance Pills */}
                <div className="flex w-full flex-wrap items-center justify-center gap-2">
                  {(showStaffAllowanceTab
                    ? ([
                        ['TA Allowance', enableTa, () => setEnableTa((v) => !v), 'pink'],
                        ['DA Allowance', enableDa, () => setEnableDa((v) => !v), 'pink'],
                        [
                          'Sales Commission',
                          enableCommission,
                          () => setEnableCommission((v) => !v),
                          'teal',
                        ],
                      ] as Array<[string, boolean, () => void, 'pink' | 'teal']>)
                    : ([
                        ['EPF (12%)', enablePf, () => setEnablePf((v) => !v), 'pink'],
                        [
                          'ESIC (0.75%)',
                          enableEsic,
                          () => setEnableEsic((v) => !v),
                          'pink',
                        ],
                        [
                          `${businessProfile?.stateCode || 'State'} Prof. Tax`,
                          enablePt,
                          () => setEnablePt((v) => !v),
                          'pink',
                        ],
                        ['TDS', enableTds, () => setEnableTds((v) => !v), 'pink'],
                        [
                          'TA (All Staff)',
                          enableTa,
                          () => setEnableTa((v) => !v),
                          'pink',
                        ],
                        [
                          'DA (All Staff)',
                          enableDa,
                          () => setEnableDa((v) => !v),
                          'pink',
                        ],
                      ] as Array<[string, boolean, () => void, 'pink' | 'teal']>)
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

                {!showStaffAllowanceTab && (
                  <p className="px-3 text-center text-[11px] font-medium text-slate-700/90">
                    किसी एक staff को TA देना हो तो उस staff के Salary या Profile में अलग से TA लगाएं
                  </p>
                )}

                {showStaffAllowanceTab && enableTa && (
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

                {/* TA / DA Amount Pills when enabled */}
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
                            {showStaffAllowanceTab && taMode === 'per_day'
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
                              showStaffAllowanceTab && taMode === 'per_day'
                                ? 'e.g. 200 (ya khali chhodein)'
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

                {showStaffAllowanceTab && enableCommission && (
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

                {showStaffAllowanceTab && enableTa && taMode === 'per_day' && (
                  <p className="rounded-2xl border border-amber-200/90 bg-amber-50/90 px-3.5 py-2 text-center text-[11px] font-semibold text-amber-900 backdrop-blur-xl">
                    Tap any calendar date to add Trip TA (₹) — auto-added to monthly salary.
                  </p>
                )}
              </div>
            )}

            {/* Primary Vibrant Gradient Save Pill */}
            <button
              type="submit"
              disabled={cloudBusy}
              className="touch-manipulation mt-1 flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#ff2a78] via-[#ec22a1] to-[#c026d3] px-5 text-[15px] font-bold text-white shadow-[0_18px_38px_-10px_rgba(236,34,161,0.52)] transition-transform active:scale-[0.98] disabled:opacity-65"
            >
              <Check className="h-4.5 w-4.5" />
              <span>
                {cloudBusy ? 'Saving Online…' : saveButtonLabel}
              </span>
            </button>

            {/* Secondary Floating Action Pills */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {onChangePhoto && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onChangePhoto();
                  }}
                  className="touch-manipulation inline-flex h-10 items-center gap-1.5 rounded-full border border-white/90 bg-white/92 px-4 text-[12.5px] font-semibold text-slate-800 shadow-[0_10px_26px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-transform active:scale-95"
                >
                  <Camera className="h-3.5 w-3.5 text-[#ff2b7a]" />
                  <span>Change Photo</span>
                </button>
              )}
              {onSwitchBusiness && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSwitchBusiness();
                  }}
                  className="touch-manipulation inline-flex h-10 items-center gap-1.5 rounded-full border border-white/90 bg-white/92 px-4 text-[12.5px] font-semibold text-slate-800 shadow-[0_10px_26px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-transform active:scale-95"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      mode === 'business'
                        ? 'text-fuchsia-600'
                        : 'text-emerald-600'
                    }`}
                  />
                  <span>
                    {mode === 'business' ? 'Switch Business' : 'Switch Shop'}
                  </span>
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
      </div>
    </div>
  );
};
