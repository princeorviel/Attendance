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
  SlidersHorizontal,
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
  ShopTradeType,
  UserAccountType,
} from '../types';
import {
  DEFAULT_26_SALARY_RULE,
  formatSalaryRuleLabel,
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
  ALL_BUSINESS_CATEGORY_OPTIONS,
  BUSINESS_CATEGORY_GROUPS,
  BusinessCategoryOption,
  SHOP_TRADE_TYPE_OPTIONS,
  formatShopBusinessLabel,
  getShopTradeTypeLabel,
} from '../utils/businessCatalog';
import { ShopSalaryRuleModal } from './ShopSalaryRuleModal';

type AuthMode = 'login' | 'signup' | 'forgot';
type OwnerWizardStep = 'type' | 'name' | 'staff' | 'salary' | 'location' | 'summary';
type StaffWizardStep =
  | 'role'
  | 'workplaceType'
  | 'post'
  | 'workplaceInfo'
  | 'salary'
  | 'personal';

const STAFF_WIZARD_STEPS: StaffWizardStep[] = [
  'role',
  'workplaceType',
  'post',
  'workplaceInfo',
  'salary',
  'personal',
];

const STAFF_SALARY_PRESETS = [
  6000, 8000, 10000, 12000, 15000, 18000, 20000, 25000, 30000, 40000,
];

function getDefaultStaffCategoryKey(roleId: string): string {
  switch (roleId) {
    case 'office_employee':
      return 'office';
    case 'worker_labour':
      return 'factory';
    case 'student':
      return 'coaching';
    case 'tenant':
      return 'landlord';
    case 'driver_delivery':
      return 'transport';
    case 'technician':
      return 'shopkeeper';
    default:
      return 'shopkeeper';
  }
}

function getStaffPostOptions(roleId: string, categoryKey: string): string[] {
  if (roleId === 'tenant' || categoryKey === 'landlord') {
    return ['Room Tenant', 'Flat Tenant', 'PG / Hostel Member', 'Shop Tenant', 'Family Tenant'];
  }
  if (roleId === 'student' || categoryKey === 'coaching' || categoryKey === 'tuition') {
    return ['Regular Student', 'Morning Batch', 'Evening Batch', 'Board Student', 'Competitive Exam'];
  }
  if (roleId === 'driver_delivery' || categoryKey === 'transport') {
    return [
      'Courier / Delivery Rider',
      'Truck / Heavy Driver',
      'Delivery Van / Auto',
      'Booking / Dispatch Clerk',
      'Car / Taxi Driver',
      'Warehouse / Loader',
      'Hub Supervisor',
      'Field Driver',
    ];
  }
  if (roleId === 'technician') {
    return [
      'Electrician',
      'AC / Fridge Mechanic',
      'Mobile / Laptop Tech',
      'Plumber',
      'Auto Mechanic',
      'CCTV / Computer Tech',
      'Helper Technician',
    ];
  }
  if (roleId === 'worker_labour' || categoryKey === 'factory' || categoryKey === 'contractor') {
    return [
      'Helper / Labour',
      'Machine Operator',
      'Mistri / Mason',
      'Supervisor',
      'Welder / Fitter',
      'Electrician / Plumber',
      'Packing / Loader',
      'Painter / POP',
    ];
  }
  if (roleId === 'office_employee' || categoryKey === 'office' || categoryKey === 'company') {
    return [
      'Office Staff',
      'Accountant',
      'Computer Operator',
      'Sales Executive',
      'Telecaller',
      'Manager / Supervisor',
      'Receptionist',
      'Field Executive',
      'HR / Admin',
      'IT / Software',
    ];
  }
  if (categoryKey === 'hotel_lodge' || categoryKey === 'restaurant_cafe') {
    return [
      'Waiter / Steward',
      'Cook / Chef',
      'Helper / Kitchen',
      'Receptionist',
      'Housekeeping',
      'Cashier / Billing',
      'Manager',
      'Delivery Boy',
    ];
  }
  return [
    'Salesman / Counter',
    'Cashier / Billing',
    'Helper / Assistant',
    'Store Manager',
    'Delivery Boy',
    'Accountant',
    'Packing / Stock',
    'Tailor / Master',
    'Receptionist',
    'Security Guard',
  ];
}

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
  { id: 'transport', label: 'Transport / Courier', fullLabel: 'Transport & Courier', defaultPlaceSuffix: 'Logistics', icon: Truck },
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
  transport: Truck,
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

export interface StaffRegistrationProfile {
  name: string;
  phone: string;
  staffAddress: string;
  post: string;
  workplaceName: string;
  workplaceType: string;
  workplaceLocation: string;
  monthlySalary: number;
}

export interface OnboardingGooglePayload {
  user: User;
  category: UserAccountType | 'auto';
  roleSubType: string;
  defaultPlaceSuffix: string;
  businessName: string;
  phone: string;
  joinCode: string;
  businessProfile?: BusinessSetupProfile;
  staffProfile?: StaffRegistrationProfile;
  defaultSalaryRule?: SalaryRule;
  createNewBusiness?: boolean;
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
  onAuthGateResolve?: (
    user: User,
    category: UserAccountType,
    phone: string
  ) => Promise<'registered' | 'new'>;
  onGoogleAuthComplete: (payload: OnboardingGooglePayload) => Promise<void>;
  onOpenPublicTrack?: () => void;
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
    case 'transport':
      return {
        question: 'आपके Transport / Courier का नाम क्या है?',
        placeholder: 'जैसे: Mahadev Transport / FastTrack Courier',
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
  onAuthGateResolve,
  onGoogleAuthComplete,
  onOpenPublicTrack,
}) => {
  const [selectedCategory, setSelectedCategory] =
    useState<UserAccountType | null>(null);
  const [quickLoginFromTypePicker, setQuickLoginFromTypePicker] =
    useState(false);
  const [selectedRole, setSelectedRole] = useState<RoleOption>(
    OWNER_ROLE_OPTIONS[0]
  );

  // Fast Owner / Business Multi-Step Wizard State
  const [ownerStep, setOwnerStep] = useState<OwnerWizardStep>('type');
  const [staffStep, setStaffStep] = useState<StaffWizardStep>('role');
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
  const [shopTradeType, setShopTradeType] = useState<ShopTradeType>('retailer');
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

  // Optional Mobile / Password form + Staff Business-class Multi-Step Profile fields (no Join Code during registration)
  const [showPasswordView, setShowPasswordView] = useState(false);
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [staffCategoryKey, setStaffCategoryKey] = useState('shopkeeper');
  const [staffWorkplaceType, setStaffWorkplaceType] = useState('');
  const [staffCustomTypeInput, setStaffCustomTypeInput] = useState('');
  const [staffPost, setStaffPost] = useState('');
  const [staffCustomPostInput, setStaffCustomPostInput] = useState('');
  const [staffWorkplaceName, setStaffWorkplaceName] = useState('');
  const [staffWorkplaceLocation, setStaffWorkplaceLocation] = useState('');
  const [staffSalary, setStaffSalary] = useState<number>(0);
  const [staffCustomSalaryInput, setStaffCustomSalaryInput] = useState('');
  const [staffNameInput, setStaffNameInput] = useState('');
  const [staffPhoneInput, setStaffPhoneInput] = useState('');
  const [staffAddressInput, setStaffAddressInput] = useState('');

  const [busyAction, setBusyAction] = useState<'google' | 'form' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [selectedSalaryRule, setSelectedSalaryRule] = useState<SalaryRule>(
    DEFAULT_26_SALARY_RULE
  );
  const [salaryRuleModalOpen, setSalaryRuleModalOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedCategory(startAtBusinessType ? 'shopkeeper' : null);
      setQuickLoginFromTypePicker(false);
      setOwnerStep('type');
      setStaffStep('role');
      setPickedCategory(null);
      setSelectedSubType('');
      setCustomSubTypeInput('');
      setBusinessNameInput('');
      setShopTradeType('retailer');
      setCustomStaffInput('');
      setCustomSalaryInput('');
      setStateCode('');
      setStateSearch('');
      setDistrict('');
      setCustomDistrictInput('');
      setCustomBatchInput('');
      setSelectedSalaryRule(DEFAULT_26_SALARY_RULE);
      setSalaryRuleModalOpen(false);
      setStaffCategoryKey('shopkeeper');
      setStaffWorkplaceType('');
      setStaffCustomTypeInput('');
      setStaffPost('');
      setStaffCustomPostInput('');
      setStaffWorkplaceName('');
      setStaffWorkplaceLocation('');
      setStaffSalary(0);
      setStaffCustomSalaryInput('');
      setStaffNameInput(auth.currentUser?.displayName || '');
      setStaffPhoneInput('');
      setStaffAddressInput('');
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
    const isTradeBusiness =
      selectedRole.id === 'shopkeeper' || selectedRole.id === 'company';
    return {
      ...base,
      businessDisplayName: trimmedBizName || undefined,
      businessSubType: selectedSubType || base.businessSubType,
      shopTradeType: isTradeBusiness ? shopTradeType : undefined,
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
    } else {
      setStaffStep('role');
    }
    setQuickLoginFromTypePicker(false);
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
      defaultSalaryRule: selectedSalaryRule,
      businessProfile: profile,
    });
  };

  const handleQuickRegisterLogin = async (
    targetCategory: UserAccountType
  ) => {
    setErrorMsg('');
    setInfoMsg('');
    setBusyAction('google');
    try {
      onBeforeGoogleAuth?.();
      const authUser =
        auth.currentUser ?? (await signInWithPopup(auth, googleProvider)).user;
      if (onAuthGateResolve) {
        const res = await onAuthGateResolve(authUser, targetCategory, '');
        if (res === 'new') {
          setInfoMsg(
            targetCategory === 'shopkeeper'
              ? 'कोई पुराना Business नहीं मिला — अब ऊपर से नया Business चुनें।'
              : 'कोई पुराना Staff Account नहीं मिला — अब ऊपर से अपना Role चुनें।'
          );
        }
      }
    } catch (err) {
      onGoogleAuthCancelled?.();
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setBusyAction(null);
    }
  };

  const buildStaffRegistrationProfile = (): StaffRegistrationProfile => ({
    name: staffNameInput.trim(),
    phone: normalizeMobileNumber(staffPhoneInput) || staffPhoneInput.trim(),
    staffAddress: staffAddressInput.trim(),
    post: staffPost.trim() || selectedRole.fullLabel,
    workplaceName: staffWorkplaceName.trim(),
    workplaceType: staffWorkplaceType.trim(),
    workplaceLocation: staffWorkplaceLocation.trim(),
    monthlySalary: Math.max(0, Math.round(Number(staffSalary) || 0)),
  });

  const handleStaffBack = () => {
    setErrorMsg('');
    setInfoMsg('');
    if (staffStep === 'personal') {
      setStaffStep('salary');
    } else if (staffStep === 'salary') {
      setStaffStep('workplaceInfo');
    } else if (staffStep === 'workplaceInfo') {
      setStaffStep('post');
    } else if (staffStep === 'post') {
      setStaffStep('workplaceType');
    } else if (staffStep === 'workplaceType') {
      setStaffStep('role');
    } else {
      setSelectedCategory(null);
    }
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
      const authUser =
        auth.currentUser ?? (await signInWithPopup(auth, googleProvider)).user;

      const businessProfile =
        targetCategory === 'shopkeeper' ? buildActiveBusinessProfile() : undefined;
      const staffProfile =
        targetCategory === 'staff' ? buildStaffRegistrationProfile() : undefined;
      await onGoogleAuthComplete({
        user: authUser,
        category: targetCategory,
        roleSubType:
          targetCategory === 'auto'
            ? ''
            : targetCategory === 'staff'
              ? selectedRole.fullLabel
              : selectedSubType || selectedRole.fullLabel,
        defaultPlaceSuffix:
          targetCategory === 'auto' ? 'Shop' : selectedRole.defaultPlaceSuffix,
        businessName:
          targetCategory === 'shopkeeper'
            ? businessNameInput.trim()
            : staffWorkplaceName.trim(),
        phone: targetCategory === 'staff' ? staffProfile?.phone || '' : '',
        joinCode: '',
        businessProfile,
        staffProfile,
        defaultSalaryRule:
          targetCategory === 'shopkeeper' ? selectedSalaryRule : undefined,
        createNewBusiness:
          targetCategory === 'shopkeeper' || targetCategory === 'staff',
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
    const effectivePhone = resolved.phone || '';

    const businessProfile =
      !quickLoginFromTypePicker && activeCat === 'shopkeeper'
        ? buildActiveBusinessProfile()
        : undefined;
    setBusyAction('form');
    try {
      onBeforeGoogleAuth?.();
      let authedUser: User;
      if (mode === 'login') {
        const cred = await signInWithEmailAndPassword(
          auth,
          resolved.authEmail,
          password
        );
        authedUser = cred.user;
      } else {
        const trimmedName = fullName.trim();
        if (
          auth.currentUser &&
          auth.currentUser.email?.toLowerCase() === resolved.authEmail
        ) {
          authedUser = auth.currentUser;
        } else {
          const cred = await createUserWithEmailAndPassword(
            auth,
            resolved.authEmail,
            password
          );
          authedUser = cred.user;
          await updateProfile(authedUser, { displayName: trimmedName }).catch(
            () => {}
          );
          if (!resolved.isMobile) {
            void sendEmailVerification(authedUser).catch(() => {});
          }
        }
      }

      // Quick Login from Business Type or Staff Role picker -> ALWAYS open Workspace Switcher list if any account exists
      if (quickLoginFromTypePicker && onAuthGateResolve) {
        const gateRes = await onAuthGateResolve(
          authedUser,
          activeCat,
          effectivePhone
        );
        if (gateRes === 'new') {
          setShowPasswordView(false);
          setQuickLoginFromTypePicker(false);
          if (activeCat === 'shopkeeper') {
            setInfoMsg(
              mode === 'signup'
                ? 'Account बन गया! अब ऊपर से अपना Business type चुनें।'
                : 'कोई पुराना Business नहीं मिला — अब ऊपर से नया Business चुनें।'
            );
          } else {
            setInfoMsg(
              mode === 'signup'
                ? 'Account बन गया! अब ऊपर से अपना Role चुनें।'
                : 'कोई पुराना Staff Account नहीं मिला — अब ऊपर से नया Register करें।'
            );
          }
        }
        return;
      }

      const staffProfile =
        activeCat === 'staff'
          ? {
              ...buildStaffRegistrationProfile(),
              name:
                staffNameInput.trim() ||
                fullName.trim() ||
                authedUser.displayName ||
                '',
              phone:
                normalizeMobileNumber(staffPhoneInput) ||
                effectivePhone ||
                staffPhoneInput.trim(),
            }
          : undefined;

      await onGoogleAuthComplete({
        user: authedUser,
        category: activeCat,
        roleSubType:
          activeCat === 'staff'
            ? selectedRole.fullLabel
            : selectedSubType || selectedRole.fullLabel,
        defaultPlaceSuffix: selectedRole.defaultPlaceSuffix,
        businessName:
          activeCat === 'shopkeeper'
            ? businessNameInput.trim()
            : staffWorkplaceName.trim(),
        phone: staffProfile?.phone || effectivePhone,
        joinCode: '',
        businessProfile:
          activeCat === 'shopkeeper' ? businessProfile : undefined,
        staffProfile,
        defaultSalaryRule:
          activeCat === 'shopkeeper' ? selectedSalaryRule : undefined,
        createNewBusiness:
          activeCat === 'shopkeeper' || activeCat === 'staff',
      });
    } catch (err) {
      onGoogleAuthCancelled?.();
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
                  setQuickLoginFromTypePicker(false);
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
                    ? 'New Register'
                    : mode === 'forgot'
                      ? 'Reset Password'
                      : 'Login'}
                </div>
                <div className="text-[11.5px] font-medium text-slate-600">
                  {isOwner ? 'Owner / Business' : 'Staff / Member'} · Mobile or Email
                </div>
              </div>
            </div>

            {mode !== 'forgot' && (
              <div className="grid grid-cols-2 gap-1 rounded-full border border-white/85 bg-slate-100/80 p-1">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className={`touch-manipulation h-8 rounded-full text-xs font-extrabold transition-all ${
                    mode === 'login'
                      ? isOwner
                        ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-xs'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    setMode('signup');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className={`touch-manipulation h-8 rounded-full text-xs font-extrabold transition-all ${
                    mode === 'signup'
                      ? isOwner
                        ? 'bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-xs'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  New Register
                </button>
              </div>
            )}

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
                  ? 'Login करें'
                  : mode === 'signup'
                    ? 'नया Account बनाएँ'
                    : 'Send Reset Link'}
              </span>
            </button>

            <div className="flex items-center justify-center gap-2 pt-0.5 text-xs text-slate-600">
              {mode === 'login' ? (
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="font-semibold hover:underline"
                >
                  Forgot password?
                </button>
              ) : mode === 'forgot' ? (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="font-semibold text-slate-900 hover:underline"
                >
                  Back to Login
                </button>
              ) : (
                <span className="text-[11px] text-slate-500">
                  पहले से Account है? ऊपर Login tab चुनें
                </span>
              )}
            </div>
          </form>
        </div>
      ) : (
        <div className="flex w-full max-w-[374px] flex-col items-center gap-3">
          {selectedCategory === null ? (
            <>
              {/* STAGE 1: CLEAN 2-PILL ENTRY (Owner / Business & Staff / Member ONLY) */}
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleSelectCategory('shopkeeper')}
                className="touch-manipulation group flex h-[76px] w-full items-center gap-3.5 rounded-full border border-white/85 bg-white/78 px-3 pr-5 text-left text-slate-900 shadow-[0_20px_50px_-14px_rgba(15,23,42,0.3)] backdrop-blur-2xl transition-all hover:bg-white/95 active:scale-[0.97] disabled:opacity-60"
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
                className="touch-manipulation group flex h-[76px] w-full items-center gap-3.5 rounded-full border border-white/85 bg-white/78 px-3 pr-5 text-left text-slate-900 shadow-[0_20px_50px_-14px_rgba(15,23,42,0.3)] backdrop-blur-2xl transition-all hover:bg-white/95 active:scale-[0.97] disabled:opacity-60"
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

              {onOpenPublicTrack && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onOpenPublicTrack}
                  className="touch-manipulation group flex h-[68px] w-full items-center gap-3.5 rounded-full border border-white/85 bg-white/78 px-3 pr-5 text-left text-slate-900 shadow-[0_20px_50px_-14px_rgba(15,23,42,0.3)] backdrop-blur-2xl transition-all hover:bg-white/95 active:scale-[0.97] disabled:opacity-60"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-md shadow-orange-500/30">
                    <Truck className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-[15px] font-extrabold">
                      Track Parcel / Courier (Customer)
                    </div>
                    <div className="text-[11px] text-slate-600">
                      AWB Tracking · Branch Locator · Pickup Request
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-slate-400 transition-transform group-hover:translate-x-0.5" />
                </button>
              )}

              {errorMsg && (
                <p className="rounded-full border border-rose-200 bg-rose-50/95 px-4 py-1.5 text-center text-xs font-semibold text-rose-600 shadow-xs">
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
                        {startAtBusinessType
                          ? 'नया Business जोड़ें — टाइप चुनें'
                          : 'नया Business Register करें — टाइप चुनें'}
                      </div>

                      <div className="flex w-full flex-col items-center gap-2.5 py-0.5">
                        {BUSINESS_CATEGORY_GROUPS.map((group) => (
                          <div
                            key={group.id}
                            className="flex w-full flex-wrap items-center justify-center gap-2"
                          >
                            {group.items.map((item) => {
                              const Icon = CATEGORY_ICON_MAP[item.key] || LayoutGrid;
                              return (
                                <button
                                  key={item.key}
                                  type="button"
                                  onClick={() => handleChooseCategoryOption(item)}
                                  className="touch-manipulation inline-flex h-11 items-center gap-2 rounded-full border border-white/90 bg-white/92 px-4 text-[13.5px] font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl transition-all hover:border-pink-300 hover:bg-white active:scale-[0.95]"
                                >
                                  <Icon className="h-4 w-4 shrink-0 text-slate-700" />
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

                      {/* Returning Owner Login directly below Other -> opens existing Shops/Companies/Properties list */}
                      {!startAtBusinessType && !auth.currentUser && (
                        <div className="mt-1 flex w-full flex-col items-center gap-2">
                          <div className="flex w-full items-center gap-2.5 px-4">
                            <div className="h-px flex-1 bg-slate-900/15" />
                            <span className="text-[11px] font-bold text-slate-700">
                              पहले से Account है?
                            </span>
                            <div className="h-px flex-1 bg-slate-900/15" />
                          </div>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleQuickRegisterLogin('shopkeeper')
                            }
                            className="touch-manipulation flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-white/90 bg-white/92 px-6 text-[13.5px] font-extrabold tracking-wide text-slate-900 shadow-[0_14px_34px_-10px_rgba(15,23,42,0.28)] backdrop-blur-2xl transition-all hover:bg-white active:scale-[0.97] disabled:opacity-60"
                          >
                            <span className="flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full bg-white shadow-2xs ring-1 ring-slate-200/80">
                              {busyAction === 'google' ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-700" />
                              ) : (
                                <GoogleGIcon />
                              )}
                            </span>
                            <span className="font-display">
                              {busyAction === 'google'
                                ? 'Checking account…'
                                : 'Login करें · मेरे Businesses देखें'}
                            </span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setQuickLoginFromTypePicker(true);
                              setMode('login');
                              setShowPasswordView(true);
                              setErrorMsg('');
                              setInfoMsg('');
                            }}
                            className="touch-manipulation rounded-full border border-white/85 bg-white/85 px-4 py-1.5 text-[11.5px] font-bold text-slate-700 shadow-xs backdrop-blur-md transition-colors hover:bg-white disabled:opacity-60"
                          >
                            Mobile Number / Password
                          </button>
                        </div>
                      )}

                      {!startAtBusinessType && auth.currentUser && infoMsg && (
                        <p className="rounded-full border border-emerald-200 bg-emerald-50/95 px-4 py-1.5 text-center text-xs font-semibold text-emerald-700 shadow-xs">
                          {infoMsg}
                        </p>
                      )}

                      {errorMsg && (
                        <p className="rounded-full border border-rose-200 bg-rose-50/95 px-4 py-1.5 text-center text-xs font-semibold text-rose-600 shadow-xs">
                          {errorMsg}
                        </p>
                      )}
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
                          {selectedRole.id === 'shopkeeper' ||
                          selectedRole.id === 'company'
                            ? formatShopBusinessLabel(
                                selectedSubType,
                                shopTradeType,
                                selectedRole.id
                              )
                            : `${selectedRole.label} · ${selectedSubType}`}
                        </span>
                      </div>
                    )}

                    {(selectedRole.id === 'shopkeeper' ||
                      selectedRole.id === 'company') && (
                      <div className="w-full rounded-[24px] border border-white/90 bg-white/88 p-3 shadow-[0_12px_28px_-10px_rgba(15,23,42,0.18)] backdrop-blur-2xl">
                        <div className="mb-2 flex items-center justify-between px-1">
                          <span className="text-[11px] font-extrabold tracking-wide text-slate-700 uppercase">
                            Business / Trade Type
                          </span>
                          <span className="text-[10.5px] font-semibold text-pink-600">
                            {getShopTradeTypeLabel(shopTradeType)}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {SHOP_TRADE_TYPE_OPTIONS.map((opt) => {
                            const active = shopTradeType === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setShopTradeType(opt.id)}
                                className={`touch-manipulation min-h-[38px] rounded-full border px-3 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                                  active
                                    ? 'border-pink-500 bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-sm shadow-pink-500/30'
                                    : 'border-slate-200/90 bg-white/90 text-slate-700 hover:border-pink-200 hover:bg-pink-50/50'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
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

                      {/* Independent Default Salary Rule Picker for Payroll Businesses */}
                      {activeDomain.mode === 'payroll' && (() => {
                        const now = new Date();
                        const curY = now.getFullYear();
                        const curM = now.getMonth();
                        const dim = new Date(curY, curM + 1, 0).getDate();
                        let workingDays = 0;
                        for (let d = 1; d <= dim; d++) {
                          if (new Date(curY, curM, d).getDay() !== 0) workingDays++;
                        }
                        return (
                          <button
                            type="button"
                            onClick={() => setSalaryRuleModalOpen(true)}
                            className="touch-manipulation mt-1.5 flex w-full items-center justify-between gap-2.5 rounded-2xl border border-indigo-200/80 bg-indigo-50/75 px-3 py-2.5 text-left transition-colors hover:bg-indigo-50"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white">
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-[10px] font-bold text-indigo-700">
                                  {activeDomain.placeSingular} Default Salary Rule (सिर्फ इसके लिए)
                                </div>
                                <div className="truncate text-xs font-extrabold text-slate-900">
                                  {formatSalaryRuleLabel(
                                    selectedSalaryRule,
                                    workingDays,
                                    dim
                                  )}
                                </div>
                              </div>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-indigo-700 shadow-2xs">
                              <span>Change</span>
                              <ChevronRight className="h-3.5 w-3.5" />
                            </span>
                          </button>
                        );
                      })()}
                    </div>
                  </div>

                  {errorMsg && (
                    <p className="text-center text-xs font-semibold text-rose-600">
                      {errorMsg}
                    </p>
                  )}

                  {/* Primary Launch CTA: 1-Tap Create & Open when already signed in, else Google Sign-In */}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleGoogleContinue('shopkeeper')}
                    className="touch-manipulation flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-pink-500 via-rose-500 to-fuchsia-600 px-6 text-sm font-extrabold tracking-wide text-white shadow-xl shadow-pink-500/35 transition-transform active:scale-[0.98] disabled:opacity-60"
                  >
                    {busyAction === 'google' ? (
                      <Loader2 className="h-4 w-4 animate-spin text-white" />
                    ) : !auth.currentUser ? (
                      <span className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-white shadow-2xs">
                        <GoogleGIcon />
                      </span>
                    ) : (
                      <Check className="h-4.5 w-4.5 text-white" />
                    )}
                    <span className="font-display truncate">
                      {busyAction === 'google'
                        ? 'Creating Business…'
                        : auth.currentUser
                          ? `Create & Open ${businessNameInput.trim() || activeDomain.brandTitle}`
                          : activeDomain.wizard.launchCta}
                    </span>
                  </button>

                  {/* Secondary Actions only if not yet authenticated */}
                  {!auth.currentUser && (
                    <div className="flex w-full items-center justify-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setQuickLoginFromTypePicker(false);
                          setMode('signup');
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
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              {/* ====================================================== */}
              {/* STAFF / MEMBER BUSINESS-CLASS MULTI-STEP PILL WIZARD   */}
              {/* ====================================================== */}
              <div className="flex w-full items-center gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleStaffBack}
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
                    Owner / Business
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

              {/* Compact 6-Step Emerald Progress Dots (mirrors Owner Business Wizard) */}
              {(() => {
                const staffStepIndex = STAFF_WIZARD_STEPS.indexOf(staffStep);
                return (
                  <div className="flex w-full items-center justify-center gap-1.5 px-2">
                    {STAFF_WIZARD_STEPS.map((stepKey, idx) => (
                      <button
                        key={stepKey}
                        type="button"
                        disabled={idx > staffStepIndex || isBusy}
                        onClick={() => {
                          if (idx < staffStepIndex) setStaffStep(stepKey);
                        }}
                        aria-label={`Staff Step ${idx + 1}`}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === staffStepIndex
                            ? 'w-7 bg-gradient-to-r from-emerald-500 to-teal-500 shadow-sm'
                            : idx < staffStepIndex
                              ? 'w-4 bg-emerald-400/80 hover:bg-emerald-500'
                              : 'w-2.5 bg-white/70'
                        }`}
                      />
                    ))}
                  </div>
                );
              })()}

              {/* STEP 1: STAFF ROLE PICKER + BOTTOM LOGIN */}
              {staffStep === 'role' && (
                <div className="flex w-full flex-col items-center gap-3">
                  <div className="rounded-full border border-white/90 bg-white/90 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                    नया Staff / Member Register करें — Role चुनें
                  </div>

                  {/* Clean Floating Role Pills (NO default pre-highlight) */}
                  <div className="flex w-full flex-wrap items-center justify-center gap-2 py-0.5">
                    {STAFF_ROLE_OPTIONS.map((option) => {
                      const Icon = option.icon;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setSelectedRole(option);
                            setStaffCategoryKey(getDefaultStaffCategoryKey(option.id));
                            setStaffWorkplaceType('');
                            setStaffCustomTypeInput('');
                            setStaffPost('');
                            setStaffCustomPostInput('');
                            setStaffWorkplaceName('');
                            setStaffWorkplaceLocation('');
                            setStaffSalary(0);
                            setStaffCustomSalaryInput('');
                            setErrorMsg('');
                            setInfoMsg('');
                            setStaffStep('workplaceType');
                          }}
                          className="touch-manipulation inline-flex h-11 items-center gap-2 rounded-full border border-white/90 bg-white/92 px-4 text-[13.5px] font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl transition-all hover:border-emerald-300 hover:bg-white active:scale-[0.95] disabled:opacity-60"
                        >
                          <Icon className="h-4 w-4 shrink-0 text-slate-700" />
                          <span>{option.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Returning Staff Login -> ALWAYS opens floating list of ALL Accounts first */}
                  <div className="mt-1 flex w-full flex-col items-center gap-2">
                    <div className="flex w-full items-center gap-2.5 px-4">
                      <div className="h-px flex-1 bg-slate-900/15" />
                      <span className="text-[11px] font-bold text-slate-700">
                        पहले से Account है?
                      </span>
                      <div className="h-px flex-1 bg-slate-900/15" />
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleQuickRegisterLogin('staff')}
                      className="touch-manipulation flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-white/90 bg-white/92 px-6 text-[13.5px] font-extrabold tracking-wide text-slate-900 shadow-[0_14px_34px_-10px_rgba(15,23,42,0.28)] backdrop-blur-2xl transition-all hover:bg-white active:scale-[0.97] disabled:opacity-60"
                    >
                      <span className="flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full bg-white shadow-2xs ring-1 ring-slate-200/80">
                        {busyAction === 'google' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-700" />
                        ) : (
                          <GoogleGIcon />
                        )}
                      </span>
                      <span className="font-display">
                        {busyAction === 'google'
                          ? 'Checking accounts…'
                          : auth.currentUser
                            ? 'मेरे Accounts की List देखें'
                            : 'Login करें · मेरे Accounts देखें'}
                      </span>
                    </button>

                    {!auth.currentUser && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setQuickLoginFromTypePicker(true);
                          setMode('login');
                          setShowPasswordView(true);
                          setErrorMsg('');
                          setInfoMsg('');
                        }}
                        className="touch-manipulation rounded-full border border-white/85 bg-white/85 px-4 py-1.5 text-[11.5px] font-bold text-slate-700 shadow-xs backdrop-blur-md transition-colors hover:bg-white disabled:opacity-60"
                      >
                        Mobile Number / Password
                      </button>
                    )}
                  </div>

                  {infoMsg && (
                    <p className="rounded-full border border-emerald-200 bg-emerald-50/95 px-4 py-1.5 text-center text-xs font-semibold text-emerald-700 shadow-xs">
                      {infoMsg}
                    </p>
                  )}

                  {errorMsg && (
                    <p className="rounded-full border border-rose-200 bg-rose-50/95 px-4 py-1.5 text-center text-xs font-semibold text-rose-600 shadow-xs">
                      {errorMsg}
                    </p>
                  )}
                </div>
              )}

              {/* STEP 2: किस चीज़ की Shop / Office / Company है? (EXACT Business-class Floating Pill Cloud!) */}
              {staffStep === 'workplaceType' && (() => {
                const activeCat =
                  ALL_BUSINESS_CATEGORY_OPTIONS.find(
                    (c) => c.key === staffCategoryKey
                  ) || ALL_BUSINESS_CATEGORY_OPTIONS[0];
                return (
                  <div className="flex w-full flex-col items-center gap-2.5">
                    <div className="rounded-full border border-white/90 bg-white/90 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                      {activeCat.subtypeQuestion}
                    </div>

                    {/* Quick Workplace Category Switcher Pills (Shop · Office · Company · Factory · Hotel · Coaching · Rent) */}
                    <div className="flex w-full flex-wrap items-center justify-center gap-1.5">
                      {ALL_BUSINESS_CATEGORY_OPTIONS.map((cat) => {
                        const isPickedCat = cat.key === activeCat.key;
                        return (
                          <button
                            key={cat.key}
                            type="button"
                            onClick={() => {
                              setStaffCategoryKey(cat.key);
                              setStaffWorkplaceType('');
                            }}
                            className={`touch-manipulation h-8 rounded-full px-3 text-[11.5px] font-bold transition-all active:scale-95 ${
                              isPickedCat
                                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm'
                                : 'border border-white/85 bg-white/82 text-slate-700 backdrop-blur-md hover:bg-white'
                            }`}
                          >
                            {cat.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Floating Sub-type Pill Cloud (Garments, Kirana, Bartan, Medical, CA Office, IT Co., etc.) */}
                    <div className="flex max-h-[260px] w-full flex-wrap items-center justify-center gap-2 overflow-y-auto py-1">
                      {activeCat.subtypes.map((sub) => {
                        const isPicked = staffWorkplaceType === sub.label;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              setStaffWorkplaceType(sub.label);
                              setStaffCustomTypeInput('');
                              setStaffStep('post');
                            }}
                            className={`touch-manipulation inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-[13px] font-bold transition-all active:scale-[0.95] ${
                              isPicked
                                ? 'border-emerald-400 bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-[0_10px_24px_-6px_rgba(16,185,129,0.5)]'
                                : 'border-white/90 bg-white/92 text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl hover:border-emerald-300 hover:bg-white'
                            }`}
                          >
                            <span>{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Custom Workplace Type Pill Input */}
                    <div className="flex h-11 w-full items-center gap-1.5 rounded-full border border-white/90 bg-white/90 p-1 pl-3.5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                      <Sparkles className="h-4 w-4 shrink-0 text-emerald-500" />
                      <input
                        type="text"
                        value={staffCustomTypeInput}
                        onChange={(e) => setStaffCustomTypeInput(e.target.value)}
                        placeholder={activeCat.subtypePlaceholder}
                        className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!staffCustomTypeInput.trim()}
                        onClick={() => {
                          setStaffWorkplaceType(staffCustomTypeInput.trim());
                          setStaffStep('post');
                        }}
                        className="touch-manipulation inline-flex h-9 items-center gap-1 rounded-full bg-slate-900 px-3.5 text-xs font-bold text-white disabled:opacity-35"
                      >
                        <span>Next</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* STEP 3: कौन सी Post / काम है? (Floating Post Pills + Custom Input) */}
              {staffStep === 'post' && (() => {
                const postOptions = getStaffPostOptions(
                  selectedRole.id,
                  staffCategoryKey
                );
                return (
                  <div className="flex w-full flex-col items-center gap-3">
                    <div className="rounded-full border border-white/90 bg-white/90 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                      {selectedRole.id === 'tenant'
                        ? 'आप किस तरह के Tenant हैं?'
                        : selectedRole.id === 'student'
                          ? 'आप किस Batch / Class में हैं?'
                          : 'आपकी कौन सी Post / काम है?'}
                    </div>

                    <div className="flex max-h-[260px] w-full flex-wrap items-center justify-center gap-2 overflow-y-auto py-1">
                      {postOptions.map((postLabel) => {
                        const isPicked = staffPost === postLabel;
                        return (
                          <button
                            key={postLabel}
                            type="button"
                            onClick={() => {
                              setStaffPost(postLabel);
                              setStaffCustomPostInput('');
                              setStaffStep('workplaceInfo');
                            }}
                            className={`touch-manipulation inline-flex h-11 items-center rounded-full border px-4 text-[13px] font-bold transition-all active:scale-[0.95] ${
                              isPicked
                                ? 'border-emerald-400 bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-[0_10px_24px_-6px_rgba(16,185,129,0.5)]'
                                : 'border-white/90 bg-white/92 text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl hover:border-emerald-300 hover:bg-white'
                            }`}
                          >
                            <span>{postLabel}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex h-11 w-full items-center gap-1.5 rounded-full border border-white/90 bg-white/90 p-1 pl-3.5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                      <Sparkles className="h-4 w-4 shrink-0 text-emerald-500" />
                      <input
                        type="text"
                        value={staffCustomPostInput}
                        onChange={(e) => setStaffCustomPostInput(e.target.value)}
                        placeholder="या अपनी Post लिखें (जैसे: Billing, Guard, Tailor)..."
                        className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!staffCustomPostInput.trim()}
                        onClick={() => {
                          setStaffPost(staffCustomPostInput.trim());
                          setStaffStep('workplaceInfo');
                        }}
                        className="touch-manipulation inline-flex h-9 items-center gap-1 rounded-full bg-slate-900 px-3.5 text-xs font-bold text-white disabled:opacity-35"
                      >
                        <span>Next</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* STEP 4: Shop / Office / Company का नाम और Location कहाँ है? */}
              {staffStep === 'workplaceInfo' && (
                <div className="flex w-full flex-col items-center gap-3">
                  <div className="rounded-full border border-white/90 bg-white/90 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                    {selectedRole.id === 'tenant'
                      ? 'Property का नाम और Location कहाँ है?'
                      : selectedRole.id === 'student'
                        ? 'Coaching का नाम और Location कहाँ है?'
                        : 'Shop / Office / Company का नाम व Location'}
                  </div>

                  <div className="w-full space-y-2.5 rounded-[26px] border border-white/85 bg-white/86 p-4 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
                    <div className="space-y-1">
                      <label className="block px-1 text-[11px] font-bold text-slate-700">
                        {selectedRole.id === 'tenant'
                          ? 'Property / Room / Building का नाम'
                          : selectedRole.id === 'student'
                            ? 'Coaching / Tuition का नाम'
                            : 'Shop / Office / Company का नाम'}
                      </label>
                      <input
                        type="text"
                        value={staffWorkplaceName}
                        onChange={(e) => {
                          setStaffWorkplaceName(e.target.value);
                          if (errorMsg) setErrorMsg('');
                        }}
                        placeholder={
                          selectedRole.id === 'tenant'
                            ? 'जैसे: Shanti Niwas Room 2'
                            : selectedRole.id === 'student'
                              ? 'जैसे: Sankalp Coaching'
                              : 'जैसे: Saree Sansar · Shop 2 · Apex Office'
                        }
                        className="h-11 w-full rounded-full border border-white/90 bg-white px-4 text-[13.5px] font-semibold text-slate-900 shadow-2xs placeholder:font-medium placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="flex items-center gap-1 px-1 text-[11px] font-bold text-slate-700">
                        <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                        <span>
                          {selectedRole.id === 'tenant'
                            ? 'Property की Location कहाँ है?'
                            : 'Shop / Company की Location कहाँ है?'}
                        </span>
                      </label>
                      <input
                        type="text"
                        value={staffWorkplaceLocation}
                        onChange={(e) => {
                          setStaffWorkplaceLocation(e.target.value);
                          if (errorMsg) setErrorMsg('');
                        }}
                        placeholder="जैसे: Main Market, Raipur / Sector 18, Noida"
                        className="h-11 w-full rounded-full border border-white/90 bg-white px-4 text-[13.5px] font-semibold text-slate-900 shadow-2xs placeholder:font-medium placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  {errorMsg && (
                    <p className="rounded-full border border-rose-200 bg-rose-50/95 px-4 py-1.5 text-center text-xs font-semibold text-rose-600 shadow-xs">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (!staffWorkplaceName.trim()) {
                        setErrorMsg('Shop / Office / जगह का नाम लिखें।');
                        return;
                      }
                      setErrorMsg('');
                      setStaffStep('salary');
                    }}
                    className="touch-manipulation flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-600 px-6 text-sm font-extrabold text-white shadow-xl shadow-emerald-500/35 transition-transform active:scale-[0.98]"
                  >
                    <span>Next · Salary डालें</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* STEP 5: महीने की Salary कितनी है? (Floating Salary Pills!) */}
              {staffStep === 'salary' && (
                <div className="flex w-full flex-col items-center gap-3">
                  <div className="rounded-full border border-white/90 bg-white/90 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                    {selectedRole.id === 'tenant'
                      ? 'महीने का Rent कितना है?'
                      : selectedRole.id === 'student'
                        ? 'महीने की Fees कितनी है?'
                        : 'आपकी महीने की Salary कितनी है?'}
                  </div>

                  <div className="flex w-full flex-wrap items-center justify-center gap-2 py-0.5">
                    {STAFF_SALARY_PRESETS.map((amt) => {
                      const isPicked = staffSalary === amt;
                      return (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => {
                            setStaffSalary(amt);
                            setStaffCustomSalaryInput('');
                            setStaffStep('personal');
                          }}
                          className={`touch-manipulation inline-flex h-11 items-center gap-1 rounded-full border px-4 text-[13.5px] font-extrabold transition-all active:scale-[0.95] ${
                            isPicked
                              ? 'border-emerald-400 bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-[0_10px_24px_-6px_rgba(16,185,129,0.5)]'
                              : 'border-white/90 bg-white/92 text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl hover:border-emerald-300 hover:bg-white'
                          }`}
                        >
                          <span>₹{amt.toLocaleString('en-IN')}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex h-11 w-full items-center gap-1.5 rounded-full border border-white/90 bg-white/90 p-1 pl-3.5 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                    <IndianRupee className="h-4 w-4 shrink-0 text-emerald-600" />
                    <input
                      type="number"
                      inputMode="numeric"
                      value={staffCustomSalaryInput}
                      onChange={(e) => setStaffCustomSalaryInput(e.target.value)}
                      placeholder="या अपनी Salary लिखें (जैसे: 13500)..."
                      className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-slate-900 placeholder:text-slate-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!staffCustomSalaryInput.trim() || Number(staffCustomSalaryInput) <= 0}
                      onClick={() => {
                        setStaffSalary(Math.max(0, Math.round(Number(staffCustomSalaryInput) || 0)));
                        setStaffStep('personal');
                      }}
                      className="touch-manipulation inline-flex h-9 items-center gap-1 rounded-full bg-slate-900 px-3.5 text-xs font-bold text-white disabled:opacity-35"
                    >
                      <span>Next</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setStaffStep('personal')}
                    className="touch-manipulation rounded-full border border-white/85 bg-white/85 px-4 py-1.5 text-[11.5px] font-bold text-slate-600 shadow-xs backdrop-blur-md transition-colors hover:bg-white"
                  >
                    बाद में डालें (Skip)
                  </button>
                </div>
              )}

              {/* STEP 6: STAFF NAME, MOBILE NUMBER, ADDRESS / LOCATION + REGISTER */}
              {staffStep === 'personal' && (
                <div className="flex w-full flex-col items-center gap-3">
                  <div className="rounded-full border border-white/90 bg-white/90 px-4 py-1.5 text-center text-xs font-bold text-slate-800 shadow-[0_8px_20px_-6px_rgba(15,23,42,0.18)] backdrop-blur-xl">
                    आपकी Profile Details · Register करें
                  </div>

                  <div className="w-full space-y-2.5 rounded-[26px] border border-white/85 bg-white/86 p-4 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
                    {/* Compact Summary Pill of Selected Shop / Post / Salary */}
                    <div className="rounded-2xl bg-emerald-50/90 px-3 py-2 text-[11px] text-emerald-950">
                      <div className="flex items-center justify-between gap-2 font-extrabold">
                        <span className="truncate">
                          {staffWorkplaceName.trim() || `My ${selectedRole.label}`}
                        </span>
                        {staffSalary > 0 && (
                          <span className="shrink-0 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                            ₹{staffSalary.toLocaleString('en-IN')}/mo
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-[10.5px] font-semibold text-emerald-800">
                        {[
                          staffPost || selectedRole.label,
                          staffWorkplaceType,
                          staffWorkplaceLocation,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block px-1 text-[11px] font-bold text-slate-700">
                        आपका नाम (Staff Name)
                      </label>
                      <input
                        type="text"
                        value={staffNameInput}
                        onChange={(e) => {
                          setStaffNameInput(e.target.value);
                          if (errorMsg) setErrorMsg('');
                        }}
                        placeholder="जैसे: Rahul Verma"
                        className="h-11 w-full rounded-full border border-white/90 bg-white px-4 text-[13.5px] font-semibold text-slate-900 shadow-2xs placeholder:font-medium placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block px-1 text-[11px] font-bold text-slate-700">
                        आपका Mobile Number
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={staffPhoneInput}
                        onChange={(e) => {
                          setStaffPhoneInput(
                            e.target.value.replace(/\D/g, '').slice(0, 10)
                          );
                          if (errorMsg) setErrorMsg('');
                        }}
                        placeholder="10-Digit Mobile Number"
                        className="h-11 w-full rounded-full border border-white/90 bg-white px-4 text-[13.5px] font-semibold text-slate-900 shadow-2xs placeholder:font-medium placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block px-1 text-[11px] font-bold text-slate-700">
                        आपका पता / Location (Staff Address)
                      </label>
                      <input
                        type="text"
                        value={staffAddressInput}
                        onChange={(e) => {
                          setStaffAddressInput(e.target.value);
                          if (errorMsg) setErrorMsg('');
                        }}
                        placeholder="जैसे: Shastri Nagar, Raipur"
                        className="h-11 w-full rounded-full border border-white/90 bg-white px-4 text-[13.5px] font-semibold text-slate-900 shadow-2xs placeholder:font-medium placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <p className="px-1 text-[10.5px] leading-snug text-slate-500">
                      ये सभी details आपकी Profile पर जुड़ जाएँगी और Private रहेंगी। अंदर Code डालने पर Shop के साथ Sync हो जाएगा।
                    </p>
                  </div>

                  {errorMsg && (
                    <p className="rounded-full border border-rose-200 bg-rose-50/95 px-4 py-1.5 text-center text-xs font-semibold text-rose-600 shadow-xs">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleGoogleContinue('staff')}
                    className="touch-manipulation flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-600 px-6 text-sm font-extrabold tracking-wide text-white shadow-xl shadow-emerald-500/35 transition-transform active:scale-[0.98] disabled:opacity-60"
                  >
                    {busyAction === 'google' ? (
                      <Loader2 className="h-4 w-4 animate-spin text-white" />
                    ) : !auth.currentUser ? (
                      <span className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-white shadow-2xs">
                        <GoogleGIcon />
                      </span>
                    ) : (
                      <Check className="h-4.5 w-4.5 text-white" />
                    )}
                    <span className="font-display truncate">
                      {busyAction === 'google'
                        ? 'Registering…'
                        : auth.currentUser
                          ? `नया Account Register करें`
                          : `Google से Register करें`}
                    </span>
                  </button>

                  {!auth.currentUser && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        if (staffNameInput.trim() && !fullName.trim()) {
                          setFullName(staffNameInput.trim());
                        }
                        if (staffPhoneInput.trim() && !identifier.trim()) {
                          setIdentifier(staffPhoneInput.trim());
                        }
                        setQuickLoginFromTypePicker(false);
                        setMode('signup');
                        setShowPasswordView(true);
                        setErrorMsg('');
                        setInfoMsg('');
                      }}
                      className="touch-manipulation rounded-full border border-white/85 bg-white/85 px-4 py-1.5 text-[11.5px] font-bold text-slate-700 shadow-xs backdrop-blur-md transition-colors hover:bg-white disabled:opacity-60"
                    >
                      Mobile Number / Password से Register करें
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {salaryRuleModalOpen && (() => {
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
            open={salaryRuleModalOpen}
            shopName={
              businessNameInput.trim() ||
              selectedSubType ||
              selectedRole.label
            }
            year={curY}
            monthIndex={curM}
            daysInMonth={dim}
            totalWorkingDays={workingDays}
            sampleSalary={maxStaffSalary > 0 ? maxStaffSalary : 10000}
            activeRule={selectedSalaryRule}
            confirmLabel={`Set Default Rule for This ${activeDomain.placeSingular}`}
            onClose={() => setSalaryRuleModalOpen(false)}
            onApplyRule={(nextRule) => {
              setSelectedSalaryRule(nextRule);
              setSalaryRuleModalOpen(false);
            }}
            onToast={(msg) => setErrorMsg(msg)}
          />
        );
      })()}
    </div>
  );
};
