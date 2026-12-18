import { BusinessSetupProfile, UserAccountType } from '../types';

export type WorkspaceMode = 'payroll' | 'coaching' | 'landlord';

export interface DomainRangeOption {
  id: string;
  label: string;
  sub: string;
  value: number;
}

export interface BusinessDomainTheme {
  accentText: string;
  accentBg: string;
  accentBgHover: string;
  accentSoftBg: string;
  accentSoftBorder: string;
  accentSoftText: string;
  heroGradient: string;
  heroShadow: string;
  iconBg: string;
  headerBorder: string;
}

export interface BusinessDomainConfig {
  id: string;
  mode: WorkspaceMode;
  brandTitle: string;
  businessLabel: string;
  placeSingular: string;
  placePlural: string;
  entitySingular: string;
  entityPlural: string;
  entityHindi: string;
  allEntitiesLabel: string;
  addEntityLabel: string;
  ownerLabel: string;
  // Navigation Tabs (4 bottom tabs)
  tabs: {
    duty: string;
    salary: string;
    ledger: string;
    profile: string;
  };
  // Dashboard & Ledger Copy
  copy: {
    todayHeading: string;
    calendarTitle: string;
    financeTitle: string;
    financeSub: string;
    netLabel: string;
    baseAmountLabel: string;
    baseAmountPlaceholder: string;
    baseAmountNotSet: string;
    earnedLabel: string;
    chargeOrAdvanceLabel: string;
    paidOrCollectedLabel: string;
    breakdownTitle: string;
    receiptLabel: string;
    ledgerTitle: string;
    addChargeBtn: string;
    addPaymentBtn: string;
    chargeEntryLabel: string;
    paymentEntryLabel: string;
    chargeFormTitle: string;
    paymentFormTitle: string;
    chargeNotePlaceholder: string;
    paymentNotePlaceholder: string;
    filterChargeLabel: string;
    filterPaymentLabel: string;
    cloudHubTitle: string;
    cloudHubSub: string;
    manageTeamTitle: string;
    manageTeamSub: string;
    addMemberNameLabel: string;
    addMemberNamePlaceholder: string;
    addMemberPhoneLabel: string;
    addMemberHint: string;
    workplaceNamePlaceholder: string;
  };
  // Wizard questions tailored to this business type
  wizard: {
    countStepTitle: string;
    countQuestion: string;
    countPlaceholder: string;
    countUnit: string;
    countOptions: DomainRangeOption[];
    amountStepTitle: string;
    amountQuestion: string;
    amountPlaceholder: string;
    amountPrefix: string;
    amountOptions: DomainRangeOption[];
    locationHint: string;
    systemTitle: string;
    systemHighlight: string;
    launchCta: string;
    openPageCta: string;
  };
  // Distinct Visual Theme
  theme: BusinessDomainTheme;
}

const THEMES: Record<string, BusinessDomainTheme> = {
  indigo: {
    accentText: 'text-indigo-600 dark:text-indigo-400',
    accentBg: 'bg-indigo-600 text-white',
    accentBgHover: 'hover:bg-indigo-700',
    accentSoftBg: 'bg-indigo-50 dark:bg-indigo-950/60',
    accentSoftBorder: 'border-indigo-200 dark:border-indigo-800',
    accentSoftText: 'text-indigo-700 dark:text-indigo-300',
    heroGradient: 'from-indigo-600 via-blue-600 to-indigo-700',
    heroShadow: 'shadow-indigo-500/25',
    iconBg: 'bg-indigo-600 text-white',
    headerBorder: 'border-slate-200/90 dark:border-slate-800',
  },
  landlord: {
    accentText: 'text-amber-700 dark:text-amber-400',
    accentBg: 'bg-amber-600 text-white',
    accentBgHover: 'hover:bg-amber-700',
    accentSoftBg: 'bg-amber-50 dark:bg-amber-950/50',
    accentSoftBorder: 'border-amber-200 dark:border-amber-800',
    accentSoftText: 'text-amber-800 dark:text-amber-300',
    heroGradient: 'from-amber-600 via-orange-600 to-amber-700',
    heroShadow: 'shadow-amber-500/25',
    iconBg: 'bg-amber-600 text-white',
    headerBorder: 'border-amber-200/70 dark:border-amber-900/50',
  },
  coaching: {
    accentText: 'text-violet-600 dark:text-violet-400',
    accentBg: 'bg-violet-600 text-white',
    accentBgHover: 'hover:bg-violet-700',
    accentSoftBg: 'bg-violet-50 dark:bg-violet-950/55',
    accentSoftBorder: 'border-violet-200 dark:border-violet-800',
    accentSoftText: 'text-violet-700 dark:text-violet-300',
    heroGradient: 'from-violet-600 via-purple-600 to-indigo-600',
    heroShadow: 'shadow-violet-500/25',
    iconBg: 'bg-violet-600 text-white',
    headerBorder: 'border-violet-200/70 dark:border-violet-900/50',
  },
  company: {
    accentText: 'text-blue-600 dark:text-blue-400',
    accentBg: 'bg-blue-600 text-white',
    accentBgHover: 'hover:bg-blue-700',
    accentSoftBg: 'bg-blue-50 dark:bg-blue-950/55',
    accentSoftBorder: 'border-blue-200 dark:border-blue-800',
    accentSoftText: 'text-blue-700 dark:text-blue-300',
    heroGradient: 'from-slate-800 via-blue-900 to-slate-900',
    heroShadow: 'shadow-blue-500/20',
    iconBg: 'bg-blue-600 text-white',
    headerBorder: 'border-blue-200/70 dark:border-blue-900/50',
  },
  contractor: {
    accentText: 'text-orange-600 dark:text-orange-400',
    accentBg: 'bg-orange-600 text-white',
    accentBgHover: 'hover:bg-orange-700',
    accentSoftBg: 'bg-orange-50 dark:bg-orange-950/50',
    accentSoftBorder: 'border-orange-200 dark:border-orange-800',
    accentSoftText: 'text-orange-800 dark:text-orange-300',
    heroGradient: 'from-orange-600 via-amber-600 to-orange-700',
    heroShadow: 'shadow-orange-500/25',
    iconBg: 'bg-orange-600 text-white',
    headerBorder: 'border-orange-200/70 dark:border-orange-900/50',
  },
  factory: {
    accentText: 'text-teal-700 dark:text-teal-400',
    accentBg: 'bg-teal-600 text-white',
    accentBgHover: 'hover:bg-teal-700',
    accentSoftBg: 'bg-teal-50 dark:bg-teal-950/55',
    accentSoftBorder: 'border-teal-200 dark:border-teal-800',
    accentSoftText: 'text-teal-800 dark:text-teal-300',
    heroGradient: 'from-teal-700 via-cyan-700 to-teal-800',
    heroShadow: 'shadow-teal-500/25',
    iconBg: 'bg-teal-600 text-white',
    headerBorder: 'border-teal-200/70 dark:border-teal-900/50',
  },
  service: {
    accentText: 'text-rose-600 dark:text-rose-400',
    accentBg: 'bg-rose-600 text-white',
    accentBgHover: 'hover:bg-rose-700',
    accentSoftBg: 'bg-rose-50 dark:bg-rose-950/50',
    accentSoftBorder: 'border-rose-200 dark:border-rose-800',
    accentSoftText: 'text-rose-700 dark:text-rose-300',
    heroGradient: 'from-rose-600 via-pink-600 to-rose-700',
    heroShadow: 'shadow-rose-500/25',
    iconBg: 'bg-rose-600 text-white',
    headerBorder: 'border-rose-200/70 dark:border-rose-900/50',
  },
  transport: {
    accentText: 'text-sky-600 dark:text-sky-400',
    accentBg: 'bg-sky-600 text-white',
    accentBgHover: 'hover:bg-sky-700',
    accentSoftBg: 'bg-sky-50 dark:bg-sky-950/55',
    accentSoftBorder: 'border-sky-200 dark:border-sky-800',
    accentSoftText: 'text-sky-800 dark:text-sky-300',
    heroGradient: 'from-sky-600 via-cyan-600 to-blue-700',
    heroShadow: 'shadow-sky-500/25',
    iconBg: 'bg-sky-600 text-white',
    headerBorder: 'border-sky-200/70 dark:border-sky-900/50',
  },
};

const PAYROLL_STAFF_OPTIONS: DomainRangeOption[] = [
  { id: '1_9', label: '1 – 9 Staff', sub: 'Small team · Simple Payroll', value: 9 },
  { id: '10_19', label: '10 – 19 Staff', sub: 'ESIC check applies', value: 15 },
  { id: '20_49', label: '20 – 49 Staff', sub: 'EPF (PF) + ESIC check', value: 30 },
  { id: '50_plus', label: '50+ Staff', sub: 'Full statutory compliance', value: 60 },
];

const PAYROLL_SALARY_OPTIONS: DomainRangeOption[] = [
  { id: 'up_to_10k', label: 'Up to ₹10,000', sub: 'Basic monthly pay', value: 10000 },
  { id: '10k_15k', label: '₹10k – ₹15k', sub: 'Standard staff range', value: 15000 },
  { id: '15k_21k', label: '₹15k – ₹21k', sub: 'Within ESIC ₹21k limit', value: 20000 },
  { id: '21k_25k', label: '₹21k – ₹25k', sub: 'Above ESIC limit', value: 25000 },
  { id: '25k_100k', label: '₹25k – ₹1 Lakh', sub: 'Manager / Senior staff', value: 50000 },
  { id: 'above_106k', label: 'Above ₹1.06L', sub: 'Income Tax TDS applies', value: 120000 },
];

const LANDLORD_UNIT_OPTIONS: DomainRangeOption[] = [
  { id: '1_9', label: '1 – 5 Rooms', sub: 'House / Few shops', value: 5 },
  { id: '10_19', label: '6 – 15 Rooms', sub: 'Building / PG / Market', value: 12 },
  { id: '20_49', label: '16 – 30 Units', sub: 'Hostel / Apartments', value: 25 },
  { id: '50_plus', label: '30+ Units', sub: 'Large complex / PG', value: 40 },
];

const LANDLORD_RENT_OPTIONS: DomainRangeOption[] = [
  { id: 'up_to_10k', label: 'Up to ₹5,000', sub: 'PG / Single room rent', value: 5000 },
  { id: '10k_15k', label: '₹5k – ₹10k', sub: '1BHK / Small shop', value: 8500 },
  { id: '15k_21k', label: '₹10k – ₹20k', sub: '2BHK / Market shop', value: 15000 },
  { id: '21k_25k', label: '₹20k – ₹35k', sub: 'Flat / Commercial unit', value: 25000 },
  { id: '25k_100k', label: '₹35k – ₹50k', sub: 'Showroom / Office floor', value: 45000 },
  { id: 'above_106k', label: 'Above ₹50,000', sub: 'High rent (TDS 194-IB)', value: 65000 },
];

const COACHING_STUDENT_OPTIONS: DomainRangeOption[] = [
  { id: '1_9', label: '1 – 20 Students', sub: 'Home tuition / Small batch', value: 18 },
  { id: '10_19', label: '21 – 50 Students', sub: 'Coaching center', value: 40 },
  { id: '20_49', label: '51 – 150 Students', sub: 'Multi-batch institute', value: 100 },
  { id: '50_plus', label: '150+ Students', sub: 'Large academy / school', value: 200 },
];

const COACHING_FEE_OPTIONS: DomainRangeOption[] = [
  { id: 'up_to_10k', label: 'Up to ₹1,000', sub: 'School tuition / batch', value: 800 },
  { id: '10k_15k', label: '₹1,000 – ₹2,500', sub: 'Board / Foundation', value: 2000 },
  { id: '15k_21k', label: '₹2,500 – ₹5,000', sub: 'Competitive / Computer', value: 4000 },
  { id: '21k_25k', label: '₹5,000 – ₹10,000', sub: 'JEE / NEET / Pro course', value: 8000 },
  { id: '25k_100k', label: '₹10k – ₹25k', sub: 'Premium / Hostel batch', value: 15000 },
  { id: 'above_106k', label: 'Above ₹25,000', sub: 'Annual / Full package', value: 30000 },
];

export const BUSINESS_DOMAINS: Record<string, BusinessDomainConfig> = {
  shopkeeper: {
    id: 'shopkeeper',
    mode: 'payroll',
    brandTitle: 'Shop Hazri',
    businessLabel: 'Shopkeeper',
    placeSingular: 'Shop',
    placePlural: 'Shops',
    entitySingular: 'Staff',
    entityPlural: 'Staff',
    entityHindi: 'स्टाफ',
    allEntitiesLabel: 'All Staff',
    addEntityLabel: 'Add Staff',
    ownerLabel: 'Owner',
    tabs: {
      duty: 'Attendance',
      salary: 'Salary',
      ledger: 'Transactions',
      profile: 'Profile',
    },
    copy: {
      todayHeading: "Today's Staff Attendance",
      calendarTitle: 'All Staff Calendar',
      financeTitle: 'Shop Payroll',
      financeSub: 'combined monthly salary',
      netLabel: 'Total Net Payable',
      baseAmountLabel: 'Monthly Salary',
      baseAmountPlaceholder: 'e.g. 15000',
      baseAmountNotSet: 'Salary not set',
      earnedLabel: 'Earned',
      chargeOrAdvanceLabel: 'Advance',
      paidOrCollectedLabel: 'Paid',
      breakdownTitle: 'Staff-Wise Salary',
      receiptLabel: 'Salary Slip',
      ledgerTitle: 'All Staff Transactions',
      addChargeBtn: 'Give Advance',
      addPaymentBtn: 'Pay Salary',
      chargeEntryLabel: 'Advance',
      paymentEntryLabel: 'Salary Paid',
      chargeFormTitle: 'Record Staff Advance',
      paymentFormTitle: 'Record Salary Payment',
      chargeNotePlaceholder: 'Reason / Note (optional)',
      paymentNotePlaceholder: 'Cash / UPI / Note (optional)',
      filterChargeLabel: 'Advance',
      filterPaymentLabel: 'Paid',
      cloudHubTitle: 'Shop Cloud Hub',
      cloudHubSub: 'Cloud backup, Shop Code & mismatch protection',
      manageTeamTitle: 'Manage Staff & Shops',
      manageTeamSub: 'View all staff, switch branch or add new staff',
      addMemberNameLabel: 'Staff Name',
      addMemberNamePlaceholder: 'e.g. Mohan Yadav',
      addMemberPhoneLabel: 'Staff Mobile Number (10 digits)',
      addMemberHint: 'Staff can view their synced attendance & salary as soon as they sign in.',
      workplaceNamePlaceholder: 'e.g. Sharma Garments — Main Shop',
    },
    wizard: {
      countStepTitle: 'Max Staff',
      countQuestion: 'आपके यहां लगभग कितने Staff काम करते हैं?',
      countPlaceholder: 'Exact staff count (e.g. 10)',
      countUnit: 'Staff',
      countOptions: PAYROLL_STAFF_OPTIONS,
      amountStepTitle: 'Max Salary',
      amountQuestion: 'किसी Staff की Maximum Monthly Salary कितनी है?',
      amountPlaceholder: 'Exact max salary (e.g. 20000)',
      amountPrefix: 'Max',
      amountOptions: PAYROLL_SALARY_OPTIONS,
      locationHint: 'State चुनते ही सही Tax नियम अपने-आप सेट हो जाएंगे',
      systemTitle: 'Shop Staff & Salary System',
      systemHighlight: 'Daily Attendance · Advance Khata · Salary Slip',
      launchCta: 'Register / Login · Start Shop',
      openPageCta: 'Open Shop Page',
    },
    theme: THEMES.indigo,
  },

  landlord: {
    id: 'landlord',
    mode: 'landlord',
    brandTitle: 'RentBook',
    businessLabel: 'Landlord / Property',
    placeSingular: 'Property',
    placePlural: 'Properties',
    entitySingular: 'Tenant',
    entityPlural: 'Tenants',
    entityHindi: 'किरायेदार',
    allEntitiesLabel: 'All Tenants',
    addEntityLabel: 'Add Tenant',
    ownerLabel: 'Landlord',
    tabs: {
      duty: 'Tenants',
      salary: 'Rent',
      ledger: 'Ledger',
      profile: 'Profile',
    },
    copy: {
      todayHeading: 'Monthly Rent & Tenants',
      calendarTitle: 'Rent Collection Calendar',
      financeTitle: 'Property Rent Summary',
      financeSub: 'total monthly rent overview',
      netLabel: 'Total Rent Pending (बकाया)',
      baseAmountLabel: 'Monthly Rent',
      baseAmountPlaceholder: 'e.g. 8000',
      baseAmountNotSet: 'Rent not set',
      earnedLabel: 'Monthly Rent',
      chargeOrAdvanceLabel: 'Bijli / Bills',
      paidOrCollectedLabel: 'Collected',
      breakdownTitle: 'Tenant-Wise Rent Status',
      receiptLabel: 'Rent Receipt',
      ledgerTitle: 'Rent & Bill Transactions',
      addChargeBtn: 'Add Bill / Charge',
      addPaymentBtn: 'Collect Rent',
      chargeEntryLabel: 'Electricity / Extra Bill',
      paymentEntryLabel: 'Rent Received',
      chargeFormTitle: 'Add Electricity / Maintenance Bill',
      paymentFormTitle: 'Record Rent Received',
      chargeNotePlaceholder: 'e.g. Electricity 45 units, Water bill',
      paymentNotePlaceholder: 'Cash / UPI / Rent for month',
      filterChargeLabel: 'Bills',
      filterPaymentLabel: 'Received',
      cloudHubTitle: 'Property Cloud Hub',
      cloudHubSub: 'Property Code, Tenant sync & Rent backup',
      manageTeamTitle: 'Manage Tenants & Properties',
      manageTeamSub: 'View all rooms/tenants, switch property or add tenant',
      addMemberNameLabel: 'Tenant Name / Room No.',
      addMemberNamePlaceholder: 'e.g. Room 102 — Rahul Verma',
      addMemberPhoneLabel: 'Tenant Mobile Number (10 digits)',
      addMemberHint: 'Tenant can view their synced rent history & receipts as soon as they sign in.',
      workplaceNamePlaceholder: 'e.g. Shanti Niwas — Floor 2',
    },
    wizard: {
      countStepTitle: 'Rooms / Tenants',
      countQuestion: 'आपकी Property में कितने Rooms / किरायेदार हैं?',
      countPlaceholder: 'Exact rooms / tenants (e.g. 8)',
      countUnit: 'Units',
      countOptions: LANDLORD_UNIT_OPTIONS,
      amountStepTitle: 'Monthly Rent',
      amountQuestion: 'एक Room / Shop का लगभग कितना किराया है?',
      amountPlaceholder: 'Exact monthly rent (e.g. 8000)',
      amountPrefix: 'Rent',
      amountOptions: LANDLORD_RENT_OPTIONS,
      locationHint: 'State और City चुनें — Rent Receipt व नियम ऑटो सेट होंगे',
      systemTitle: 'Landlord & Rent Management',
      systemHighlight: 'Tenant List · Monthly Rent Due · Bijli Bill · Rent Receipt',
      launchCta: 'Register / Login · Start RentBook',
      openPageCta: 'Open Property Page',
    },
    theme: THEMES.landlord,
  },

  coaching: {
    id: 'coaching',
    mode: 'coaching',
    brandTitle: 'Coaching',
    businessLabel: 'Coaching / Institute',
    placeSingular: 'Institute',
    placePlural: 'Institutes',
    entitySingular: 'Student',
    entityPlural: 'Students',
    entityHindi: 'छात्र',
    allEntitiesLabel: 'All Students',
    addEntityLabel: 'Add Student',
    ownerLabel: 'Director',
    tabs: {
      duty: 'Students',
      salary: 'Fees',
      ledger: 'Ledger',
      profile: 'Profile',
    },
    copy: {
      todayHeading: "Today's Class Attendance",
      calendarTitle: 'Class Attendance Calendar',
      financeTitle: 'Monthly Fee Collection',
      financeSub: 'students fee overview',
      netLabel: 'Total Fee Pending (बकाया फीस)',
      baseAmountLabel: 'Monthly Fee',
      baseAmountPlaceholder: 'e.g. 1500',
      baseAmountNotSet: 'Fee not set',
      earnedLabel: 'Monthly Fees',
      chargeOrAdvanceLabel: 'Books / Exam',
      paidOrCollectedLabel: 'Collected',
      breakdownTitle: 'Student-Wise Fees',
      receiptLabel: 'Fee Receipt',
      ledgerTitle: 'Fee & Charge Transactions',
      addChargeBtn: 'Add Book / Exam Fee',
      addPaymentBtn: 'Collect Fee',
      chargeEntryLabel: 'Books / Exam Charge',
      paymentEntryLabel: 'Fee Received',
      chargeFormTitle: 'Add Books / Test / Exam Fee',
      paymentFormTitle: 'Record Student Fee Payment',
      chargeNotePlaceholder: 'e.g. Notes, Test Series, Admission fee',
      paymentNotePlaceholder: 'Cash / UPI / Monthly fee',
      filterChargeLabel: 'Extra Fee',
      filterPaymentLabel: 'Received',
      cloudHubTitle: 'Institute Cloud Hub',
      cloudHubSub: 'Institute Code, Student/Parent sync & backup',
      manageTeamTitle: 'Manage Students & Batches',
      manageTeamSub: 'View all students, switch batch or enroll student',
      addMemberNameLabel: 'Student Name / Batch',
      addMemberNamePlaceholder: 'e.g. Aman Kumar (Class 12)',
      addMemberPhoneLabel: 'Student / Parent Mobile (10 digits)',
      addMemberHint: 'Student or Parent can track class attendance & fee receipts after sign-in.',
      workplaceNamePlaceholder: 'e.g. Apex Coaching — Morning Batch',
    },
    wizard: {
      countStepTitle: 'Total Students',
      countQuestion: 'आपके Coaching / Batch में लगभग कितने Students हैं?',
      countPlaceholder: 'Exact student count (e.g. 45)',
      countUnit: 'Students',
      countOptions: COACHING_STUDENT_OPTIONS,
      amountStepTitle: 'Monthly Fee',
      amountQuestion: 'एक Student की Monthly Fee लगभग कितनी है?',
      amountPlaceholder: 'Exact monthly fee (e.g. 1500)',
      amountPrefix: 'Fee',
      amountOptions: COACHING_FEE_OPTIONS,
      locationHint: 'State और District चुनें — Student Attendance व Fee System बनेगा',
      systemTitle: 'Coaching Student & Fee System',
      systemHighlight: 'Class Roll-Call · Monthly Fee Due · Fee Receipt',
      launchCta: 'Register / Login · Start Coaching',
      openPageCta: 'Open Coaching Page',
    },
    theme: THEMES.coaching,
  },

  company: {
    id: 'company',
    mode: 'payroll',
    brandTitle: 'HR Payroll',
    businessLabel: 'Company / Office',
    placeSingular: 'Office',
    placePlural: 'Offices',
    entitySingular: 'Employee',
    entityPlural: 'Employees',
    entityHindi: 'कर्मचारी',
    allEntitiesLabel: 'All Employees',
    addEntityLabel: 'Add Employee',
    ownerLabel: 'Admin',
    tabs: {
      duty: 'Attendance',
      salary: 'Payroll',
      ledger: 'Ledger',
      profile: 'Profile',
    },
    copy: {
      todayHeading: "Today's Employee Attendance",
      calendarTitle: 'Employee Attendance Calendar',
      financeTitle: 'Company Payroll',
      financeSub: 'combined monthly payroll',
      netLabel: 'Total Net Payable',
      baseAmountLabel: 'Monthly CTC / Salary',
      baseAmountPlaceholder: 'e.g. 30000',
      baseAmountNotSet: 'Salary not set',
      earnedLabel: 'Earned',
      chargeOrAdvanceLabel: 'Advance',
      paidOrCollectedLabel: 'Paid',
      breakdownTitle: 'Employee-Wise Payroll',
      receiptLabel: 'Payslip',
      ledgerTitle: 'Employee Payroll Ledger',
      addChargeBtn: 'Give Advance',
      addPaymentBtn: 'Pay Salary',
      chargeEntryLabel: 'Advance',
      paymentEntryLabel: 'Salary Paid',
      chargeFormTitle: 'Record Employee Advance',
      paymentFormTitle: 'Record Salary Payout',
      chargeNotePlaceholder: 'Reason / Note (optional)',
      paymentNotePlaceholder: 'Bank Transfer / UPI / NEFT',
      filterChargeLabel: 'Advance',
      filterPaymentLabel: 'Paid',
      cloudHubTitle: 'Office Cloud Hub',
      cloudHubSub: 'Office Code, Employee sync & statutory backup',
      manageTeamTitle: 'Manage Employees & Offices',
      manageTeamSub: 'View all employees, switch branch or add employee',
      addMemberNameLabel: 'Employee Name',
      addMemberNamePlaceholder: 'e.g. Priya Sharma',
      addMemberPhoneLabel: 'Employee Mobile Number (10 digits)',
      addMemberHint: 'Employee can view synced attendance & payslips once signed in.',
      workplaceNamePlaceholder: 'e.g. Nova Tech Solutions — HQ',
    },
    wizard: {
      countStepTitle: 'Team Size',
      countQuestion: 'आपकी Company में लगभग कितने Employees हैं?',
      countPlaceholder: 'Exact employees (e.g. 25)',
      countUnit: 'Employees',
      countOptions: PAYROLL_STAFF_OPTIONS.map((o) => ({
        ...o,
        label: o.label.replace('Staff', 'Employees'),
      })),
      amountStepTitle: 'Max Salary',
      amountQuestion: 'किसी Employee की Maximum Monthly Salary कितनी है?',
      amountPlaceholder: 'Exact max salary (e.g. 45000)',
      amountPrefix: 'Max',
      amountOptions: PAYROLL_SALARY_OPTIONS,
      locationHint: 'State चुनते ही EPF, ESIC, State PT और TDS ऑटो-सेट होंगे',
      systemTitle: 'Company HR & Compliance Payroll',
      systemHighlight: 'Employee Attendance · Auto PF/ESIC/PT · Monthly Payslip',
      launchCta: 'Register / Login · Launch HR',
      openPageCta: 'Open Company Page',
    },
    theme: THEMES.company,
  },

  contractor: {
    id: 'contractor',
    mode: 'payroll',
    brandTitle: 'Site Hajri',
    businessLabel: 'Contractor / Site',
    placeSingular: 'Site',
    placePlural: 'Sites',
    entitySingular: 'Worker',
    entityPlural: 'Workers',
    entityHindi: 'मज़दूर / मिस्त्री',
    allEntitiesLabel: 'All Workers',
    addEntityLabel: 'Add Worker',
    ownerLabel: 'Contractor',
    tabs: {
      duty: 'Site Hajri',
      salary: 'Wages',
      ledger: 'Kharcha',
      profile: 'Profile',
    },
    copy: {
      todayHeading: "Today's Site Hajri",
      calendarTitle: 'Site Hajri Calendar',
      financeTitle: 'Site Wage Hisab',
      financeSub: 'total worker wages',
      netLabel: 'Total Baki Majduri',
      baseAmountLabel: 'Monthly / Wage Base',
      baseAmountPlaceholder: 'e.g. 18000',
      baseAmountNotSet: 'Rate not set',
      earnedLabel: 'Earned Wages',
      chargeOrAdvanceLabel: 'Kharcha',
      paidOrCollectedLabel: 'Paid',
      breakdownTitle: 'Worker-Wise Hisab',
      receiptLabel: 'Wage Slip',
      ledgerTitle: 'Site Kharcha & Payouts',
      addChargeBtn: 'Give Kharcha',
      addPaymentBtn: 'Pay Wages',
      chargeEntryLabel: 'Kharcha / Advance',
      paymentEntryLabel: 'Wages Paid',
      chargeFormTitle: 'Record Worker Kharcha / Advance',
      paymentFormTitle: 'Record Wage Payment',
      chargeNotePlaceholder: 'e.g. Hafta kharcha, Ration, Advance',
      paymentNotePlaceholder: 'Cash / UPI / Final settlement',
      filterChargeLabel: 'Kharcha',
      filterPaymentLabel: 'Paid',
      cloudHubTitle: 'Site Cloud Hub',
      cloudHubSub: 'Site Code, Supervisor sync & daily lock',
      manageTeamTitle: 'Manage Workers & Sites',
      manageTeamSub: 'View all workers, switch site or add worker',
      addMemberNameLabel: 'Worker / Mistri Name',
      addMemberNamePlaceholder: 'e.g. Raju Mistri',
      addMemberPhoneLabel: 'Worker Mobile Number (10 digits)',
      addMemberHint: 'Worker can check their daily hajri & kharcha after sign-in.',
      workplaceNamePlaceholder: 'e.g. Sector 14 Building Site',
    },
    wizard: {
      countStepTitle: 'Total Workers',
      countQuestion: 'आपकी Site पर लगभग कितने Workers / मज़दूर काम करते हैं?',
      countPlaceholder: 'Exact workers (e.g. 15)',
      countUnit: 'Workers',
      countOptions: PAYROLL_STAFF_OPTIONS.map((o) => ({
        ...o,
        label: o.label.replace('Staff', 'Workers'),
      })),
      amountStepTitle: 'Max Monthly Wage',
      amountQuestion: 'एक Worker / Mistri की महीने की लगभग Maximum कमाई?',
      amountPlaceholder: 'Exact monthly wage (e.g. 18000)',
      amountPrefix: 'Max',
      amountOptions: PAYROLL_SALARY_OPTIONS,
      locationHint: 'State चुनें — Site Compliance अपने आप सेट होगा',
      systemTitle: 'Contractor Site Hajri & Wages',
      systemHighlight: 'Daily Site Hajri · Kharcha Khata · Wage Slip',
      launchCta: 'Register / Login · Start Site',
      openPageCta: 'Open Site Page',
    },
    theme: THEMES.contractor,
  },

  factory: {
    id: 'factory',
    mode: 'payroll',
    brandTitle: 'Workshop',
    businessLabel: 'Factory / Workshop',
    placeSingular: 'Factory',
    placePlural: 'Factories',
    entitySingular: 'Worker',
    entityPlural: 'Workers',
    entityHindi: 'कारीगर / वर्कर',
    allEntitiesLabel: 'All Workers',
    addEntityLabel: 'Add Worker',
    ownerLabel: 'Owner',
    tabs: {
      duty: 'Shift Log',
      salary: 'Payroll',
      ledger: 'Advances',
      profile: 'Profile',
    },
    copy: {
      todayHeading: "Today's Shift Attendance",
      calendarTitle: 'Factory Shift Calendar',
      financeTitle: 'Factory Payroll',
      financeSub: 'all workers combined',
      netLabel: 'Total Net Payable',
      baseAmountLabel: 'Monthly Wage',
      baseAmountPlaceholder: 'e.g. 16000',
      baseAmountNotSet: 'Wage not set',
      earnedLabel: 'Earned',
      chargeOrAdvanceLabel: 'Advance',
      paidOrCollectedLabel: 'Paid',
      breakdownTitle: 'Worker-Wise Payroll',
      receiptLabel: 'Wage Slip',
      ledgerTitle: 'Factory Advances & Payouts',
      addChargeBtn: 'Give Advance',
      addPaymentBtn: 'Pay Wages',
      chargeEntryLabel: 'Advance',
      paymentEntryLabel: 'Wages Paid',
      chargeFormTitle: 'Record Worker Advance',
      paymentFormTitle: 'Record Wage Payment',
      chargeNotePlaceholder: 'Reason / Shift note (optional)',
      paymentNotePlaceholder: 'Cash / Bank / UPI',
      filterChargeLabel: 'Advance',
      filterPaymentLabel: 'Paid',
      cloudHubTitle: 'Factory Cloud Hub',
      cloudHubSub: 'Factory Code, Shift sync & statutory backup',
      manageTeamTitle: 'Manage Workers & Units',
      manageTeamSub: 'View all workers, switch unit or add worker',
      addMemberNameLabel: 'Worker Name',
      addMemberNamePlaceholder: 'e.g. Suresh Karigar',
      addMemberPhoneLabel: 'Worker Mobile Number (10 digits)',
      addMemberHint: 'Worker can view synced shift log & wage slip after sign-in.',
      workplaceNamePlaceholder: 'e.g. Bharat Steel Workshop',
    },
    wizard: {
      countStepTitle: 'Total Workers',
      countQuestion: 'आपकी Factory / Workshop में कितने Workers हैं?',
      countPlaceholder: 'Exact workers (e.g. 22)',
      countUnit: 'Workers',
      countOptions: PAYROLL_STAFF_OPTIONS.map((o) => ({
        ...o,
        label: o.label.replace('Staff', 'Workers'),
      })),
      amountStepTitle: 'Max Monthly Wage',
      amountQuestion: 'किसी Worker की Maximum Monthly Salary कितनी है?',
      amountPlaceholder: 'Exact max wage (e.g. 21000)',
      amountPrefix: 'Max',
      amountOptions: PAYROLL_SALARY_OPTIONS,
      locationHint: 'State चुनते ही Factory EPF / ESIC / PT नियम ऑटो-सेट होंगे',
      systemTitle: 'Factory Shift & Statutory Payroll',
      systemHighlight: 'Shift Roll-Call · Auto ESIC/PF · Wage Slip',
      launchCta: 'Register / Login · Start Factory',
      openPageCta: 'Open Factory Page',
    },
    theme: THEMES.factory,
  },

  service: {
    id: 'service',
    mode: 'payroll',
    brandTitle: 'Team Desk',
    businessLabel: 'Hotel / Clinic',
    placeSingular: 'Center',
    placePlural: 'Centers',
    entitySingular: 'Member',
    entityPlural: 'Team',
    entityHindi: 'स्टाफ / टीम',
    allEntitiesLabel: 'All Team',
    addEntityLabel: 'Add Member',
    ownerLabel: 'Owner',
    tabs: {
      duty: 'Roster',
      salary: 'Payroll',
      ledger: 'Ledger',
      profile: 'Profile',
    },
    copy: {
      todayHeading: "Today's Team Roster",
      calendarTitle: 'Team Roster Calendar',
      financeTitle: 'Team Payroll',
      financeSub: 'all team members combined',
      netLabel: 'Total Net Payable',
      baseAmountLabel: 'Monthly Salary',
      baseAmountPlaceholder: 'e.g. 15000',
      baseAmountNotSet: 'Salary not set',
      earnedLabel: 'Earned',
      chargeOrAdvanceLabel: 'Advance',
      paidOrCollectedLabel: 'Paid',
      breakdownTitle: 'Member-Wise Payroll',
      receiptLabel: 'Salary Slip',
      ledgerTitle: 'Team Advances & Payouts',
      addChargeBtn: 'Give Advance',
      addPaymentBtn: 'Pay Salary',
      chargeEntryLabel: 'Advance',
      paymentEntryLabel: 'Salary Paid',
      chargeFormTitle: 'Record Team Advance',
      paymentFormTitle: 'Record Salary Payment',
      chargeNotePlaceholder: 'Reason / Note (optional)',
      paymentNotePlaceholder: 'Cash / UPI / Bank',
      filterChargeLabel: 'Advance',
      filterPaymentLabel: 'Paid',
      cloudHubTitle: 'Center Cloud Hub',
      cloudHubSub: 'Center Code, Team sync & daily lock',
      manageTeamTitle: 'Manage Team & Centers',
      manageTeamSub: 'View all members, switch branch or add member',
      addMemberNameLabel: 'Team Member Name',
      addMemberNamePlaceholder: 'e.g. Neha Verma',
      addMemberPhoneLabel: 'Member Mobile Number (10 digits)',
      addMemberHint: 'Team member can view synced roster & salary after sign-in.',
      workplaceNamePlaceholder: 'e.g. Royal Palace Hotel / City Clinic',
    },
    wizard: {
      countStepTitle: 'Team Size',
      countQuestion: 'आपके Hotel / Clinic में लगभग कितने Staff हैं?',
      countPlaceholder: 'Exact staff count (e.g. 12)',
      countUnit: 'Team',
      countOptions: PAYROLL_STAFF_OPTIONS,
      amountStepTitle: 'Max Salary',
      amountQuestion: 'किसी Member की Maximum Monthly Salary कितनी है?',
      amountPlaceholder: 'Exact max salary (e.g. 22000)',
      amountPrefix: 'Max',
      amountOptions: PAYROLL_SALARY_OPTIONS,
      locationHint: 'State चुनते ही सही Tax / PF / ESIC नियम ऑटो-सेट होंगे',
      systemTitle: 'Hotel / Clinic Team & Payroll',
      systemHighlight: 'Daily Roster · Advances · Auto Payroll',
      launchCta: 'Register / Login · Start Desk',
      openPageCta: 'Open Team Page',
    },
    theme: THEMES.service,
  },
  office: {
    id: 'office',
    mode: 'payroll',
    brandTitle: 'Office Payroll',
    businessLabel: 'Office / Agency',
    placeSingular: 'Office',
    placePlural: 'Offices',
    entitySingular: 'Employee',
    entityPlural: 'Employees',
    entityHindi: 'ऑफिस स्टाफ',
    allEntitiesLabel: 'All Employees',
    addEntityLabel: 'Add Employee',
    ownerLabel: 'Director',
    tabs: {
      duty: 'Attendance',
      salary: 'Payroll',
      ledger: 'Ledger',
      profile: 'Profile',
    },
    copy: {
      todayHeading: "Today's Office Attendance",
      calendarTitle: 'Office Attendance Calendar',
      financeTitle: 'Office Payroll',
      financeSub: 'all office employees combined',
      netLabel: 'Total Net Payable',
      baseAmountLabel: 'Monthly Salary',
      baseAmountPlaceholder: 'e.g. 22000',
      baseAmountNotSet: 'Salary not set',
      earnedLabel: 'Earned',
      chargeOrAdvanceLabel: 'Advance',
      paidOrCollectedLabel: 'Paid',
      breakdownTitle: 'Employee-Wise Payroll',
      receiptLabel: 'Salary Slip',
      ledgerTitle: 'Advances & Salary Payouts',
      addChargeBtn: 'Give Advance',
      addPaymentBtn: 'Pay Salary',
      chargeEntryLabel: 'Advance',
      paymentEntryLabel: 'Salary Paid',
      chargeFormTitle: 'Record Employee Advance',
      paymentFormTitle: 'Record Salary Payment',
      chargeNotePlaceholder: 'Reason / Note (optional)',
      paymentNotePlaceholder: 'Bank / UPI / Cash',
      filterChargeLabel: 'Advance',
      filterPaymentLabel: 'Paid',
      cloudHubTitle: 'Office Cloud Hub',
      cloudHubSub: 'Office Code, Employee sync & daily lock',
      manageTeamTitle: 'Manage Employees & Branches',
      manageTeamSub: 'View all employees, switch branch or add member',
      addMemberNameLabel: 'Employee Name',
      addMemberNamePlaceholder: 'e.g. Priya Sharma',
      addMemberPhoneLabel: 'Employee Mobile Number (10 digits)',
      addMemberHint: 'Employee can view synced attendance & salary slip after sign-in.',
      workplaceNamePlaceholder: 'e.g. Verma & Co. CA Office',
    },
    wizard: {
      countStepTitle: 'Team Size',
      countQuestion: 'आपके Office में कितने Employees हैं?',
      countPlaceholder: 'Exact employees count (e.g. 12)',
      countUnit: 'Employees',
      countOptions: PAYROLL_STAFF_OPTIONS,
      amountStepTitle: 'Max Salary',
      amountQuestion: 'आपके Office में Maximum Monthly Salary कितनी है?',
      amountPlaceholder: 'Exact max salary (e.g. 28000)',
      amountPrefix: 'Max',
      amountOptions: PAYROLL_SALARY_OPTIONS,
      locationHint: 'State चुनते ही PT, PF, ESIC, TDS और TA/DA ऑटो-लागू होंगे',
      systemTitle: 'Smart Office Payroll',
      systemHighlight: 'Attendance · Auto PF / PT / TDS · TA / DA',
      launchCta: 'Register / Login · Launch Office',
      openPageCta: 'Open Office Page',
    },
    theme: THEMES.company,
  },

  transport: {
    id: 'transport',
    mode: 'payroll',
    brandTitle: 'Fleet & Courier',
    businessLabel: 'Transport / Courier',
    placeSingular: 'Hub',
    placePlural: 'Hubs',
    entitySingular: 'Driver / Staff',
    entityPlural: 'Drivers & Staff',
    entityHindi: 'ड्राइवर / डिलीवरी स्टाफ',
    allEntitiesLabel: 'All Drivers & Staff',
    addEntityLabel: 'Add Driver / Staff',
    ownerLabel: 'Owner',
    tabs: {
      duty: 'Attendance',
      salary: 'Payroll & TA',
      ledger: 'Bhatta & Adv.',
      profile: 'Profile',
    },
    copy: {
      todayHeading: "Today's Fleet & Courier Attendance",
      calendarTitle: 'Fleet & Delivery Calendar',
      financeTitle: 'Fleet & Staff Payroll',
      financeSub: 'all hubs & drivers combined',
      netLabel: 'Total Net Payable',
      baseAmountLabel: 'Monthly Salary',
      baseAmountPlaceholder: 'e.g. 18000',
      baseAmountNotSet: 'Salary not set',
      earnedLabel: 'Earned',
      chargeOrAdvanceLabel: 'Advance / Bhatta',
      paidOrCollectedLabel: 'Paid',
      breakdownTitle: 'Driver & Staff-Wise Payroll',
      receiptLabel: 'Salary Slip',
      ledgerTitle: 'Trip Bhatta, Advance & Salary Ledger',
      addChargeBtn: 'Give Advance / Bhatta',
      addPaymentBtn: 'Pay Salary',
      chargeEntryLabel: 'Advance / Kharcha',
      paymentEntryLabel: 'Salary Paid',
      chargeFormTitle: 'Record Driver Advance / Trip Bhatta',
      paymentFormTitle: 'Record Salary Payout',
      chargeNotePlaceholder: 'e.g. Route bhatta, Diesel, Toll, Advance',
      paymentNotePlaceholder: 'Cash / UPI / Bank transfer',
      filterChargeLabel: 'Advance',
      filterPaymentLabel: 'Paid',
      cloudHubTitle: 'Transport Cloud Hub',
      cloudHubSub: 'Hub Code, Driver/Rider sync & backup',
      manageTeamTitle: 'Manage Drivers, Riders & Hubs',
      manageTeamSub: 'View all fleet staff, switch hub or add member',
      addMemberNameLabel: 'Driver / Rider / Staff Name',
      addMemberNamePlaceholder: 'e.g. Rajesh Yadav (Delivery / Driver)',
      addMemberPhoneLabel: 'Mobile Number (10 digits)',
      addMemberHint: 'Driver or delivery staff can view synced attendance, trip TA & salary slip.',
      workplaceNamePlaceholder: 'e.g. Mahadev Transport / FastTrack Courier',
    },
    wizard: {
      countStepTitle: 'Fleet & Team Size',
      countQuestion: 'आपके Transport / Courier में कितने Drivers, Delivery व Staff हैं?',
      countPlaceholder: 'Exact staff count (e.g. 14)',
      countUnit: 'Staff / Drivers',
      countOptions: PAYROLL_STAFF_OPTIONS.map((o) => ({
        ...o,
        label: o.label.replace('Staff', 'Drivers & Staff'),
      })),
      amountStepTitle: 'Max Monthly Salary',
      amountQuestion: 'आपके Team की Maximum Monthly Salary कितनी है?',
      amountPlaceholder: 'Exact max salary (e.g. 22000)',
      amountPrefix: 'Max',
      amountOptions: PAYROLL_SALARY_OPTIONS,
      locationHint: 'State चुनते ही Courier Hub (AWB Tracking, Pickup, POD) और Staff Attendance/TA सिस्टम तैयार होगा',
      systemTitle: 'Courier & Transport Hub + Staff',
      systemHighlight: 'AWB / Docket Tracking & POD · Drivers, Riders & Payroll',
      launchCta: 'Register / Login · Launch Transport',
      openPageCta: 'Open Transport Hub',
    },
    theme: THEMES.transport,
  },
};

export function getDomainConfigById(businessTypeId?: string | null): BusinessDomainConfig {
  const key = (businessTypeId || 'shopkeeper').trim().toLowerCase();
  if (key in BUSINESS_DOMAINS) {
    return BUSINESS_DOMAINS[key];
  }
  return BUSINESS_DOMAINS.shopkeeper;
}

/**
 * Resolves the active UI domain config for both Owner businesses and individual Member roles
 * (e.g., if a user signs in as a Student or Tenant, their personal view also adapts naturally).
 */
export function resolveActiveDomain(
  businessProfile?: BusinessSetupProfile | null,
  userType?: UserAccountType,
  roleSubType?: string | null
): BusinessDomainConfig {
  if (userType === 'staff') {
    if (roleSubType === 'student') {
      return {
        ...BUSINESS_DOMAINS.coaching,
        brandTitle: 'My Classes',
        tabs: {
          duty: 'Classes',
          salary: 'My Fees',
          ledger: 'Receipts',
          profile: 'Profile',
        },
      };
    }
    if (roleSubType === 'tenant') {
      return {
        ...BUSINESS_DOMAINS.landlord,
        brandTitle: 'My Rent',
        tabs: {
          duty: 'My Room',
          salary: 'My Rent',
          ledger: 'History',
          profile: 'Profile',
        },
      };
    }
    return BUSINESS_DOMAINS.shopkeeper;
  }

  const effectiveId = businessProfile?.businessTypeId || roleSubType || 'shopkeeper';
  return getDomainConfigById(effectiveId);
}
