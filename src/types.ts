export type AttendanceStatus = 'P' | 'A' | 'L' | 'H' | 'O' | '';

export type SalaryBasis = 'working_days' | 'calendar_days' | 'custom_days';

export interface SalaryRule {
  basis: SalaryBasis;
  customDays?: number;
  customDailyRate?: number;
  sundayPaid?: boolean;
  holidayPaid?: boolean;
  deductAbsentOnly?: boolean;
}

export interface DayEntry {
  s: AttendanceStatus;
  n?: string;
  inTime?: string;
  outTime?: string;
  gps?: string;
  /** Per-day Travel Allowance / Trip TA (₹) given on this specific date (e.g. for Drivers / field trips) */
  ta?: number;
  /** Optional trip / route note for this day's TA */
  taNote?: string;
}

export type MoneyEntryType =
  | 'adv'
  | 'pay'
  | 'loan_add'
  | 'loan_emi'
  | 'loan_repay';

export interface MoneyEntry {
  id: number;
  t: MoneyEntryType;
  a: number;
  d: string; // YYYY-MM-DD (or '' when old loan has unknown date)
  n?: string;
  ym?: string; // YYYY-MM for monthly EMI deduction (loan_emi)
  noDate?: boolean; // True when old big advance has no remembered date
}

export type StoryMediaType = 'text' | 'photo' | 'video' | 'reel';

export interface Story {
  id: string;
  type?: StoryMediaType;
  txt: string;
  bg: string;
  img: string;
  mediaId?: string;
  duration?: number;
  muted?: boolean;
  fontStyle?: 'sans' | 'serif' | 'mono';
  sticker?: string;
  reactions?: Record<string, number>;
  views?: number;
  ts: number;
}

export interface AccountE2EEVault {
  enabled: boolean;
  version: number;
  iterations: number;
  salt: string;
  passIv: string;
  wrappedKeyByPass: string;
  recIv: string;
  wrappedKeyByRecovery: string;
  vaultIv: string;
  sealedVault: string;
  fingerprint: string;
  autoLock?: boolean;
}

export type ShopRole = 'owner' | 'manager' | 'staff';

export type UserAccountType = 'staff' | 'shopkeeper';

export interface LocalShop {
  id: string;
  name: string;
  ownerPhone?: string;
  ownerAccountId: string;
}

export interface Account {
  id: string;
  name: string;
  ph?: string;
  em?: string;
  photo?: string;
  emo?: string;
  pin?: string;
  e2ee?: AccountE2EEVault;
  days: Record<string, DayEntry>;
  selfDays?: Record<string, DayEntry>;
  money: MoneyEntry[];
  selfMoney?: MoneyEntry[];
  sal: Record<string, number>;
  selfSal?: Record<string, number>;
  stories?: Story[];
  linkedUid?: string;
  linkedEmail?: string;
  roleLabel?: ShopRole;
  /** Job title / designation (e.g. Salesman, Computer Operator, Cashier, Helper) */
  post?: string;
  /** Staff's own address / home location */
  staffAddress?: string;
  /** Type of shop / office / company where staff works (e.g. कपड़े / Garments, CA Office) */
  workplaceType?: string;
  /** Location / market / city of the shop or company */
  workplaceLocation?: string;
  shopId?: string;
  phoneVerified?: boolean;
  /** Per-staff Travel Allowance override (applies only to this staff member) */
  taEnabled?: boolean;
  taAmount?: number;
  /** 'monthly' = fixed monthly TA, 'per_day' = given only on trip days (e.g. Drivers) */
  taMode?: 'monthly' | 'per_day';
  /** Per-staff Dearness Allowance override (applies only to this staff member) */
  daEnabled?: boolean;
  daPercent?: number;
}

export type BusinessStaffRangeId = '1_9' | '10_19' | '20_49' | '50_plus';

export type BusinessSalaryRangeId =
  | 'up_to_10k'
  | '10k_15k'
  | '15k_21k'
  | '21k_25k'
  | '25k_100k'
  | 'above_106k';

export interface BusinessSetupProfile {
  businessTypeId: string;
  businessTypeLabel: string;
  staffRangeId: BusinessStaffRangeId;
  maxStaffCount: number;
  salaryRangeId: BusinessSalaryRangeId;
  maxStaffSalary: number;
  stateCode: string;
  stateName: string;
  district: string;
  // Auto-calculated statutory & allowance toggles (owner can fine-tune anytime)
  enableEsic: boolean;
  enablePf: boolean;
  enablePt: boolean;
  enableTds: boolean;
  enableTa: boolean;
  enableDa: boolean;
  defaultTaAmount: number; // Fixed monthly ₹ TA when enabled
  defaultDaPercent: number; // % of monthly salary when enabled (or fixed via defaultDaAmount)
  // Domain-specific setup selections (Coaching, Landlord, Hotel/Restaurant, Contractor)
  coachingExam?: string; // e.g. "PSC / UPSC", "Railway / SSC"
  coachingBatches?: string[]; // e.g. ["Morning PSC (7-9 AM)", "Railway Target (4-6 PM)"]
  coachingFeePlan?: 'one_time' | 'emi' | 'monthly';
  landlordPropertyType?: string; // e.g. "PG / Hostel", "Flats / Rooms", "Market Shops"
  businessSubType?: string; // e.g. "कपड़े / Garments", "CA / Tax Office", "Family Restaurant"
  hospitalityVenueType?: string; // e.g. "Restaurant / Cafe", "Hotel / Lodge"
  contractorWorkType?: string; // e.g. "Civil / Building", "Interior / Electrical"
  businessDisplayName?: string;
  cloudShopId?: string;
  updatedAt: number;
}

export interface RootState {
  cur: string;
  personalAccountId?: string;
  accts: Account[];
  userType?: UserAccountType;
  activeShopId?: string;
  shops?: LocalShop[];
  defaultSalaryRule?: SalaryRule;
  businessProfile?: BusinessSetupProfile;
}

export interface DayLockInfo {
  lockedAt: number;
  lockedByUid: string;
  lockedByName: string;
  auto?: boolean;
}

export interface ShopDoc {
  shopId: string;
  name: string;
  ownerUid: string;
  ownerEmail: string;
  ownerPhone?: string;
  joinCode: string;
  managerUids: string[];
  shopCloseTime?: string; // "HH:MM" 24-hour format, default "21:00"
  lockStartDate?: string; // "YYYY-MM-DD" when per-day auto-lock begins
  lockedDates?: Record<string, DayLockInfo>;
  businessProfile?: BusinessSetupProfile;
}

export interface UserShopSummary {
  shop: ShopDoc;
  role: ShopRole;
  staffId?: string;
}

export interface PersonalStaffAccountDoc {
  accountId: string;
  uid: string;
  workplace: string;
  workplaceType?: string;
  workplaceLocation?: string;
  roleType: string;
  post?: string;
  name: string;
  ph?: string;
  staffAddress?: string;
  monthlySalary?: number;
  days: Record<string, DayEntry>;
  money: MoneyEntry[];
  sal: Record<string, number>;
  linkedShopId?: string;
}

export interface ManagerPermissions {
  canMarkAttendance: boolean;
  canApproveRequests: boolean;
  canManageMoney: boolean;
  canEditSalary: boolean;
  canManageStaff: boolean;
}

export interface ShopMemberDoc {
  uid: string;
  shopId: string;
  ownerUid: string;
  email: string;
  displayName: string;
  phone?: string;
  role: ShopRole;
  staffId?: string;
  permissions?: ManagerPermissions;
}

export interface StaffDirectoryCard {
  staffId: string;
  shopId: string;
  ownerUid: string;
  managerUids: string[];
  linkedUid?: string;
  name: string;
  photo?: string;
  emo?: string;
  roleLabel: ShopRole;
  post?: string;
  followersCount: number;
  stories: Story[];
}

export interface ShopShareDoc {
  shareId: string;
  shopId: string;
  ownerUid: string;
  senderUid: string;
  senderName: string;
  recipientUid: string;
  recipientEmail?: string;
  recipientStaffId?: string;
  recipientName: string;
  title: string;
  summaryText: string;
  createdAt?: unknown;
}

export type ShopRequestType = 'punch' | 'leave' | 'review';
export type ShopRequestStatus = 'pending' | 'approved' | 'rejected';
export type ShopRequestedStatusCode =
  | 'P'
  | 'A'
  | 'H'
  | 'L'
  | 'O'
  | 'ADV'
  | 'PAY'
  | 'SAL';

export interface ShopRequestDoc {
  requestId: string;
  shopId: string;
  ownerUid: string;
  managerUids: string[];
  staffId: string;
  staffUid: string;
  staffName: string;
  type: ShopRequestType;
  requestedStatus: ShopRequestedStatusCode;
  fromDate: string;
  toDate: string;
  reason?: string;
  inTime?: string;
  outTime?: string;
  gps?: string;
  selfie?: string;
  status: ShopRequestStatus;
  reviewNote?: string;
  reviewedByUid?: string;
  reviewedByName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type DataMismatchKind = 'attendance' | 'advance' | 'payment' | 'salary';

export interface DataMismatchItem {
  id: string;
  kind: DataMismatchKind;
  dateKey?: string; // YYYY-MM-DD for attendance/advance/payment
  ymKey?: string; // YYYY-MM for salary
  title: string;
  ownerDisplay: string;
  staffDisplay: string;
  ownerStatus?: AttendanceStatus;
  staffStatus?: AttendanceStatus;
  ownerAmount?: number;
  staffAmount?: number;
}

export type ThemeMode = 'light' | 'dark';
