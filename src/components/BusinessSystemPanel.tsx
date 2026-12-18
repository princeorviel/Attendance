import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  BookOpen,
  Briefcase,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Factory,
  GraduationCap,
  HardHat,
  Home,
  IndianRupee,
  LayoutGrid,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  Store,
  Truck,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { BusinessSetupProfile } from '../types';
import {
  buildBusinessProfileFromWizard,
  evaluateBusinessCompliance,
  getStateRule,
  searchIndianStates,
} from '../utils/businessCompliance';
import { getDomainConfigById } from '../utils/businessDomain';
import {
  BUSINESS_CATEGORY_GROUPS,
  BusinessCategoryOption,
} from '../utils/businessCatalog';

interface BusinessSystemPanelProps {
  profile: BusinessSetupProfile | null;
  onUpdateProfile: (next: BusinessSetupProfile) => void;
  onToast?: (msg: string) => void;
}

type ReconfigStep = 'type' | 'name' | 'staff' | 'salary' | 'location';

const PANEL_CATEGORY_ICONS: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  shopkeeper: Store,
  office: Briefcase,
  company: Building2,
  factory: Factory,
  transport: Truck,
  hotel_lodge: BedDouble,
  restaurant_cafe: UtensilsCrossed,
  coaching: GraduationCap,
  tuition: BookOpen,
  landlord: Home,
  contractor: HardHat,
  other: LayoutGrid,
};

const OTHER_PANEL_OPTION: BusinessCategoryOption = {
  key: 'other',
  businessTypeId: 'shopkeeper',
  label: 'Other',
  fullLabel: 'Other Business',
  defaultPlaceSuffix: 'Business',
  subtypeQuestion: 'आपका कौन सा Business है?',
  subtypePlaceholder: 'अपने Business का नाम लिखें...',
  subtypes: [
    { id: 'clinic', label: 'Clinic / Hospital', sub: 'Doctor & Lab' },
    { id: 'gym', label: 'Gym / Fitness', sub: 'Health Club' },
    { id: 'studio', label: 'Studio / Printing', sub: 'Photo & Press' },
    { id: 'service_center', label: 'Service Center', sub: 'Garage & Repair' },
    { id: 'event_tent', label: 'Tent / Event', sub: 'Decoration & DJ' },
    { id: 'ngo_trust', label: 'NGO / Trust', sub: 'Society & Org' },
  ],
};

export const BusinessSystemPanel: React.FC<BusinessSystemPanelProps> = ({
  profile,
  onUpdateProfile,
  onToast,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);

  // Reconfigure wizard local state
  const [step, setStep] = useState<ReconfigStep>('type');
  const [wizTypeId, setWizTypeId] = useState<string>(
    profile?.businessTypeId || 'shopkeeper'
  );
  const [wizTypeLabel, setWizTypeLabel] = useState<string>(
    profile?.businessTypeLabel || 'Shop / Store'
  );
  const [wizPickedCategory, setWizPickedCategory] =
    useState<BusinessCategoryOption | null>(null);
  const [wizSubType, setWizSubType] = useState<string>(
    profile?.businessSubType || ''
  );
  const [wizCustomSubType, setWizCustomSubType] = useState<string>('');
  const [wizBusinessName, setWizBusinessName] = useState<string>(
    profile?.businessDisplayName || ''
  );
  const [wizStaff, setWizStaff] = useState<number>(profile?.maxStaffCount || 9);
  const [wizCustomStaff, setWizCustomStaff] = useState<string>('');
  const [wizSalary, setWizSalary] = useState<number>(
    profile?.maxStaffSalary || 20000
  );
  const [wizCustomSalary, setWizCustomSalary] = useState<string>('');
  const [wizStateCode, setWizStateCode] = useState<string>('');
  const [wizStateSearch, setWizStateSearch] = useState<string>('');
  const [wizCustomDistrict, setWizCustomDistrict] = useState<string>('');

  const openWizard = () => {
    setWizTypeId(profile?.businessTypeId || 'shopkeeper');
    setWizTypeLabel(profile?.businessTypeLabel || 'Shop / Store');
    setWizPickedCategory(null);
    setWizSubType(profile?.businessSubType || '');
    setWizCustomSubType('');
    setWizBusinessName(profile?.businessDisplayName || '');
    setWizStaff(profile?.maxStaffCount || 9);
    setWizCustomStaff('');
    setWizSalary(profile?.maxStaffSalary || 20000);
    setWizCustomSalary('');
    setWizStateCode('');
    setWizStateSearch('');
    setWizCustomDistrict('');
    setStep('type');
    setWizardOpen(true);
  };

  const evaluation = useMemo(() => {
    if (!profile) return null;
    return evaluateBusinessCompliance({
      businessTypeId: profile.businessTypeId,
      businessSubType: profile.businessSubType,
      maxStaffCount: profile.maxStaffCount,
      maxStaffSalary: profile.maxStaffSalary,
      stateCode: profile.stateCode,
    });
  }, [profile]);

  const filteredStates = useMemo(
    () => searchIndianStates(wizStateSearch),
    [wizStateSearch]
  );

  const profileDomain = useMemo(
    () => getDomainConfigById(profile?.businessTypeId),
    [profile?.businessTypeId]
  );

  const wizDomain = useMemo(() => getDomainConfigById(wizTypeId), [wizTypeId]);

  const wizStateRule = useMemo(
    () => (wizStateCode ? getStateRule(wizStateCode) : null),
    [wizStateCode]
  );

  const finishWizard = (selectedDistrict: string) => {
    const next = buildBusinessProfileFromWizard({
      businessTypeId: wizTypeId,
      businessTypeLabel: wizTypeLabel,
      businessSubType: wizSubType.trim() || undefined,
      maxStaffCount: wizStaff,
      maxStaffSalary: wizSalary,
      stateCode: wizStateCode || profile?.stateCode || 'BR',
      district: selectedDistrict,
    });
    const merged: BusinessSetupProfile = {
      ...next,
      businessDisplayName: wizBusinessName.trim() || undefined,
      hospitalityVenueType:
        wizTypeId === 'service'
          ? wizSubType.trim() || wizTypeLabel
          : profile?.hospitalityVenueType,
      contractorWorkType:
        wizTypeId === 'contractor'
          ? wizSubType.trim() || profile?.contractorWorkType
          : profile?.contractorWorkType,
      landlordPropertyType:
        wizTypeId === 'landlord'
          ? wizSubType.trim() || profile?.landlordPropertyType
          : profile?.landlordPropertyType,
      coachingExam:
        wizTypeId === 'coaching'
          ? wizSubType.trim() || profile?.coachingExam
          : profile?.coachingExam,
    };
    onUpdateProfile(merged);
    setWizardOpen(false);
    setExpanded(true);
    onToast?.(
      `${merged.businessSubType || merged.businessTypeLabel} system auto-updated for ${merged.stateName}`
    );
  };

  const activeTags = useMemo(() => {
    if (!profile) return [];
    const list: Array<{ label: string; tone: 'emerald' | 'indigo' | 'pink' }> = [];
    if (profile.enableEsic) list.push({ label: 'ESIC 0.75%', tone: 'emerald' });
    if (profile.enablePf) list.push({ label: 'EPF 12%', tone: 'emerald' });
    if (profile.enablePt)
      list.push({ label: `${profile.stateCode} Prof. Tax`, tone: 'indigo' });
    if (profile.enableTds) list.push({ label: 'TDS Auto', tone: 'indigo' });
    if (profile.enableTa)
      list.push({
        label:
          profile.defaultTaAmount > 0
            ? `TA ₹${profile.defaultTaAmount}`
            : 'TA',
        tone: 'pink',
      });
    if (profile.enableDa)
      list.push({
        label:
          profile.defaultDaPercent > 0
            ? `DA ${profile.defaultDaPercent}%`
            : 'DA',
        tone: 'pink',
      });
    return list;
  }, [profile]);

  return (
    <>
      {!profile ? (
        /* Prompt card if an existing Owner hasn't run Business Auto-Setup yet */
        <button
          type="button"
          onClick={openWizard}
          className="touch-manipulation mb-3 flex w-full items-center justify-between gap-3 rounded-2xl border border-pink-200/90 bg-gradient-to-r from-pink-50/90 via-white to-indigo-50/80 px-3.5 py-3 text-left shadow-2xs transition-all hover:border-pink-300 active:scale-[0.99] dark:border-pink-900/50 dark:from-pink-950/35 dark:via-slate-900 dark:to-indigo-950/35"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-sm">
              <Sparkles className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                Smart Business Payroll Setup
              </div>
              <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                Auto-check ESIC, PF, State Tax, TDS &amp; TA/DA for your staff
              </div>
            </div>
          </div>
          <span className="shrink-0 rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white dark:bg-white dark:text-slate-900">
            Setup →
          </span>
        </button>
      ) : (
        <section className="mb-3 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          {/* Compact Top Strip */}
          <div className="flex items-start justify-between gap-2 px-3.5 py-3">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="touch-manipulation flex min-w-0 flex-1 items-start gap-2.5 text-left"
            >
              <span
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${profileDomain.theme.heroGradient} text-white shadow-xs`}
              >
                <Building2 className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                    {profileDomain.wizard.systemTitle}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    · {profile.businessSubType || profile.businessTypeLabel}
                  </span>
                </div>
                <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {profile.maxStaffCount} {profileDomain.wizard.countUnit} ·{' '}
                  {profileDomain.wizard.amountPrefix} ₹
                  {profile.maxStaffSalary.toLocaleString('en-IN')} ·{' '}
                  {profile.district ? `${profile.district}, ` : ''}
                  {profile.stateName}
                </div>
              </div>
            </button>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={openWizard}
                className="touch-manipulation inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>Switch / Edit</span>
              </button>
              {profileDomain.mode === 'payroll' && (
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  aria-label={expanded ? 'Collapse rules' : 'Expand rules'}
                  className="touch-manipulation flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {expanded ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Active Rules / Domain Summary Bar */}
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 bg-slate-50/70 px-3.5 py-2 dark:border-slate-800 dark:bg-slate-950/40">
            {profileDomain.mode === 'landlord' ? (
              <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                ✓ {profileDomain.wizard.systemHighlight}
              </span>
            ) : profileDomain.mode === 'coaching' ? (
              <span className="text-[11px] font-semibold text-violet-800 dark:text-violet-300">
                ✓ {profileDomain.wizard.systemHighlight}
              </span>
            ) : activeTags.length === 0 ? (
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                ✓ Clean {profileDomain.brandTitle} · No statutory tax/PF/ESIC required
              </span>
            ) : (
              activeTags.map((tag) => (
                <span
                  key={tag.label}
                  className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                    tag.tone === 'emerald'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : tag.tone === 'indigo'
                        ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300'
                        : 'bg-pink-100 text-pink-800 dark:bg-pink-950/70 dark:text-pink-300'
                  }`}
                >
                  ✓ {tag.label}
                </span>
              ))
            )}
            {profileDomain.mode === 'payroll' && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="ml-auto text-[11px] font-bold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                {expanded ? 'Hide' : 'Bhatta / Details'}
              </button>
            )}
          </div>

          {/* Expanded Auto-Applied Info (Payroll domains only) */}
          {profileDomain.mode === 'payroll' && expanded && evaluation && (
            <div className="space-y-2.5 border-t border-slate-100 p-3.5 text-xs dark:border-slate-800">
              {(() => {
                const applied = evaluation.items.filter((it) => it.applies);
                if (applied.length === 0) {
                  return (
                    <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-[11.5px] font-semibold text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
                      ✓ Auto-Set: आपके {profileDomain.entityPlural} और {profile.stateName}{' '}
                      rules के हिसाब से कोई PF, ESIC या Tax नहीं कटता।
                    </div>
                  );
                }
                return (
                  <div className="space-y-1.5">
                    <div className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400">
                      Auto-Applied Rules (System द्वारा अपने आप लागू):
                    </div>
                    {applied.map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50/60 px-3 py-2 dark:border-emerald-900/50 dark:bg-emerald-950/25"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {item.title}
                          </div>
                          <div className="mt-0.5 text-[10.5px] text-slate-600 dark:text-slate-300">
                            {item.rateSummary} · {item.reason}
                          </div>
                        </div>
                        <span className="shrink-0 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                          Auto
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })()}

              {/* Optional Travel / Bhatta Controls (Simple Owner Choice) */}
              <div className="grid grid-cols-1 gap-2 pt-0.5 sm:grid-cols-2">
                <div className="rounded-xl border border-pink-100 bg-pink-50/50 p-2.5 dark:border-pink-900/40 dark:bg-pink-950/20">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      Travel Bhatta (TA)
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={profile.enableTa}
                      onClick={() =>
                        onUpdateProfile({
                          ...profile,
                          enableTa: !profile.enableTa,
                          updatedAt: Date.now(),
                        })
                      }
                      className={`touch-manipulation relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        profile.enableTa
                          ? 'bg-pink-600'
                          : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
                          profile.enableTa ? 'translate-x-5.5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                  {profile.enableTa && (
                    <div className="mt-2 flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-500">
                        ₹/mo:
                      </span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={50000}
                        value={profile.defaultTaAmount || ''}
                        onChange={(e) =>
                          onUpdateProfile({
                            ...profile,
                            defaultTaAmount: Math.max(
                              0,
                              Math.round(Number(e.target.value) || 0)
                            ),
                            updatedAt: Date.now(),
                          })
                        }
                        className="h-8 w-full rounded-lg border border-pink-200 bg-white px-2.5 font-mono-num text-xs font-bold text-slate-900 focus:border-pink-500 focus:outline-none dark:border-pink-800 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-2.5 dark:border-indigo-900/40 dark:bg-indigo-950/20">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      Extra Bhatta (DA %)
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={profile.enableDa}
                      onClick={() =>
                        onUpdateProfile({
                          ...profile,
                          enableDa: !profile.enableDa,
                          updatedAt: Date.now(),
                        })
                      }
                      className={`touch-manipulation relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        profile.enableDa
                          ? 'bg-indigo-600'
                          : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
                          profile.enableDa ? 'translate-x-5.5' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                  {profile.enableDa && (
                    <div className="mt-2 flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-500">
                        % of Sal:
                      </span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={100}
                        value={profile.defaultDaPercent || ''}
                        onChange={(e) =>
                          onUpdateProfile({
                            ...profile,
                            defaultDaPercent: Math.min(
                              100,
                              Math.max(0, Math.round(Number(e.target.value) || 0))
                            ),
                            updatedAt: Date.now(),
                          })
                        }
                        className="h-8 w-full rounded-lg border border-indigo-200 bg-white px-2.5 font-mono-num text-xs font-bold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-indigo-800 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* IN-APP ZERO-BOX RECONFIGURE BUSINESS SETUP POP-UP                 */}
      {/* ================================================================= */}
      {wizardOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Business Setup Wizard"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-slate-950/35 p-4 backdrop-blur-[5px] pt-safe pb-safe"
          onClick={() => setWizardOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex w-full max-w-[374px] flex-col items-center gap-3"
          >
            {/* Header Strip */}
            <div className="flex w-full items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  if (step === 'type') {
                    if (wizPickedCategory) setWizPickedCategory(null);
                    else setWizardOpen(false);
                  } else if (step === 'name') setStep('type');
                  else if (step === 'staff') setStep('name');
                  else if (step === 'salary') setStep('staff');
                  else if (step === 'location') {
                    if (wizStateCode) setWizStateCode('');
                    else setStep('salary');
                  }
                }}
                aria-label="Back"
                className="touch-manipulation flex h-10 w-10 items-center justify-center rounded-full border border-white/85 bg-white/85 text-slate-900 shadow-lg backdrop-blur-xl"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>

              <div className="rounded-full border border-white/85 bg-white/85 px-4 py-1.5 text-xs font-extrabold text-slate-900 shadow-md backdrop-blur-xl">
                {step === 'type'
                  ? wizPickedCategory
                    ? `1/5 · ${wizPickedCategory.label} Type`
                    : '1/5 · Choose Business'
                  : step === 'name'
                    ? '2/5 · Business Name'
                    : step === 'staff'
                      ? `3/5 · ${wizDomain.wizard.countStepTitle}`
                      : step === 'salary'
                        ? `4/5 · ${wizDomain.wizard.amountStepTitle}`
                        : !wizStateRule
                          ? '5/5 · Select State'
                          : `5/5 · ${wizStateRule.name} District`}
              </div>

              <button
                type="button"
                onClick={() => setWizardOpen(false)}
                aria-label="Close"
                className="touch-manipulation flex h-10 w-10 items-center justify-center rounded-full border border-white/85 bg-white/85 text-slate-900 shadow-lg backdrop-blur-xl"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {step === 'type' &&
              (!wizPickedCategory ? (
                <div className="flex w-full flex-col items-center gap-2.5 py-1">
                  <div className="rounded-full border border-white/90 bg-white/90 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                    किस type का Business है?
                  </div>
                  {BUSINESS_CATEGORY_GROUPS.map((group) => (
                    <div
                      key={group.id}
                      className="flex w-full flex-wrap items-center justify-center gap-2"
                    >
                      {group.items.map((opt) => {
                        const Icon = PANEL_CATEGORY_ICONS[opt.key] || LayoutGrid;
                        const active =
                          wizTypeId === opt.businessTypeId &&
                          (wizTypeLabel === opt.fullLabel ||
                            (opt.key === 'shopkeeper' && wizTypeId === 'shopkeeper'));
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => {
                              setWizPickedCategory(opt);
                              setWizTypeId(opt.businessTypeId);
                              setWizTypeLabel(opt.fullLabel);
                              setWizCustomSubType('');
                            }}
                            className={`touch-manipulation inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[13.5px] font-bold transition-all active:scale-[0.95] ${
                              active
                                ? 'border-pink-400 bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-[0_10px_24px_-6px_rgba(236,72,153,0.55)]'
                                : 'border-white/90 bg-white/92 text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl hover:bg-white'
                            }`}
                          >
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                active ? 'text-white' : 'text-slate-700'
                              }`}
                            />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                      {group.id === 'property_site' && (
                        <button
                          type="button"
                          onClick={() => {
                            setWizPickedCategory(OTHER_PANEL_OPTION);
                            setWizTypeId('shopkeeper');
                            setWizTypeLabel('Other Business');
                            setWizCustomSubType('');
                          }}
                          className="touch-manipulation inline-flex h-11 items-center gap-2 rounded-full border border-white/90 bg-white/92 px-4 text-[13.5px] font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl transition-all hover:bg-white active:scale-[0.95]"
                        >
                          <LayoutGrid className="h-4 w-4 shrink-0 text-slate-700" />
                          <span>Other</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex w-full flex-col items-center gap-2.5 py-0.5">
                  <div className="rounded-full border border-white/90 bg-white/90 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                    {wizPickedCategory.subtypeQuestion}
                  </div>
                  <div className="flex max-h-[290px] w-full flex-wrap items-center justify-center gap-2 overflow-y-auto py-1">
                    {wizPickedCategory.subtypes.map((sub, idx) => {
                      const active =
                        wizSubType === sub.label || (!wizSubType && idx === 0);
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => {
                            setWizSubType(sub.label);
                            setStep('name');
                          }}
                          className={`touch-manipulation inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-[13px] font-bold transition-all active:scale-[0.95] ${
                            active
                              ? 'border-pink-400 bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-[0_10px_24px_-6px_rgba(236,72,153,0.5)]'
                              : 'border-white/90 bg-white/92 text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl hover:bg-white'
                          }`}
                        >
                          <span>{sub.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex h-11 w-full items-center gap-1.5 rounded-full border border-white/90 bg-white/90 p-1 pl-3.5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                    <Sparkles className="h-4 w-4 shrink-0 text-pink-500" />
                    <input
                      type="text"
                      value={wizCustomSubType}
                      onChange={(e) => setWizCustomSubType(e.target.value)}
                      placeholder={wizPickedCategory.subtypePlaceholder}
                      className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!wizCustomSubType.trim()}
                      onClick={() => {
                        if (!wizCustomSubType.trim()) return;
                        setWizSubType(wizCustomSubType.trim());
                        setStep('name');
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-full bg-slate-900 px-3.5 text-xs font-bold text-white disabled:opacity-35"
                    >
                      <span>Next</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

            {step === 'name' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setStep('staff');
                }}
                className="flex w-full flex-col items-center gap-2.5 py-1"
              >
                <div className="rounded-full border border-white/90 bg-white/90 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                  अपने {wizPickedCategory?.label || 'Business'} का नाम लिखें
                </div>
                <div className="flex h-12 w-full items-center gap-2 rounded-full border border-white/95 bg-white/95 p-1.5 pl-4 shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
                  <Store className="h-4 w-4 shrink-0 text-pink-500" />
                  <input
                    type="text"
                    autoFocus
                    value={wizBusinessName}
                    onChange={(e) => setWizBusinessName(e.target.value)}
                    placeholder={
                      wizSubType
                        ? `जैसे: My ${wizSubType}`
                        : 'जैसे: Sharma Garments / Royal Hotel'
                    }
                    className="min-w-0 flex-1 bg-transparent text-sm font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-3.5 text-xs font-bold text-white shadow-sm"
                  >
                    <span>Next</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </form>
            )}

            {step === 'staff' && (
              <div className="flex w-full flex-col gap-2.5">
                <div className="grid grid-cols-2 gap-2">
                  {wizDomain.wizard.countOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setWizStaff(opt.value);
                        setStep('salary');
                      }}
                      className="touch-manipulation flex flex-col items-start rounded-[22px] border border-white/85 bg-white/88 px-3.5 py-3 text-left text-slate-900 shadow-md backdrop-blur-xl hover:bg-white active:scale-[0.96]"
                    >
                      <span className="font-display text-sm font-extrabold">
                        {opt.label}
                      </span>
                      <span className="mt-0.5 text-[10.5px] text-slate-500">
                        {opt.sub}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="flex h-11 items-center gap-1.5 rounded-full border border-white/85 bg-white/88 p-1 pl-3.5 shadow-md backdrop-blur-xl">
                  <Users className="h-4 w-4 shrink-0 text-pink-500" />
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={wizCustomStaff}
                    onChange={(e) => setWizCustomStaff(e.target.value)}
                    placeholder={wizDomain.wizard.countPlaceholder}
                    className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!wizCustomStaff.trim() || Number(wizCustomStaff) < 1}
                    onClick={() => {
                      const n = Math.max(1, Math.round(Number(wizCustomStaff)));
                      if (Number.isFinite(n)) {
                        setWizStaff(n);
                        setStep('salary');
                      }
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-full bg-slate-900 px-3.5 text-xs font-bold text-white disabled:opacity-35"
                  >
                    <span>Next</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {step === 'salary' && (
              <div className="flex w-full flex-col gap-2.5">
                <div className="grid grid-cols-2 gap-2">
                  {wizDomain.wizard.amountOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setWizSalary(opt.value);
                        setStep('location');
                      }}
                      className="touch-manipulation flex flex-col items-start rounded-[22px] border border-white/85 bg-white/88 px-3 py-2.5 text-left text-slate-900 shadow-md backdrop-blur-xl hover:bg-white active:scale-[0.96]"
                    >
                      <span className="font-mono-num text-[13px] font-extrabold">
                        {opt.label}
                      </span>
                      <span className="mt-0.5 text-[10px] text-slate-500">
                        {opt.sub}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="flex h-11 items-center gap-1.5 rounded-full border border-white/85 bg-white/88 p-1 pl-3.5 shadow-md backdrop-blur-xl">
                  <IndianRupee className="h-4 w-4 shrink-0 text-pink-500" />
                  <input
                    type="number"
                    inputMode="numeric"
                    min={100}
                    value={wizCustomSalary}
                    onChange={(e) => setWizCustomSalary(e.target.value)}
                    placeholder={wizDomain.wizard.amountPlaceholder}
                    className="min-w-0 flex-1 bg-transparent font-mono-num text-xs font-semibold text-slate-900 placeholder:font-sans placeholder:text-slate-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={
                      !wizCustomSalary.trim() || Number(wizCustomSalary) < 100
                    }
                    onClick={() => {
                      const n = Math.round(Number(wizCustomSalary));
                      if (Number.isFinite(n) && n >= 100) {
                        setWizSalary(n);
                        setStep('location');
                      }
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-full bg-slate-900 px-3.5 text-xs font-bold text-white disabled:opacity-35"
                  >
                    <span>Next</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {step === 'location' &&
              (!wizStateRule ? (
                <div className="flex w-full flex-col gap-2.5">
                  <div className="flex h-11 items-center gap-2 rounded-full border border-white/85 bg-white/90 px-3.5 shadow-md backdrop-blur-xl">
                    <Search className="h-4 w-4 shrink-0 text-slate-400" />
                    <input
                      type="text"
                      value={wizStateSearch}
                      onChange={(e) => setWizStateSearch(e.target.value)}
                      placeholder="Search all 36 States / UTs (e.g. Chhattisgarh)"
                      className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex max-h-[260px] flex-wrap justify-center gap-1.5 overflow-y-auto py-0.5">
                    {filteredStates.map((st) => (
                      <button
                        key={st.code}
                        type="button"
                        onClick={() => setWizStateCode(st.code)}
                        className="touch-manipulation inline-flex h-10 items-center gap-1.5 rounded-full border border-white/85 bg-white/90 px-3.5 text-xs font-bold text-slate-800 shadow-sm hover:border-pink-400 hover:bg-pink-50 active:scale-[0.95]"
                      >
                        <MapPin className="h-3.5 w-3.5 text-pink-500" />
                        <span>{st.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex w-full flex-col gap-2.5">
                  <div className="flex max-h-[200px] flex-wrap justify-center gap-1.5 overflow-y-auto py-0.5">
                    {wizStateRule.districts.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => finishWizard(d)}
                        className="touch-manipulation inline-flex h-10 items-center gap-1 rounded-full border border-white/85 bg-white/90 px-3.5 text-xs font-bold text-slate-800 shadow-sm hover:border-pink-400 hover:bg-pink-50 active:scale-[0.95]"
                      >
                        <span>{d}</span>
                      </button>
                    ))}
                  </div>
                  <div className="flex h-11 items-center gap-1.5 rounded-full border border-white/85 bg-white/90 p-1 pl-3.5 shadow-md backdrop-blur-xl">
                    <MapPin className="h-4 w-4 shrink-0 text-pink-500" />
                    <input
                      type="text"
                      value={wizCustomDistrict}
                      onChange={(e) => setWizCustomDistrict(e.target.value)}
                      placeholder="Type custom district..."
                      className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        finishWizard(
                          wizCustomDistrict.trim() ||
                            wizStateRule.districts[0] ||
                            ''
                        )
                      }
                      className="inline-flex h-9 items-center gap-1 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-3.5 text-xs font-bold text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Apply</span>
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </>
  );
};
