import React, { useEffect, useMemo, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  BookOpen,
  Briefcase,
  Building2,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Factory,
  GraduationCap,
  HardHat,
  Home,
  IndianRupee,
  KeyRound,
  LayoutGrid,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  Store,
  Truck,
  UserCheck,
  Users,
  UtensilsCrossed,
  Wrench,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import {
  BusinessSetupProfile,
  SalaryRule,
  UserAccountType,
} from '../types';
import {
  DEFAULT_26_SALARY_RULE,
  isValidMobileNumber,
  normalizeMobileNumber,
} from '../utils/hazri';
import {
  buildBusinessProfileFromWizard,
  evaluateBusinessCompliance,
  getStateRule,
  searchIndianStates,
} from '../utils/businessCompliance';
import { getDomainConfigById } from '../utils/businessDomain';
import { COACHING_EXAM_PRESETS } from '../utils/workspaceStore';
import {
  BUSINESS_CATEGORY_GROUPS,
  BusinessCategoryOption,
} from '../utils/businessCatalog';

type AuthMode = 'login' | 'signup' | 'forgot';
type OwnerWizardStep = 'type' | 'name' | 'staff' | 'salary' | 'location' | 'summary';

interface RoleOption {
  id: string;
  label: string;
  fullLabel: string;
  defaultPlaceSuffix: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const OWNER_ROLE_OPTIONS: RoleOption[] = [
  { id: 'shopkeeper', label: 'Shop', fullLabel: 'Shop / Store', defaultPlaceSuffix: 'Shop', icon: Store },
  { id: 'office', label: 'Office', fullLabel: 'Office / Agency', defaultPlaceSuffix: 'Office', icon: Briefcase },
  { id: 'company', label: 'Company', fullLabel: 'Company / Firm', defaultPlaceSuffix: 'Company', icon: Building2 },
  { id: 'factory', label: 'Factory', fullLabel: 'Factory / Workshop', defaultPlaceSuffix: 'Factory', icon: Factory },
  { id: 'service', label: 'Hotel / Restro / Lodge', fullLabel: 'Hotel & Restaurant', defaultPlaceSuffix: 'Hotel', icon: Briefcase },
  { id: 'coaching', label: 'Coaching / Tuition', fullLabel: 'Coaching & Tuition', defaultPlaceSuffix: 'Institute', icon: GraduationCap },
  { id: 'landlord', label: 'Landlord', fullLabel: 'Landlord / Property', defaultPlaceSuffix: 'Property', icon: Home },
  { id: 'contractor', label: 'Contractor', fullLabel: 'Contractor / Site', defaultPlaceSuffix: 'Site', icon: HardHat },
];

const CATEGORY_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  shopkeeper: Store,
  office: Briefcase,
  company: Building2,
  factory: Factory,
  hotel_lodge: BedDouble,
  restaurant_cafe: UtensilsCrossed,
  coaching: GraduationCap,
  tuition: BookOpen,
  landlord: Home,
  contractor: HardHat,
  other: LayoutGrid,
};

const OTHER_BUSINESS_OPTION: BusinessCategoryOption = {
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

const STAFF_ROLE_OPTIONS: RoleOption[] = [
  { id: 'shop_staff', label: 'Shop Staff', fullLabel: 'Shop Staff', defaultPlaceSuffix: 'Shop Staff', icon: UserCheck },
  { id: 'office_employee', label: 'Employee', fullLabel: 'Employee', defaultPlaceSuffix: 'Employee', icon: Briefcase },
  { id: 'worker_labour', label: 'Worker', fullLabel: 'Worker / Labour', defaultPlaceSuffix: 'Worker', icon: HardHat },
  { id: 'student', label: 'Student', fullLabel: 'Student', defaultPlaceSuffix: 'Student', icon: GraduationCap },
  { id: 'tenant', label: 'Tenant', fullLabel: 'Tenant / PG', defaultPlaceSuffix: 'Tenant', icon: KeyRound },
  { id: 'driver_delivery', label: 'Driver', fullLabel: 'Driver', defaultPlaceSuffix: 'Driver', icon: Truck },
  { id: 'technician', label: 'Technician', fullLabel: 'Technician', defaultPlaceSuffix: 'Technician', icon: Wrench },
  { id: 'other_staff', label: 'Other', fullLabel: 'Other', defaultPlaceSuffix: 'Member', icon: Users },
];

export interface OnboardingGooglePayload {
  user: User;
  category: UserAccountType | 'auto';
  roleSubType: string;
  defaultPlaceSuffix: string;
  businessName: string;
  phone: string;
  joinCode: string;
  businessProfile?: BusinessSetupProfile;
}

interface WelcomeSetupModalProps {
  isOpen: boolean;
  startAtBusinessType?: boolean;
  onCloseIfSwitcher?: () => void;
  onComplete: (payload: {
    userType: UserAccountType;
    roleSubType?: string;
    name: string;
    salary: number;
    workplace: string;
    phone: string;
    defaultSalaryRule: SalaryRule;
    businessProfile?: BusinessSetupProfile;
  }) => void;
  onBeforeGoogleAuth?: () => void;
  onGoogleAuthCancelled?: () => void;
  onGoogleAuthComplete: (payload: OnboardingGooglePayload) => Promise<void>;
}

const MOBILE_AUTH_DOMAIN = 'mobile.attendance.app';

function resolveIdentifier(rawInput: string): {
  authEmail: string;
  phone: string;
  isMobile: boolean;
} | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  if (trimmed.includes('@')) {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(trimmed)) return null;
    return { authEmail: trimmed.toLowerCase(), phone: '', isMobile: false };
  }

  const cleanPhone = normalizeMobileNumber(trimmed);
  if (!isValidMobileNumber(cleanPhone)) return null;
  return {
    authEmail: `${cleanPhone}@${MOBILE_AUTH_DOMAIN}`,
    phone: cleanPhone,
    isMobile: true,
  };
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in cancelled. Please try again.';
    case 'auth/popup-blocked':
      return 'Pop-up blocked by browser. Allow pop-ups and try again.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect Mobile / Email or Password.';
    case 'auth/email-already-in-use':
      return 'Account already exists. Please Log in.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/network-request-failed':
      return 'Check your internet connection and try again.';
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return 'Please use Log in with Google.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'Unable to sign in right now.';
  }
}

const GoogleGIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[17px] w-[17px] shrink-0">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

const OWNER_STEPS: OwnerWizardStep[] = [
  'type',
  'name',
  'staff',
  'salary',
  'location',
  'summary',
];

function getBusinessNamePrompt(
  businessTypeId: string,
  categoryKey: string | undefined,
  subType: string
): { question: string; placeholder: string } {
  if (categoryKey === 'other') {
    return {
      question: 'अपने Business का नाम लिखें',
      placeholder: subType ? `जैसे: My ${subType}` : 'जैसे: Balaji Enterprises',
    };
  }
  switch (businessTypeId) {
    case 'shopkeeper':
      return {
        question: 'आपकी Shop का नाम क्या है?',
        placeholder: subType.includes('बर्तन')
          ? 'जैसे: Laxmi Bartan Bhandar'
          : subType.includes('किराना')
            ? 'जैसे: Gupta Kirana Store'
            : subType.includes('मेडिकल')
              ? 'जैसे: Apollo Medical Store'
              : 'जैसे: Sharma Garments / Fashion Point',
      };
    case 'office':
      return {
        question: 'आपके Office का नाम क्या है?',
        placeholder: 'जैसे: Verma & Co. CA Office',
      };
    case 'company':
      return {
        question: 'आपकी Company का नाम क्या है?',
        placeholder: 'जैसे: Apex Solutions Pvt Ltd',
      };
    case 'factory':
      return {
        question: 'आपकी Factory का नाम क्या है?',
        placeholder: 'जैसे: Shakti Agro / Textile Mills',
      };
    case 'service':
      return {
        question:
          categoryKey === 'hotel_lodge'
            ? 'आपके Hotel / Lodge का नाम क्या है?'
            : 'आपके Restaurant / Cafe का नाम क्या है?',
        placeholder:
          categoryKey === 'hotel_lodge'
            ? 'जैसे: Hotel Royal Palace'
            : 'जैसे: Spice Garden Restaurant',
      };
    case 'coaching':
      return {
        question:
          categoryKey === 'tuition'
            ? 'आपकी Tuition / Classes का नाम क्या है?'
            : 'आपकी Coaching का नाम क्या है?',
        placeholder:
          categoryKey === 'tuition'
            ? 'जैसे: Bright Future Classes'
            : 'जैसे: Sankalp PSC Academy',
      };
    case 'landlord':
      return {
        question: 'आपकी Property / Building का नाम क्या है?',
        placeholder: 'जैसे: Shanti Niwas / Om PG Hostel',
      };
    case 'contractor':
      return {
        question: 'आपकी Firm / Contractor का नाम क्या है?',
        placeholder: 'जैसे: Mishra Construction Works',
      };
    default:
      return {
        question: 'अपने Business का नाम लिखें',
        placeholder: 'जैसे: My Business Name',
      };
  }
}

export const WelcomeSetupModal: React.FC<WelcomeSetupModalProps> = ({
  isOpen,
  startAtBusinessType = false,
  onCloseIfSwitcher,
  onComplete,
  onBeforeGoogleAuth,
  onGoogleAuthCancelled,
  onGoogleAuthComplete,
}) => {
  const [selectedCategory, setSelectedCategory] =
    useState<UserAccountType | null>(null);
  const [selectedRole, setSelectedRole] = useState<RoleOption>(
    OWNER_ROLE_OPTIONS[0]
  );

  // Fast Owner / Business Multi-Step Wizard State
  const [ownerStep, setOwnerStep] = useState<OwnerWizardStep>('type');
  const [maxStaffCount, setMaxStaffCount] = useState<number>(9);
  const [customStaffInput, setCustomStaffInput] = useState<string>('');
  const [maxStaffSalary, setMaxStaffSalary] = useState<number>(20000);
  const [customSalaryInput, setCustomSalaryInput] = useState<string>('');
  const [stateCode, setStateCode] = useState<string>('');
  const [stateSearch, setStateSearch] = useState<string>('');
  const [district, setDistrict] = useState<string>('');
  const [customDistrictInput, setCustomDistrictInput] = useState<string>('');

  // Domain-specific setup states (Grouped Categories + Sub-type drill-down + Business Name)
  const [pickedCategory, setPickedCategory] =
    useState<BusinessCategoryOption | null>(null);
  const [selectedSubType, setSelectedSubType] = useState<string>('');
  const [customSubTypeInput, setCustomSubTypeInput] = useState<string>('');
  const [businessNameInput, setBusinessNameInput] = useState<string>('');
  const [coachingExam, setCoachingExam] = useState<string>('PSC / UPSC');
  const [coachingBatches, setCoachingBatches] = useState<string[]>([
    'PSC Foundation Batch',
    'PSC Prelims Target',
  ]);
  const [customBatchInput, setCustomBatchInput] = useState<string>('');
  const [coachingFeePlan, setCoachingFeePlan] = useState<'one_time' | 'emi' | 'monthly'>('emi');
  const [landlordPropertyType, setLandlordPropertyType] = useState<string>('Rooms / House');
  const [hospitalityVenueType, setHospitalityVenueType] = useState<string>('Restaurant / Cafe');
  const [contractorWorkType, setContractorWorkType] = useState<string>('Civil / Building Work');

  // Optional Mobile / Password form
  const [showPasswordView, setShowPasswordView] = useState(false);
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [busyAction, setBusyAction] = useState<'google' | 'form' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedCategory(startAtBusinessType ? 'shopkeeper' : null);
      setOwnerStep('type');
      setPickedCategory(null);
      setSelectedSubType('');
      setCustomSubTypeInput('');
      setBusinessNameInput('');
      setCustomStaffInput('');
      setCustomSalaryInput('');
      setStateCode('');
      setStateSearch('');
      setDistrict('');
      setCustomDistrictInput('');
      setCustomBatchInput('');
      setShowPasswordView(false);
      setErrorMsg('');
      setInfoMsg('');
    }
  }, [isOpen, startAtBusinessType]);

  const activeStateRule = useMemo(
    () => (stateCode ? getStateRule(stateCode) : null),
    [stateCode]
  );

  const filteredStates = useMemo(
    () => searchIndianStates(stateSearch),
    [stateSearch]
  );

  const complianceEval = useMemo(
    () =>
      evaluateBusinessCompliance({
        businessTypeId: selectedRole.id,
        businessSubType: selectedSubType,
        maxStaffCount,
        maxStaffSalary,
        stateCode: stateCode || 'BR',
      }),
    [selectedRole.id, selectedSubType, maxStaffCount, maxStaffSalary, stateCode]
  );

  const activeDomain = useMemo(
    () => getDomainConfigById(selectedRole.id),
    [selectedRole.id]
  );

  if (!isOpen) return null;

  const isBusy = busyAction !== null;
  const isOwner = selectedCategory === 'shopkeeper';
  const ownerStepIndex = OWNER_STEPS.indexOf(ownerStep);

  const handleChooseCategoryOption = (cat: BusinessCategoryOption) => {
    const icon = CATEGORY_ICON_MAP[cat.key] || LayoutGrid;
    setPickedCategory(cat);
    setSelectedRole({
      id: cat.businessTypeId,
      label: cat.label,
      fullLabel: cat.fullLabel,
      defaultPlaceSuffix: cat.defaultPlaceSuffix,
      icon,
    });
    setSelectedSubType('');
    setCustomSubTypeInput('');
    setErrorMsg('');
  };

  const handleChooseSubType = (subLabel: string, subId?: string) => {
    const cleanSub = subLabel.trim();
    if (!cleanSub) return;
    setSelectedSubType(cleanSub);
    setCustomSubTypeInput('');

    const bType = pickedCategory?.businessTypeId || selectedRole.id;
    if (bType === 'coaching') {
      setCoachingExam(cleanSub);
      const matchedPreset = COACHING_EXAM_PRESETS.find(
        (p) => p.id === subId || p.label.toLowerCase() === cleanSub.toLowerCase()
      );
      if (matchedPreset) {
        setCoachingBatches(matchedPreset.suggestedBatches.map((b) => b.name));
        setMaxStaffSalary(matchedPreset.suggestedBatches[0]?.defaultFee || 12000);
        setCoachingFeePlan(
          matchedPreset.id === 'board_school' || pickedCategory?.key === 'tuition'
            ? 'monthly'
            : 'emi'
        );
      } else {
        setCoachingBatches([`${cleanSub} Morning Batch`, `${cleanSub} Evening Batch`]);
        if (pickedCategory?.key === 'tuition') {
          setCoachingFeePlan('monthly');
          setMaxStaffSalary(1500);
        } else {
          setCoachingFeePlan('emi');
          setMaxStaffSalary(12000);
        }
      }
      setOwnerStep('name');
      return;
    }

    if (bType === 'landlord') {
      setLandlordPropertyType(cleanSub);
    } else if (bType === 'service') {
      setHospitalityVenueType(cleanSub);
    } else if (bType === 'contractor') {
      setContractorWorkType(cleanSub);
    }
    setOwnerStep('name');
  };

  const handleConfirmBusinessName = () => {
    setErrorMsg('');
    if (selectedRole.id === 'coaching') {
      setOwnerStep('salary');
    } else {
      setOwnerStep('staff');
    }
  };

  const buildActiveBusinessProfile = (): BusinessSetupProfile | undefined => {
    if (!isOwner) return undefined;
    const base = buildBusinessProfileFromWizard({
      businessTypeId: selectedRole.id,
      businessTypeLabel: selectedRole.fullLabel,
      businessSubType: selectedSubType || undefined,
      maxStaffCount,
      maxStaffSalary,
      stateCode: stateCode || 'BR',
      district:
        district ||
        customDistrictInput.trim() ||
        activeStateRule?.districts[0] ||
        '',
    });
    const trimmedBizName = businessNameInput.trim();
    return {
      ...base,
      businessDisplayName: trimmedBizName || undefined,
      businessSubType: selectedSubType || base.businessSubType,
      coachingExam:
        selectedRole.id === 'coaching'
          ? selectedSubType || coachingExam
          : undefined,
      coachingBatches:
        selectedRole.id === 'coaching'
          ? coachingBatches.length > 0
            ? coachingBatches
            : [`${selectedSubType || coachingExam} Batch 1`]
          : undefined,
      coachingFeePlan:
        selectedRole.id === 'coaching' ? coachingFeePlan : undefined,
      landlordPropertyType:
        selectedRole.id === 'landlord'
          ? selectedSubType || landlordPropertyType
          : undefined,
      hospitalityVenueType:
        selectedRole.id === 'service'
          ? selectedSubType || hospitalityVenueType
          : undefined,
      contractorWorkType:
        selectedRole.id === 'contractor'
          ? selectedSubType || contractorWorkType
          : undefined,
    };
  };

  const handleSelectCategory = (cat: UserAccountType) => {
    setSelectedCategory(cat);
    setSelectedRole(
      cat === 'shopkeeper' ? OWNER_ROLE_OPTIONS[0] : STAFF_ROLE_OPTIONS[0]
    );
    if (cat === 'shopkeeper') {
      setOwnerStep('type');
      setPickedCategory(null);
      setSelectedSubType('');
      setBusinessNameInput('');
    }
    setShowPasswordView(false);
    setErrorMsg('');
    setInfoMsg('');
  };

  const handleOwnerBack = () => {
    setErrorMsg('');
    if (ownerStep === 'type') {
      if (pickedCategory) {
        setPickedCategory(null);
        setSelectedSubType('');
        setCustomSubTypeInput('');
      } else if (startAtBusinessType && onCloseIfSwitcher) {
        onCloseIfSwitcher();
      } else {
        setSelectedCategory(null);
      }
    } else if (ownerStep === 'name') {
      setOwnerStep('type');
    } else if (ownerStep === 'staff') {
      setOwnerStep('name');
    } else if (ownerStep === 'salary') {
      if (selectedRole.id === 'coaching') {
        setOwnerStep('name');
      } else {
        setOwnerStep('staff');
      }
    } else if (ownerStep === 'location') {
      if (stateCode) {
        setStateCode('');
        setDistrict('');
      } else {
        setOwnerStep('salary');
      }
    } else if (ownerStep === 'summary') {
      setOwnerStep('location');
    }
  };

  const handleQuickStartBusiness = () => {
    const profile = buildActiveBusinessProfile();
    const typedName = businessNameInput.trim();
    const placeName =
      typedName ||
      (selectedSubType
        ? `${selectedSubType}${district ? ` · ${district}` : ''}`
        : district
          ? `${selectedRole.label} · ${district}`
          : `My ${selectedRole.defaultPlaceSuffix}`);
    onComplete({
      userType: 'shopkeeper',
      roleSubType: selectedSubType || selectedRole.fullLabel,
      name: typedName || `${selectedRole.label} Owner`,
      salary: 0,
      workplace: placeName,
      phone: '',
      defaultSalaryRule: DEFAULT_26_SALARY_RULE,
      businessProfile: profile,
    });
  };

  const handleGoogleContinue = async (
    overrideCategory?: UserAccountType | 'auto'
  ) => {
    const targetCategory = overrideCategory ?? selectedCategory ?? 'staff';
    setErrorMsg('');
    setInfoMsg('');
    setBusyAction('google');

    try {
      onBeforeGoogleAuth?.();
      const cred = await signInWithPopup(auth, googleProvider);
      const businessProfile =
        targetCategory === 'shopkeeper' ? buildActiveBusinessProfile() : undefined;
      await onGoogleAuthComplete({
        user: cred.user,
        category: targetCategory,
        roleSubType:
          targetCategory === 'auto'
            ? ''
            : selectedSubType || selectedRole.fullLabel,
        defaultPlaceSuffix:
          targetCategory === 'auto' ? 'Shop' : selectedRole.defaultPlaceSuffix,
        businessName:
          targetCategory === 'shopkeeper' ? businessNameInput.trim() : '',
        phone: '',
        joinCode: '',
        businessProfile,
      });
    } catch (err) {
      onGoogleAuthCancelled?.();
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    const resolved = resolveIdentifier(identifier);
    if (!resolved) {
      setErrorMsg('Enter a valid Mobile Number or Email.');
      return;
    }

    if (mode === 'forgot') {
      if (resolved.isMobile) {
        setErrorMsg('Enter your Email address or use Log in with Google.');
        return;
      }
      setBusyAction('form');
      try {
        await sendPasswordResetEmail(auth, resolved.authEmail);
        setInfoMsg(`Reset link sent to ${resolved.authEmail}.`);
      } catch (err) {
        setErrorMsg(mapFirebaseAuthError(err));
      } finally {
        setBusyAction(null);
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup' && !fullName.trim()) {
      setErrorMsg('Please enter your name.');
      return;
    }

    const activeCat: UserAccountType = selectedCategory ?? 'staff';
    const businessProfile =
      activeCat === 'shopkeeper' ? buildActiveBusinessProfile() : undefined;
    setBusyAction('form');
    try {
      if (mode === 'login') {
        const cred = await signInWithEmailAndPassword(
          auth,
          resolved.authEmail,
          password
        );
        const displayName =
          cred.user.displayName ||
          (resolved.isMobile ? '' : resolved.authEmail.split('@')[0]);
        onComplete({
          userType: activeCat,
          roleSubType: selectedSubType || selectedRole.fullLabel,
          name: displayName,
          salary: 0,
          workplace:
            activeCat === 'shopkeeper' ? businessNameInput.trim() : '',
          phone: resolved.phone,
          defaultSalaryRule: DEFAULT_26_SALARY_RULE,
          businessProfile,
        });
      } else {
        const cred = await createUserWithEmailAndPassword(
          auth,
          resolved.authEmail,
          password
        );
        const trimmedName = fullName.trim();
        await updateProfile(cred.user, { displayName: trimmedName }).catch(
          () => {}
        );
        if (!resolved.isMobile) {
          void sendEmailVerification(cred.user).catch(() => {});
        }
        onComplete({
          userType: activeCat,
          roleSubType: selectedSubType || selectedRole.fullLabel,
          name: trimmedName,
          salary: 0,
          workplace:
            activeCat === 'shopkeeper' ? businessNameInput.trim() : '',
          phone: resolved.phone,
          defaultSalaryRule: DEFAULT_26_SALARY_RULE,
          businessProfile,
        });
      }
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-auth-heading"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-slate-950/24 p-4 backdrop-blur-[4px] pt-safe pb-safe"
    >
      <h1 id="welcome-auth-heading" className="sr-only">
        Choose account type
      </h1>

      {/* ============================================================== */}
      {/* ZERO-BOX FLOATING GLASS PILLS POP-UP                           */}
      {/* ============================================================== */}
      {showPasswordView ? (
        <div className="w-full max-w-[366px] rounded-[34px] border border-white/85 bg-white/82 p-5 text-slate-900 shadow-[0_28px_70px_-14px_rgba(15,23,42,0.3)] backdrop-blur-2xl">
          <form
            onSubmit={(e) => void handlePasswordSubmit(e)}
            className="space-y-3"
          >
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setShowPasswordView(false);
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                aria-label="Back"
                className="touch-manipulation flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white text-slate-800 shadow-2xs transition-colors hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <div className="font-display text-base font-bold">
                  {mode === 'signup'
                    ? 'Sign up'
                    : mode === 'forgot'
                      ? 'Reset Password'
                      : 'Log in'}
                </div>
                <div className="text-[11.5px] font-medium text-slate-600">
                  {selectedCategory ? selectedRole.fullLabel : 'Mobile or Email'}
                </div>
              </div>
            </div>

            {mode === 'signup' && (
              <input
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name"
                aria-label="Full Name"
                className="h-11 w-full rounded-full border border-white/85 bg-white/85 px-4 text-sm text-slate-900 placeholder:text-slate-500 focus:border-pink-500 focus:bg-white focus:outline-none"
              />
            )}

            <input
              type="text"
              inputMode="email"
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={
                mode === 'forgot' ? 'Email Address' : 'Mobile Number or Email'
              }
              aria-label="Mobile Number or Email"
              className="h-11 w-full rounded-full border border-white/85 bg-white/85 px-4 text-sm text-slate-900 placeholder:text-slate-500 focus:border-pink-500 focus:bg-white focus:outline-none"
            />

            {mode !== 'forgot' && (
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={
                    mode === 'signup' ? 'new-password' : 'current-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  aria-label="Password"
                  className="h-11 w-full rounded-full border border-white/85 bg-white/85 px-4 pr-11 text-sm text-slate-900 placeholder:text-slate-500 focus:border-pink-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="touch-manipulation absolute inset-y-0 right-1.5 flex w-9 items-center justify-center text-slate-500"
                >
                  {showPassword ? (
                    <Eye className="h-4 w-4" />
                  ) : (
                    <EyeOff className="h-4 w-4" />
                  )}
                </button>
              </div>
            )}

            {errorMsg && (
              <p className="text-center text-xs font-medium text-rose-600">
                {errorMsg}
              </p>
            )}
            {infoMsg && (
              <p className="text-center text-xs font-medium text-emerald-700">
                {infoMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={isBusy}
              className={`touch-manipulation flex h-12 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-bold text-white shadow-md transition-transform active:scale-[0.985] disabled:opacity-60 ${
                isOwner
                  ? 'bg-gradient-to-r from-pink-500 via-rose-500 to-fuchsia-600 shadow-pink-500/25'
                  : 'bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-600 shadow-emerald-500/25'
              }`}
            >
              {busyAction === 'form' && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              <span>
                {mode === 'login'
                  ? 'Log in'
                  : mode === 'signup'
                    ? 'Sign up'
                    : 'Send Reset Link'}
              </span>
            </button>

            <div className="flex items-center justify-center gap-2 pt-0.5 text-xs text-slate-600">
              {mode === 'login' ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className="font-semibold text-slate-900 hover:underline"
                  >
                    Sign up
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setErrorMsg('');
                      setInfoMsg('');
                    }}
                    className="hover:underline"
                  >
                    Forgot password?
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="font-semibold text-slate-900 hover:underline"
                >
                  Back to Log in
                </button>
              )}
            </div>
          </form>
        </div>
      ) : (
        <div className="flex w-full max-w-[374px] flex-col items-center gap-3">
          {selectedCategory === null ? (
            <>
              {/* STAGE 1: ONLY Owner / Business & Staff / Member Floating Glass Pills */}
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleSelectCategory('shopkeeper')}
                className="touch-manipulation group flex h-[74px] w-full items-center gap-3.5 rounded-full border border-white/85 bg-white/75 px-3 pr-5 text-left text-slate-900 shadow-[0_20px_50px_-14px_rgba(15,23,42,0.3)] backdrop-blur-2xl transition-all hover:bg-white/95 active:scale-[0.97] disabled:opacity-60"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/30">
                  <Store className="h-5.5 w-5.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-display text-[16px] font-extrabold">
                    Owner / Business
                  </div>
                  <div className="text-[11.5px] text-slate-600">
                    Shopkeeper · Company · Coaching
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-slate-400 transition-transform group-hover:translate-x-0.5" />
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleSelectCategory('staff')}
                className="touch-manipulation group flex h-[74px] w-full items-center gap-3.5 rounded-full border border-white/85 bg-white/75 px-3 pr-5 text-left text-slate-900 shadow-[0_20px_50px_-14px_rgba(15,23,42,0.3)] backdrop-blur-2xl transition-all hover:bg-white/95 active:scale-[0.97] disabled:opacity-60"
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/30">
                  <UserCheck className="h-5.5 w-5.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-display text-[16px] font-extrabold">
                    Staff / Member
                  </div>
                  <div className="text-[11.5px] text-slate-600">
                    Staff · Worker · Student · Tenant
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-slate-400 transition-transform group-hover:translate-x-0.5" />
              </button>

              {errorMsg && (
                <p className="text-center text-xs font-semibold text-rose-600">
                  {errorMsg}
                </p>
              )}
            </>
          ) : isOwner ? (
            <>
              {/* ====================================================== */}
              {/* OWNER / BUSINESS SMART AUTO-SETUP WIZARD (5 FAST STEPS)*/}
              {/* ====================================================== */}
              <div className="flex w-full items-center gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleOwnerBack}
                  aria-label="Back"
                  className="touch-manipulation flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/85 bg-white/80 text-slate-900 shadow-lg backdrop-blur-xl transition-colors hover:bg-white"
                >
                  <ArrowLeft className="h-4.5 w-4.5" />
                </button>
                <div className="grid flex-1 grid-cols-2 gap-1 rounded-full border border-white/85 bg-white/75 p-1 shadow-lg backdrop-blur-xl">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleSelectCategory('shopkeeper')}
                    className="touch-manipulation h-9 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 text-xs font-bold text-white shadow-sm"
                  >
                    Owner / Business
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleSelectCategory('staff')}
                    className="touch-manipulation h-9 rounded-full text-xs font-bold text-slate-700 transition-all hover:bg-white/60"
                  >
                    Staff
                  </button>
                </div>
              </div>

              {/* Compact 5-Step Progress Dots */}
              <div className="flex w-full items-center justify-center gap-1.5 px-2">
                {OWNER_STEPS.map((stepKey, idx) => (
                  <button
                    key={stepKey}
                    type="button"
                    disabled={idx > ownerStepIndex || isBusy}
                    onClick={() => {
                      if (idx < ownerStepIndex) setOwnerStep(stepKey);
                    }}
                    aria-label={`Step ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === ownerStepIndex
                        ? 'w-7 bg-gradient-to-r from-pink-500 to-rose-500 shadow-sm'
                        : idx < ownerStepIndex
                          ? 'w-4 bg-pink-400/80 hover:bg-pink-500'
                          : 'w-2.5 bg-white/70'
                    }`}
                  />
                ))}
              </div>

              {/* STEP 1: FLOATING ZERO-BOX GROUPED PILLS -> SUB-TYPE PILL CLOUD */}
              {ownerStep === 'type' && (
                <div className="flex w-full flex-col items-center gap-3">
                  {!pickedCategory ? (
                    <>
                      <div className="rounded-full border border-white/90 bg-white/90 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                        किस type का Business है?
                      </div>

                      <div className="flex w-full flex-col items-center gap-2.5 py-0.5">
                        {BUSINESS_CATEGORY_GROUPS.map((group) => (
                          <div
                            key={group.id}
                            className="flex w-full flex-wrap items-center justify-center gap-2"
                          >
                            {group.items.map((item) => {
                              const Icon = CATEGORY_ICON_MAP[item.key] || LayoutGrid;
                              const isHighlighted =
                                selectedRole.id === item.businessTypeId &&
                                selectedRole.label === item.label;
                              return (
                                <button
                                  key={item.key}
                                  type="button"
                                  onClick={() => handleChooseCategoryOption(item)}
                                  className={`touch-manipulation inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[13.5px] font-bold transition-all active:scale-[0.95] ${
                                    isHighlighted
                                      ? 'border-pink-400 bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-[0_10px_24px_-6px_rgba(236,72,153,0.55)]'
                                      : 'border-white/90 bg-white/92 text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl hover:bg-white'
                                  }`}
                                >
                                  <Icon
                                    className={`h-4 w-4 shrink-0 ${
                                      isHighlighted ? 'text-white' : 'text-slate-700'
                                    }`}
                                  />
                                  <span>{item.label}</span>
                                </button>
                              );
                            })}
                            {group.id === 'property_site' && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleChooseCategoryOption(OTHER_BUSINESS_OPTION)
                                }
                                className="touch-manipulation inline-flex h-11 items-center gap-2 rounded-full border border-white/90 bg-white/92 px-4 text-[13.5px] font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl transition-all hover:bg-white active:scale-[0.95]"
                              >
                                <LayoutGrid className="h-4 w-4 shrink-0 text-slate-700" />
                                <span>Other</span>
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="rounded-full border border-white/90 bg-white/90 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                        {pickedCategory.subtypeQuestion}
                      </div>

                      <div className="flex max-h-[300px] w-full flex-wrap items-center justify-center gap-2 overflow-y-auto py-1">
                        {pickedCategory.subtypes.map((sub, idx) => {
                          const isPicked =
                            selectedSubType === sub.label ||
                            (!selectedSubType && idx === 0);
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => handleChooseSubType(sub.label, sub.id)}
                              className={`touch-manipulation inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-[13px] font-bold transition-all active:scale-[0.95] ${
                                isPicked
                                  ? 'border-pink-400 bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-[0_10px_24px_-6px_rgba(236,72,153,0.5)]'
                                  : 'border-white/90 bg-white/92 text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl hover:bg-white'
                              }`}
                            >
                              <span>{sub.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Custom Sub-type Floating Pill */}
                      <div className="flex h-11 w-full items-center gap-1.5 rounded-full border border-white/90 bg-white/90 p-1 pl-3.5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                        <Sparkles className="h-4 w-4 shrink-0 text-pink-500" />
                        <input
                          type="text"
                          value={customSubTypeInput}
                          onChange={(e) => setCustomSubTypeInput(e.target.value)}
                          placeholder={pickedCategory.subtypePlaceholder}
                          className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={!customSubTypeInput.trim()}
                          onClick={() => handleChooseSubType(customSubTypeInput.trim())}
                          className="touch-manipulation inline-flex h-9 items-center gap-1 rounded-full bg-slate-900 px-3.5 text-xs font-bold text-white disabled:opacity-35"
                        >
                          <span>Next</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* STEP 1B / 2: BUSINESS / SHOP / HOTEL / COACHING NAME */}
              {ownerStep === 'name' && (() => {
                const prompt = getBusinessNamePrompt(
                  selectedRole.id,
                  pickedCategory?.key,
                  selectedSubType
                );
                const RoleIcon = selectedRole.icon || Store;
                return (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleConfirmBusinessName();
                    }}
                    className="flex w-full flex-col items-center gap-3 py-1"
                  >
                    <div className="rounded-full border border-white/90 bg-white/90 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                      {prompt.question}
                    </div>

                    {selectedSubType && (
                      <div className="inline-flex items-center gap-1.5 rounded-full border border-pink-200/80 bg-pink-50/90 px-3.5 py-1 text-[11.5px] font-bold text-pink-700 shadow-xs backdrop-blur-xl">
                        <RoleIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {selectedRole.label} · {selectedSubType}
                        </span>
                      </div>
                    )}

                    <div className="flex h-13 w-full items-center gap-2 rounded-full border border-white/95 bg-white/95 p-1.5 pl-4 shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
                      <RoleIcon className="h-4.5 w-4.5 shrink-0 text-pink-500" />
                      <input
                        type="text"
                        autoFocus
                        value={businessNameInput}
                        onChange={(e) => setBusinessNameInput(e.target.value)}
                        placeholder={prompt.placeholder}
                        className="min-w-0 flex-1 bg-transparent text-sm font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="touch-manipulation inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-4 text-xs font-bold text-white shadow-md shadow-pink-500/35 transition-transform active:scale-95"
                      >
                        <span>Next</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleConfirmBusinessName}
                      className="rounded-full border border-white/80 bg-white/75 px-4 py-1.5 text-[11.5px] font-semibold text-slate-700 shadow-xs backdrop-blur-xl hover:bg-white"
                    >
                      बाद में नाम लिखेंगे (Skip) →
                    </button>
                  </form>
                );
              })()}

              {/* STEP 2: TEAM / UNITS COUNT */}
              {ownerStep === 'staff' && (
                <div className="flex w-full flex-col items-center gap-2.5">
                  <div className="rounded-full border border-white/85 bg-white/82 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-sm backdrop-blur-xl">
                    {selectedSubType
                      ? `${selectedSubType} · ${activeDomain.wizard.countQuestion}`
                      : activeDomain.wizard.countQuestion}
                  </div>

                  <div className="grid w-full grid-cols-2 gap-2">
                    {activeDomain.wizard.countOptions.map((opt) => {
                      const isPicked = opt.value === maxStaffCount;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setMaxStaffCount(opt.value);
                            setCustomStaffInput('');
                            setOwnerStep('salary');
                          }}
                          className={`touch-manipulation flex flex-col items-start rounded-[24px] border px-3.5 py-3 text-left shadow-md backdrop-blur-2xl transition-all active:scale-[0.96] ${
                            isPicked
                              ? 'border-pink-400 bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-pink-500/30'
                              : 'border-white/85 bg-white/84 text-slate-900 hover:bg-white'
                          }`}
                        >
                          <span className="font-display text-[14px] font-extrabold">
                            {opt.label}
                          </span>
                          <span
                            className={`mt-0.5 text-[10.5px] font-medium ${
                              isPicked ? 'text-pink-100' : 'text-slate-500'
                            }`}
                          >
                            {opt.sub}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick Exact Count Pill */}
                  <div className="flex h-11 w-full items-center gap-1.5 rounded-full border border-white/85 bg-white/80 p-1 pl-3.5 shadow-md backdrop-blur-xl">
                    <Users className="h-4 w-4 shrink-0 text-pink-500" />
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={5000}
                      value={customStaffInput}
                      onChange={(e) => setCustomStaffInput(e.target.value)}
                      placeholder={activeDomain.wizard.countPlaceholder}
                      className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!customStaffInput.trim() || Number(customStaffInput) < 1}
                      onClick={() => {
                        const n = Math.max(1, Math.round(Number(customStaffInput)));
                        if (Number.isFinite(n) && n >= 1) {
                          setMaxStaffCount(n);
                          setOwnerStep('salary');
                        }
                      }}
                      className="touch-manipulation inline-flex h-9 items-center gap-1 rounded-full bg-slate-900 px-3.5 text-xs font-bold text-white transition-all hover:bg-slate-800 disabled:opacity-35"
                    >
                      <span>Next</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: COACHING BATCHES + EMI/ONE-TIME FEES  OR  RENT/SALARY */}
              {ownerStep === 'salary' && (
                <div className="flex w-full flex-col items-center gap-2.5">
                  {selectedRole.id === 'coaching' ? (
                    <>
                      <div className="rounded-full border border-white/85 bg-white/84 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-sm backdrop-blur-xl">
                        Batches और Fee System (One-Time / EMI) सेट करें
                      </div>

                      <div className="w-full space-y-2.5 rounded-[26px] border border-white/85 bg-white/86 p-3.5 shadow-lg backdrop-blur-2xl">
                        <div>
                          <div className="text-[11px] font-bold text-slate-600">
                            Active Batches ({coachingBatches.length})
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {coachingBatches.map((b) => (
                              <button
                                key={b}
                                type="button"
                                onClick={() => {
                                  if (coachingBatches.length > 1) {
                                    setCoachingBatches((prev) =>
                                      prev.filter((item) => item !== b)
                                    );
                                  }
                                }}
                                title="Tap to remove batch"
                                className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-bold text-violet-800"
                              >
                                <span>{b}</span>
                                {coachingBatches.length > 1 && (
                                  <span className="opacity-60">×</span>
                                )}
                              </button>
                            ))}
                          </div>
                          <div className="mt-2 flex items-center gap-1.5">
                            <input
                              type="text"
                              value={customBatchInput}
                              onChange={(e) => setCustomBatchInput(e.target.value)}
                              placeholder="Add batch (e.g. Railway Evening)"
                              className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 focus:border-violet-500 focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={!customBatchInput.trim()}
                              onClick={() => {
                                const b = customBatchInput.trim();
                                if (b && !coachingBatches.includes(b)) {
                                  setCoachingBatches((prev) => [...prev, b]);
                                }
                                setCustomBatchInput('');
                              }}
                              className="h-9 rounded-xl bg-violet-600 px-3 text-xs font-bold text-white disabled:opacity-40"
                            >
                              + Add
                            </button>
                          </div>
                        </div>

                        <div>
                          <div className="text-[11px] font-bold text-slate-600">
                            Fee Payment Mode
                          </div>
                          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                            {(
                              [
                                ['emi', 'EMI / Installment'],
                                ['one_time', 'One-Time'],
                                ['monthly', 'Monthly'],
                              ] as const
                            ).map(([k, lbl]) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => setCoachingFeePlan(k)}
                                className={`touch-manipulation rounded-xl border py-2 text-[11px] font-bold transition-all ${
                                  coachingFeePlan === k
                                    ? 'border-violet-600 bg-violet-600 text-white'
                                    : 'border-slate-200 bg-slate-50 text-slate-700'
                                }`}
                              >
                                {lbl}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="text-[11px] font-bold text-slate-600">
                            {coachingFeePlan === 'monthly'
                              ? 'Typical Monthly Fee (₹)'
                              : 'Typical Course Fee (₹)'}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <input
                              type="number"
                              inputMode="numeric"
                              value={customSalaryInput || String(maxStaffSalary)}
                              onChange={(e) => {
                                setCustomSalaryInput(e.target.value);
                                const v = Number(e.target.value);
                                if (Number.isFinite(v) && v > 0) setMaxStaffSalary(v);
                              }}
                              placeholder="e.g. 12000"
                              className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 font-mono-num text-sm font-bold text-slate-900 focus:border-violet-500 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setOwnerStep('location')}
                              className="touch-manipulation inline-flex h-10 items-center gap-1 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white"
                            >
                              <span>Next</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="rounded-full border border-white/85 bg-white/82 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-sm backdrop-blur-xl">
                        {activeDomain.wizard.amountQuestion}
                      </div>

                      <div className="grid w-full grid-cols-2 gap-2">
                        {activeDomain.wizard.amountOptions.map((opt) => {
                          const isPicked = opt.value === maxStaffSalary;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                setMaxStaffSalary(opt.value);
                                setCustomSalaryInput('');
                                setOwnerStep('location');
                              }}
                              className={`touch-manipulation flex flex-col items-start rounded-[22px] border px-3 py-2.5 text-left shadow-md backdrop-blur-2xl transition-all active:scale-[0.96] ${
                                isPicked
                                  ? 'border-pink-400 bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-pink-500/30'
                                  : 'border-white/85 bg-white/85 text-slate-900 hover:bg-white'
                              }`}
                            >
                              <span className="font-mono-num text-[13px] font-extrabold">
                                {opt.label}
                              </span>
                              <span
                                className={`mt-0.5 text-[10px] font-medium ${
                                  isPicked ? 'text-pink-100' : 'text-slate-500'
                                }`}
                              >
                                {opt.sub}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Quick Exact Amount Pill */}
                      <div className="flex h-11 w-full items-center gap-1.5 rounded-full border border-white/85 bg-white/80 p-1 pl-3.5 shadow-md backdrop-blur-xl">
                        <IndianRupee className="h-4 w-4 shrink-0 text-pink-500" />
                        <input
                          type="number"
                          inputMode="numeric"
                          min={100}
                          max={10000000}
                          value={customSalaryInput}
                          onChange={(e) => setCustomSalaryInput(e.target.value)}
                          placeholder={activeDomain.wizard.amountPlaceholder}
                          className="min-w-0 flex-1 bg-transparent font-mono-num text-xs font-semibold text-slate-900 placeholder:font-sans placeholder:text-slate-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={!customSalaryInput.trim() || Number(customSalaryInput) < 100}
                          onClick={() => {
                            const n = Math.round(Number(customSalaryInput));
                            if (Number.isFinite(n) && n >= 100) {
                              setMaxStaffSalary(n);
                              setOwnerStep('location');
                            }
                          }}
                          className="touch-manipulation inline-flex h-9 items-center gap-1 rounded-full bg-slate-900 px-3.5 text-xs font-bold text-white transition-all hover:bg-slate-800 disabled:opacity-35"
                        >
                          <span>Next</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* STEP 4: STATE & DISTRICT */}
              {ownerStep === 'location' && (
                <div className="flex w-full flex-col items-center gap-2.5">
                  <div className="rounded-full border border-white/85 bg-white/82 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-sm backdrop-blur-xl">
                    {!activeStateRule
                      ? activeDomain.wizard.locationHint
                      : `${activeStateRule.name} · अपना District चुनें`}
                  </div>

                  {!activeStateRule ? (
                    <>
                      {/* Search State Input */}
                      <div className="flex h-11 w-full items-center gap-2 rounded-full border border-white/85 bg-white/85 px-3.5 shadow-md backdrop-blur-xl">
                        <Search className="h-4 w-4 shrink-0 text-slate-400" />
                        <input
                          type="text"
                          value={stateSearch}
                          onChange={(e) => setStateSearch(e.target.value)}
                          placeholder="Search all 36 States / UTs (e.g. Chhattisgarh, Bihar)"
                          className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none"
                        />
                      </div>

                      <div className="flex max-h-[260px] w-full flex-wrap justify-center gap-1.5 overflow-y-auto py-0.5">
                        {filteredStates.length === 0 ? (
                          <div className="rounded-full bg-white/80 px-4 py-2 text-xs font-semibold text-slate-500">
                            No matching state found
                          </div>
                        ) : (
                          filteredStates.map((st) => (
                            <button
                              key={st.code}
                              type="button"
                              onClick={() => {
                                setStateCode(st.code);
                                setDistrict('');
                                setCustomDistrictInput('');
                              }}
                              className="touch-manipulation inline-flex h-10 items-center gap-1.5 rounded-full border border-white/85 bg-white/85 px-3.5 text-xs font-bold text-slate-800 shadow-sm backdrop-blur-xl transition-all hover:border-pink-400 hover:bg-pink-50 active:scale-[0.95]"
                            >
                              <MapPin className="h-3.5 w-3.5 text-pink-500" />
                              <span>{st.name}</span>
                            </button>
                          ))
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex max-h-[190px] w-full flex-wrap justify-center gap-1.5 overflow-y-auto py-0.5">
                        {activeStateRule.districts.map((dist) => (
                          <button
                            key={dist}
                            type="button"
                            onClick={() => {
                              setDistrict(dist);
                              setCustomDistrictInput('');
                              setOwnerStep('summary');
                            }}
                            className={`touch-manipulation inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold shadow-sm backdrop-blur-xl transition-all active:scale-[0.95] ${
                              district === dist
                                ? 'border-pink-400 bg-gradient-to-r from-pink-500 to-rose-500 text-white'
                                : 'border-white/85 bg-white/86 text-slate-800 hover:bg-white'
                            }`}
                          >
                            <span>{dist}</span>
                          </button>
                        ))}
                      </div>

                      {/* Custom District Input */}
                      <div className="flex h-11 w-full items-center gap-1.5 rounded-full border border-white/85 bg-white/82 p-1 pl-3.5 shadow-md backdrop-blur-xl">
                        <MapPin className="h-4 w-4 shrink-0 text-pink-500" />
                        <input
                          type="text"
                          value={customDistrictInput}
                          onChange={(e) => setCustomDistrictInput(e.target.value)}
                          placeholder="या अपना District लिखें..."
                          className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const typed = customDistrictInput.trim();
                            setDistrict(
                              typed || activeStateRule.districts[0] || ''
                            );
                            setOwnerStep('summary');
                          }}
                          className="touch-manipulation inline-flex h-9 items-center gap-1 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-3.5 text-xs font-bold text-white shadow-sm"
                        >
                          <span>Continue</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* STEP 5: INSTANT AUTO-CALCULATED SYSTEM PREVIEW + LAUNCH */}
              {ownerStep === 'summary' && (
                <div className="flex w-full flex-col items-center gap-2.5">
                  <div className="w-full rounded-[28px] border border-white/90 bg-white/86 p-4 text-slate-900 shadow-[0_22px_55px_-14px_rgba(15,23,42,0.28)] backdrop-blur-2xl">
                    {/* Profile Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="inline-flex items-center gap-1 text-[11px] font-bold text-pink-600">
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{activeDomain.wizard.systemTitle}</span>
                        </div>
                        <div className="mt-0.5 font-display text-[15px] font-extrabold text-slate-900">
                          {businessNameInput.trim() ||
                            selectedSubType ||
                            selectedRole.label}
                        </div>
                        <div className="text-[11.5px] font-semibold text-slate-600">
                          {selectedRole.label}
                          {selectedSubType ? ` · ${selectedSubType}` : ''}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] font-medium text-slate-500">
                          <span>
                            {maxStaffCount} {activeDomain.wizard.countUnit}
                          </span>
                          <span>·</span>
                          <span>
                            {activeDomain.wizard.amountPrefix} ₹
                            {maxStaffSalary.toLocaleString('en-IN')}
                          </span>
                          <span>·</span>
                          <MapPin className="h-3 w-3 text-slate-400" />
                          <span>
                            {district ? `${district}, ` : ''}
                            {complianceEval.stateRule.name}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPickedCategory(null);
                          setOwnerStep('type');
                        }}
                        className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10.5px] font-bold text-slate-700 hover:bg-slate-100"
                      >
                        Edit
                      </button>
                    </div>

                    {/* Auto-Applied Domain Workspace & Statutory Tax / PF / ESIC / TA-DA Summary */}
                    <div className="mt-3 space-y-1.5 border-t border-slate-200/80 pt-2.5">
                      {activeDomain.mode === 'landlord' && (
                        <div className="flex items-start gap-2.5 rounded-2xl bg-amber-50/95 px-3 py-2.5 text-amber-950">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-600 text-white">
                            <Check className="h-3 w-3" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold">
                              RentBook · {selectedSubType || landlordPropertyType} Ready
                            </div>
                            <div className="mt-0.5 text-[10.5px] leading-snug text-amber-900/90">
                              Rooms Grid · Tenant Rent · Bijli Meter Billing · Security Deposit · Separate from Shop data.
                            </div>
                          </div>
                        </div>
                      )}

                      {activeDomain.mode === 'coaching' && (
                        <div className="flex items-start gap-2.5 rounded-2xl bg-violet-50/95 px-3 py-2.5 text-violet-950">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white">
                            <Check className="h-3 w-3" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold">
                              {selectedSubType || coachingExam} · {coachingBatches.length} Batches Ready
                            </div>
                            <div className="mt-0.5 text-[10.5px] leading-snug text-violet-900/90">
                              {coachingBatches.slice(0, 2).join(', ')} ·{' '}
                              {coachingFeePlan === 'emi'
                                ? 'EMI Installments'
                                : coachingFeePlan === 'one_time'
                                  ? 'One-Time Course Fee'
                                  : 'Monthly Fee'}{' '}
                              · Separate from Shop data.
                            </div>
                          </div>
                        </div>
                      )}

                      {selectedRole.id === 'service' && (
                        <div className="flex items-start gap-2.5 rounded-2xl bg-rose-50/95 px-3 py-2.5 text-rose-950">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white">
                            <Check className="h-3 w-3" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold">
                              {selectedSubType || hospitalityVenueType} Operations Ready
                            </div>
                            <div className="mt-0.5 text-[10.5px] leading-snug text-rose-900/90">
                              Live Tables/Rooms · Dept Shifts (Kitchen, Service, Desk) · Daily Cashbook · Separate from Shop.
                            </div>
                          </div>
                        </div>
                      )}

                      {selectedRole.id === 'contractor' && (
                        <div className="flex items-start gap-2.5 rounded-2xl bg-orange-50/95 px-3 py-2.5 text-orange-950">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-600 text-white">
                            <Check className="h-3 w-3" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold">
                              {selectedSubType || contractorWorkType} · Site Hajri Ready
                            </div>
                            <div className="mt-0.5 text-[10.5px] leading-snug text-orange-900/90">
                              Project Sites · Mistri/Helper Dihadi · Hafta Kharcha &amp; Material Ledger · Separate from Shop.
                            </div>
                          </div>
                        </div>
                      )}

                      {(() => {
                        const appliedRules = complianceEval.items.filter(
                          (item) => item.applies
                        );
                        if (appliedRules.length === 0) {
                          if (activeDomain.mode !== 'payroll') return null;
                          return (
                            <div className="flex items-start gap-2.5 rounded-2xl bg-emerald-50/95 px-3 py-2.5 text-emerald-950">
                              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                                <Check className="h-3 w-3" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-extrabold">
                                  कोई Tax / PF / ESIC / TA-DA लागू नहीं
                                </div>
                                <div className="mt-0.5 text-[10.5px] leading-snug text-emerald-800">
                                  आपके {maxStaffCount} {activeDomain.entityPlural} और{' '}
                                  {complianceEval.stateRule.name} rules के हिसाब से{' '}
                                  {activeDomain.brandTitle} अपने आप तैयार है।
                                </div>
                              </div>
                            </div>
                          );
                        }
                        return (
                          <>
                            <div className="px-0.5 text-[10.5px] font-bold text-slate-500">
                              System ने ये Tax / PF / TA-DA अपने आप लागू कर दिए हैं:
                            </div>
                            {appliedRules.map((item) => (
                              <div
                                key={item.key}
                                className="flex items-center justify-between gap-2 rounded-2xl bg-emerald-50/90 px-3 py-2 text-xs text-emerald-950"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 font-bold">
                                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                                      <Check className="h-2.5 w-2.5" />
                                    </span>
                                    <span className="truncate">{item.shortLabel}</span>
                                  </div>
                                  <div className="mt-0.5 pl-5.5 text-[10px] leading-tight text-emerald-800/90">
                                    {item.rateSummary}
                                  </div>
                                </div>
                                <span className="shrink-0 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                                  Auto-Set
                                </span>
                              </div>
                            ))}
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {errorMsg && (
                    <p className="text-center text-xs font-semibold text-rose-600">
                      {errorMsg}
                    </p>
                  )}

                  {/* Primary Launch CTA: Register / Login with Google */}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleGoogleContinue('shopkeeper')}
                    className="touch-manipulation flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-pink-500 via-rose-500 to-fuchsia-600 px-6 text-sm font-extrabold tracking-wide text-white shadow-xl shadow-pink-500/35 transition-transform active:scale-[0.98] disabled:opacity-60"
                  >
                    <span className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-white shadow-2xs">
                      {busyAction === 'google' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-700" />
                      ) : (
                        <GoogleGIcon />
                      )}
                    </span>
                    <span className="font-display truncate">
                      {busyAction === 'google'
                        ? 'Setting up…'
                        : activeDomain.wizard.launchCta}
                    </span>
                  </button>

                  {/* Secondary Actions: Mobile/Password + Instant Quick Start */}
                  <div className="flex w-full items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setShowPasswordView(true);
                        setErrorMsg('');
                        setInfoMsg('');
                      }}
                      className="touch-manipulation flex-1 rounded-full border border-white/85 bg-white/80 px-3.5 py-2 text-xs font-bold text-slate-800 shadow-xs backdrop-blur-md transition-colors hover:bg-white"
                    >
                      Mobile / Password
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleQuickStartBusiness}
                      className="touch-manipulation inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-slate-900/15 bg-slate-900/90 px-3.5 py-2 text-xs font-bold text-white shadow-xs backdrop-blur-md transition-colors hover:bg-slate-900"
                    >
                      <span>{activeDomain.wizard.openPageCta}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              {/* ====================================================== */}
              {/* STAFF / MEMBER FLOW (PRESERVED CLEANLY)                */}
              {/* ====================================================== */}
              <div className="flex w-full items-center gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    setSelectedCategory(null);
                    setErrorMsg('');
                  }}
                  aria-label="Back"
                  className="touch-manipulation flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/85 bg-white/80 text-slate-900 shadow-lg backdrop-blur-xl transition-colors hover:bg-white"
                >
                  <ArrowLeft className="h-4.5 w-4.5" />
                </button>
                <div className="grid flex-1 grid-cols-2 gap-1 rounded-full border border-white/85 bg-white/75 p-1 shadow-lg backdrop-blur-xl">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleSelectCategory('shopkeeper')}
                    className="touch-manipulation h-9 rounded-full text-xs font-bold text-slate-700 transition-all hover:bg-white/60"
                  >
                    Owner
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleSelectCategory('staff')}
                    className="touch-manipulation h-9 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-xs font-bold text-white shadow-sm transition-all"
                  >
                    Staff
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-2 py-1">
                {STAFF_ROLE_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const active = selectedRole.id === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setSelectedRole(option);
                        setErrorMsg('');
                      }}
                      className={`touch-manipulation inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[13px] font-bold shadow-md backdrop-blur-xl transition-all active:scale-[0.95] disabled:opacity-60 ${
                        active
                          ? 'border-emerald-400 bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-emerald-500/35'
                          : 'border-white/85 bg-white/82 text-slate-800 hover:bg-white'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>

              {errorMsg && (
                <p className="text-center text-xs font-semibold text-rose-600">
                  {errorMsg}
                </p>
              )}

              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleGoogleContinue('staff')}
                className="touch-manipulation flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-600 px-6 text-sm font-extrabold tracking-wide text-white shadow-xl shadow-emerald-500/35 transition-transform active:scale-[0.98] disabled:opacity-60"
              >
                <span className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-white shadow-2xs">
                  {busyAction === 'google' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-700" />
                  ) : (
                    <GoogleGIcon />
                  )}
                </span>
                <span className="font-display truncate">
                  {busyAction === 'google'
                    ? 'Opening…'
                    : `Register / Login · ${selectedRole.label}`}
                </span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setShowPasswordView(true);
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className="touch-manipulation rounded-full border border-white/80 bg-white/75 px-4 py-1.5 text-xs font-semibold text-slate-800 shadow-xs backdrop-blur-md transition-colors hover:bg-white"
              >
                Use Mobile / Password
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
