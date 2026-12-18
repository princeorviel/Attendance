import { BusinessSetupProfile } from '../types';

/* ============================================================================
   ISOLATED PER-BUSINESS WORKSPACE DATA STORES
   Each business type (Landlord, Coaching, Hotel/Restaurant, Contractor) owns
   its own dedicated localStorage namespace and domain schema so Shopkeeper
   accounts/data NEVER leak into Landlord, Coaching, Hotel, or Contractor.
   ============================================================================ */

export interface LandlordPayment {
  id: string;
  roomId: string;
  monthKey: string; // YYYY-MM
  amount: number;
  mode: 'UPI' | 'Cash' | 'Bank';
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface LandlordExpense {
  id: string;
  title: string;
  category: 'Electricity' | 'Water' | 'Repair' | 'Maintenance' | 'Tax' | 'Other';
  amount: number;
  date: string;
  note?: string;
}

export interface LandlordRoom {
  id: string;
  roomNo: string;
  floor: string;
  unitType: 'Room' | '1BHK' | '2BHK' | 'Shop' | 'PG Bed';
  occupied: boolean;
  tenantName: string;
  tenantPhone: string;
  monthlyRent: number;
  securityDeposit: number;
  dueDay: number; // 1..28
  meterRatePerUnit: number;
  prevMeterReading: number;
  currMeterReading: number;
  waterOrMaintCharge: number;
  moveInDate: string;
}

export interface LandlordWorkspaceData {
  propertyName: string;
  propertyType: string;
  city: string;
  ownerName: string;
  rooms: LandlordRoom[];
  payments: LandlordPayment[];
  expenses: LandlordExpense[];
  updatedAt: number;
}

/* ---------------------------- COACHING OS ---------------------------- */

export interface CoachingBatch {
  id: string;
  name: string;
  exam: string;
  timing: string;
  teacher?: string;
  defaultCourseFee: number;
  defaultFeeType: 'one_time' | 'emi' | 'monthly';
  defaultInstallments: number;
}

export interface CoachingFeePayment {
  id: string;
  studentId: string;
  batchId: string;
  amount: number;
  mode: 'UPI' | 'Cash' | 'Card';
  date: string;
  installmentNo?: number;
  note?: string;
}

export interface CoachingStudent {
  id: string;
  name: string;
  phone: string;
  parentPhone?: string;
  batchId: string;
  rollNo: string;
  admissionDate: string;
  feeType: 'one_time' | 'emi' | 'monthly';
  totalFee: number; // Full course fee (for one_time/emi) OR monthly fee (for monthly)
  totalInstallments: number; // For EMI (e.g., 3 or 4)
  nextDueDate: string; // YYYY-MM-DD
  attendance: Record<string, 'P' | 'A' | 'L'>; // dateKey -> status
}

export interface CoachingExpense {
  id: string;
  title: string;
  category: 'Rent' | 'Faculty' | 'Notes & Print' | 'Electricity' | 'Marketing' | 'Other';
  amount: number;
  date: string;
  note?: string;
}

export interface CoachingWorkspaceData {
  instituteName: string;
  examFocus: string;
  city: string;
  ownerName: string;
  batches: CoachingBatch[];
  students: CoachingStudent[];
  payments: CoachingFeePayment[];
  expenses: CoachingExpense[];
  updatedAt: number;
}

/* ------------------------ HOTEL & RESTAURANT OS ------------------------ */

export interface HospitalityUnit {
  id: string;
  code: string; // e.g. "T-01" or "Room 101"
  kind: 'Table' | 'Room';
  capacity: number;
  status: 'available' | 'occupied' | 'cleaning';
  guestOrOrderLabel: string;
  runningBill: number;
  checkInTime?: string;
}

export interface HospitalityStaffMember {
  id: string;
  name: string;
  phone: string;
  post?: string;
  department: 'Kitchen' | 'Service' | 'Front Desk' | 'Housekeeping';
  shift: 'Morning' | 'Evening' | 'Night';
  salaryType?: 'monthly' | 'daily';
  monthlySalary: number;
  dailyRate?: number;
  attendance: Record<string, 'P' | 'A' | 'H' | 'L'>;
  advanceTotal: number;
  tipsEarned: number;
}

export interface HospitalityCashEntry {
  id: string;
  type: 'sale' | 'expense' | 'advance';
  category: string;
  amount: number;
  mode: 'Cash' | 'UPI' | 'Card';
  date: string;
  note: string;
}

export interface HospitalityWorkspaceData {
  venueName: string;
  venueType: string;
  city: string;
  ownerName: string;
  units: HospitalityUnit[];
  team: HospitalityStaffMember[];
  cashbook: HospitalityCashEntry[];
  updatedAt: number;
}

/* --------------------------- CONTRACTOR SITE OS --------------------------- */

export interface ContractorSite {
  id: string;
  name: string;
  location: string;
  clientName: string;
  status: 'active' | 'completed';
  budget: number;
}

export interface ContractorWorker {
  id: string;
  name: string;
  phone: string;
  post?: string;
  trade: 'Mistri' | 'Helper' | 'Painter' | 'Electrician' | 'Plumber' | 'Carpenter' | 'Supervisor';
  siteId: string;
  salaryType?: 'daily' | 'monthly';
  dailyRate: number;
  monthlySalary?: number;
  attendance: Record<string, 'P' | 'H' | 'A'>; // Full, Half, Absent
  kharchaTotal: number;
  paidTotal: number;
}

export interface ContractorLedgerEntry {
  id: string;
  siteId: string;
  workerId?: string;
  type: 'kharcha' | 'wage_paid' | 'material' | 'client_payment';
  amount: number;
  date: string;
  note: string;
}

export interface ContractorWorkspaceData {
  companyName: string;
  workType: string;
  city: string;
  ownerName: string;
  sites: ContractorSite[];
  workers: ContractorWorker[];
  entries: ContractorLedgerEntry[];
  updatedAt: number;
}

/* --------------------- TRANSPORT & COURIER HUB --------------------- */

export type ConsignmentStatus =
  | 'pickup'
  | 'booked'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'hold';

export interface TransportTrackingCheckpoint {
  id: string;
  statusLabel: string;
  location: string;
  timestamp: string;
  contactPhone?: string;
  note?: string;
}

export interface TransportConsignment {
  id: string;
  docNo: string; // AWB / Docket / LR Bilty No.
  serviceKind: 'Courier Parcel' | 'Express Cargo' | 'Truck Bilty (LR)' | 'Pickup Request';
  partnerNetwork?: string;
  fromCenter: string;
  toCenter: string;
  pincode?: string;
  consignorName: string;
  consigneeName: string;
  consigneePhone?: string;
  packages: number;
  weightKg: number;
  freightAmount: number;
  paymentMode: 'Paid' | 'To-Pay' | 'Account';
  paymentCollected: boolean;
  ewayBillNo?: string;
  assignedStaffId?: string;
  currentLocation?: string;
  officeContactPhone?: string;
  trackingHistory?: TransportTrackingCheckpoint[];
  status: ConsignmentStatus;
  bookingDate: string;
  bookingTime: string;
  deliveredAt?: string;
  podReceiver?: string;
  podReceiverPost?: string;
  podPhone?: string;
  complaintNote?: string;
  parcelPhoto?: string;
  billPhoto?: string;
  bookingSignature?: string;
  bookingSignerName?: string;
  bookingSignerPost?: string;
  podSignature?: string;
  podSignedPhoto?: string;
}

export interface TransportCenter {
  id: string;
  name: string;
  code: string;
  city: string;
  state?: string;
  pincode: string;
  phone: string;
  network: string;
}

export interface TransportComplaint {
  id: string;
  docNo: string;
  category: 'Delay' | 'On Hold' | 'Damaged' | 'Address Issue' | 'POD Pending' | 'Other';
  callerPhone: string;
  note: string;
  status: 'open' | 'resolved';
  createdAt: string;
}

export interface TransportStaffMember {
  id: string;
  name: string;
  phone: string;
  post: string;
  vehicleOrRoute: string;
  salaryType: 'monthly' | 'daily';
  monthlySalary: number;
  dailyRate: number;
  attendance: Record<string, 'P' | 'H' | 'A' | 'L'>;
  tripTaTotal: number;
  advanceTotal: number;
  paidTotal: number;
  accessPin?: string;
  linkedUid?: string;
}

export interface TransportLedgerEntry {
  id: string;
  type:
    | 'booking_cash'
    | 'to_pay_collected'
    | 'trip_bhatta'
    | 'diesel_toll'
    | 'advance'
    | 'salary_paid'
    | 'hub_expense'
    | 'counter_cash_in'
    | 'counter_upi_in'
    | 'owner_cash_out';
  amount: number;
  mode: 'Cash' | 'UPI' | 'Bank';
  date: string;
  staffId?: string;
  docNo?: string;
  note: string;
}

export interface TransportGallaDay {
  date: string;
  openingCash: number;
  actualCashCounted?: number;
  denominations?: Record<string, number>;
  notes?: string;
  updatedAt: number;
}

export interface TransportWorkspaceData {
  centerId?: string;
  companyName: string;
  serviceType: string;
  city: string;
  ownerName: string;
  hubCode: string;
  tollFreeOrPhone?: string;
  clientLoginUsername?: string;
  adminLockPin?: string;
  isPortalLocked?: boolean;
  consignments: TransportConsignment[];
  centers: TransportCenter[];
  complaints?: TransportComplaint[];
  staff: TransportStaffMember[];
  ledger: TransportLedgerEntry[];
  gallaDays?: Record<string, TransportGallaDay>;
  updatedAt: number;
}

/* ============================================================================
   STORAGE KEYS & SMART SEEDERS (CLEAN, DOMAIN-NATIVE, ZERO SHOP DATA!)
   ============================================================================ */

export const ACTIVE_TENANT_UID_KEY = 'meri_hazri_active_uid_v1';

const LANDLORD_KEY = 'meri_hazri_workspace_landlord_v1';
const COACHING_KEY = 'meri_hazri_workspace_coaching_v1';
const HOSPITALITY_KEY = 'meri_hazri_workspace_hospitality_v1';
const CONTRACTOR_KEY = 'meri_hazri_workspace_contractor_v1';
const TRANSPORT_KEY = 'meri_hazri_workspace_transport_v1';
const TRANSPORT_LEGACY_CLEAN_KEY = 'meri_hazri_workspace_transport_clean_v2';
const TRANSPORT_SCOPED_PREFIX = 'meri_hazri_workspace_transport_v3_';

const TENANT_EXACT_KEYS = [
  'meri_hazri_v1',
  'meri_hazri_business_profile_v1',
  'meri_hazri_biz_cloud_map_v1',
  'meri_hazri_shopkeeper_active_v1',
  'meri_hazri_role_category_v1',
  'meri_hazri_role_subtype_v1',
  'meri_hazri_welcome_auth_v2',
  'meri_hazri_staff_prefs_v1',
  'meri_hazri_shop_rule_confirmed_v1',
  'meri_hazri_accts_migrated_26_v2',
  'meri_hazri_fresh_start_2026_11_v1',
  LANDLORD_KEY,
  COACHING_KEY,
  HOSPITALITY_KEY,
  CONTRACTOR_KEY,
  TRANSPORT_KEY,
  TRANSPORT_LEGACY_CLEAN_KEY,
];

const TENANT_KEY_PREFIXES = [
  'meri_hazri_biz_payroll_v1_',
  'meri_hazri_workspace_',
  'meri_hazri_shop_expenses_v1::',
  'meri_hazri_cash_counter_v1::',
];

/**
 * Removes all user/business-specific localStorage caches so a different user
 * (or a fresh visitor) opening the same browser/device NEVER sees a prior
 * account's shops, companies, transport centres, staff, or ledger entries.
 * Preserves harmless UI preferences such as dark/light theme.
 */
export function clearAllTenantLocalData(): void {
  try {
    for (const key of TENANT_EXACT_KEYS) {
      localStorage.removeItem(key);
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (TENANT_KEY_PREFIXES.some((prefix) => k.startsWith(prefix))) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
  } catch {
    // ignore storage errors
  }
}

function getTransportStorageKey(scopeKey?: string | null): string {
  const clean = (scopeKey || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return `${TRANSPORT_SCOPED_PREFIX}${clean || 'local'}`;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function currentYm(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function nextMonthIso(day = 5): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  d.setDate(Math.min(28, Math.max(1, day)));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function scrubIfLeaked(value: string | undefined, leakedNames: string[], fallback: string): string {
  const clean = (value || '').trim();
  if (!clean) return fallback;
  const lower = clean.toLowerCase();
  if (leakedNames.some((n) => n && n.trim().toLowerCase() === lower)) {
    return fallback;
  }
  return clean;
}

/* --------------------------- LANDLORD STORE --------------------------- */

export function loadLandlordWorkspace(
  profile?: BusinessSetupProfile | null,
  leakedShopNames: string[] = []
): LandlordWorkspaceData {
  try {
    const raw = localStorage.getItem(LANDLORD_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LandlordWorkspaceData;
      if (parsed && Array.isArray(parsed.rooms)) {
        const cleanOwner = scrubIfLeaked(parsed.ownerName, leakedShopNames, 'Landlord');
        if (cleanOwner !== parsed.ownerName) {
          const cleaned = { ...parsed, ownerName: cleanOwner };
          saveLandlordWorkspace(cleaned);
          return cleaned;
        }
        return parsed;
      }
    }
  } catch {
    // ignore corrupted storage
  }

  const propType = profile?.landlordPropertyType || 'Rooms / Flats';
  const baseRent =
    profile?.maxStaffSalary && profile.maxStaffSalary >= 1000
      ? profile.maxStaffSalary
      : 6500;
  const city = profile?.district || profile?.stateName || '';
  const propName =
    profile?.businessDisplayName ||
    (city ? `My ${propType} · ${city}` : `My ${propType}`);
  const unitKind: LandlordRoom['unitType'] = propType.toLowerCase().includes('shop')
    ? 'Shop'
    : propType.toLowerCase().includes('pg') || propType.toLowerCase().includes('hostel')
      ? 'PG Bed'
      : propType.toLowerCase().includes('flat')
        ? '2BHK'
        : 'Room';

  const seeded: LandlordWorkspaceData = {
    propertyName: propName,
    propertyType: propType,
    city,
    ownerName: 'Landlord',
    rooms: [
      {
        id: 'rm_101',
        roomNo: unitKind === 'Shop' ? 'Shop 01' : 'Room 101',
        floor: 'Ground Floor',
        unitType: unitKind,
        occupied: true,
        tenantName: 'Sample Tenant (Tap to Edit)',
        tenantPhone: '',
        monthlyRent: baseRent,
        securityDeposit: baseRent * 2,
        dueDay: 5,
        meterRatePerUnit: 8,
        prevMeterReading: 1240,
        currMeterReading: 1295,
        waterOrMaintCharge: 200,
        moveInDate: todayIso(),
      },
      {
        id: 'rm_102',
        roomNo: unitKind === 'Shop' ? 'Shop 02' : 'Room 102',
        floor: 'Ground Floor',
        unitType: unitKind,
        occupied: false,
        tenantName: '',
        tenantPhone: '',
        monthlyRent: baseRent,
        securityDeposit: baseRent * 2,
        dueDay: 5,
        meterRatePerUnit: 8,
        prevMeterReading: 810,
        currMeterReading: 810,
        waterOrMaintCharge: 0,
        moveInDate: '',
      },
    ],
    payments: [],
    expenses: [],
    updatedAt: Date.now(),
  };
  saveLandlordWorkspace(seeded);
  return seeded;
}

export function saveLandlordWorkspace(data: LandlordWorkspaceData): void {
  try {
    localStorage.setItem(
      LANDLORD_KEY,
      JSON.stringify({ ...data, updatedAt: Date.now() })
    );
  } catch {
    // ignore quota error
  }
}

export function syncLandlordWorkspaceFromWizard(
  profile: BusinessSetupProfile,
  leakedShopNames: string[] = []
): LandlordWorkspaceData {
  const existing = loadLandlordWorkspace(profile, leakedShopNames);
  const propType = profile.landlordPropertyType || existing.propertyType || 'Rooms / Flats';
  const city = profile.district || profile.stateName || existing.city;
  const updated: LandlordWorkspaceData = {
    ...existing,
    propertyType: propType,
    city,
    propertyName:
      profile.businessDisplayName ||
      (city ? `${propType} · ${city}` : existing.propertyName),
    ownerName: scrubIfLeaked(existing.ownerName, leakedShopNames, 'Landlord'),
    updatedAt: Date.now(),
  };
  saveLandlordWorkspace(updated);
  return updated;
}

/* --------------------------- COACHING STORE --------------------------- */

export const COACHING_EXAM_PRESETS: Array<{
  id: string;
  label: string;
  short: string;
  suggestedBatches: Array<{ name: string; timing: string; defaultFee: number }>;
}> = [
  {
    id: 'psc_upsc',
    label: 'PSC / UPSC',
    short: 'PSC / Civil Services',
    suggestedBatches: [
      { name: 'PSC Foundation Batch', timing: '7:00 AM – 9:30 AM', defaultFee: 18000 },
      { name: 'PSC Prelims Target', timing: '4:00 PM – 6:30 PM', defaultFee: 12000 },
    ],
  },
  {
    id: 'railway_ssc',
    label: 'Railway / SSC',
    short: 'Railway & SSC',
    suggestedBatches: [
      { name: 'Railway NTPC / ALP Batch', timing: '8:00 AM – 10:00 AM', defaultFee: 9000 },
      { name: 'SSC CGL / GD Target', timing: '3:30 PM – 5:30 PM', defaultFee: 10500 },
    ],
  },
  {
    id: 'neet_jee',
    label: 'NEET / JEE',
    short: 'Medical & Engg',
    suggestedBatches: [
      { name: 'NEET Dropper / Target', timing: '8:00 AM – 11:30 AM', defaultFee: 36000 },
      { name: 'JEE Foundation (11th-12th)', timing: '4:00 PM – 7:00 PM', defaultFee: 32000 },
    ],
  },
  {
    id: 'banking_police',
    label: 'Banking / Police / Vyapam',
    short: 'Banking & State Exams',
    suggestedBatches: [
      { name: 'Police / Constable Batch', timing: '7:00 AM – 9:00 AM', defaultFee: 7500 },
      { name: 'Banking PO / Clerk Batch', timing: '10:30 AM – 12:30 PM', defaultFee: 11000 },
    ],
  },
  {
    id: 'board_school',
    label: 'Board (9th – 12th)',
    short: 'School & Board Tuition',
    suggestedBatches: [
      { name: 'Class 10th Board Batch', timing: '3:30 PM – 5:00 PM', defaultFee: 1200 },
      { name: 'Class 12th Science / Maths', timing: '5:15 PM – 6:45 PM', defaultFee: 1500 },
    ],
  },
  {
    id: 'computer_english',
    label: 'Computer / English / Skill',
    short: 'DCA, Tally & Spoken',
    suggestedBatches: [
      { name: 'DCA / Tally Prime Batch', timing: '9:00 AM – 11:00 AM', defaultFee: 6000 },
      { name: 'Spoken English Batch', timing: '5:00 PM – 6:30 PM', defaultFee: 3500 },
    ],
  },
];

export function loadCoachingWorkspace(
  profile?: BusinessSetupProfile | null,
  leakedShopNames: string[] = []
): CoachingWorkspaceData {
  try {
    const raw = localStorage.getItem(COACHING_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CoachingWorkspaceData;
      if (parsed && Array.isArray(parsed.batches) && Array.isArray(parsed.students)) {
        const cleanOwner = scrubIfLeaked(parsed.ownerName, leakedShopNames, 'Director');
        let changed = cleanOwner !== parsed.ownerName;
        const cleanBatches = parsed.batches.map((b) => {
          const cleanTeacher = scrubIfLeaked(b.teacher, leakedShopNames, 'Faculty');
          if (cleanTeacher !== b.teacher) {
            changed = true;
            return { ...b, teacher: cleanTeacher };
          }
          return b;
        });
        if (changed) {
          const cleaned = { ...parsed, ownerName: cleanOwner, batches: cleanBatches };
          saveCoachingWorkspace(cleaned);
          return cleaned;
        }
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  return createFreshCoachingWorkspace(profile);
}

function createFreshCoachingWorkspace(
  profile?: BusinessSetupProfile | null
): CoachingWorkspaceData {
  const examFocus = profile?.coachingExam || 'PSC / UPSC';
  const feePlan = profile?.coachingFeePlan || 'emi';
  const preset =
    COACHING_EXAM_PRESETS.find((p) => p.label === examFocus) ||
    COACHING_EXAM_PRESETS[0];
  const baseFee =
    profile?.maxStaffSalary && profile.maxStaffSalary >= 300
      ? profile.maxStaffSalary
      : preset.suggestedBatches[0]?.defaultFee || 12000;
  const city = profile?.district || profile?.stateName || '';
  const batchNames =
    profile?.coachingBatches && profile.coachingBatches.length > 0
      ? profile.coachingBatches
      : preset.suggestedBatches.map((b) => b.name);

  const batches: CoachingBatch[] = batchNames.map((bName, idx) => {
    const matchedPreset = preset.suggestedBatches[idx];
    return {
      id: `batch_${idx + 1}`,
      name: bName,
      exam: examFocus,
      timing: matchedPreset?.timing || (idx === 0 ? '8:00 AM – 10:00 AM' : '4:00 PM – 6:00 PM'),
      teacher: 'Faculty',
      defaultCourseFee: baseFee,
      defaultFeeType: feePlan,
      defaultInstallments: feePlan === 'emi' ? 3 : 1,
    };
  });

  const firstBatch = batches[0];
  const seeded: CoachingWorkspaceData = {
    instituteName:
      profile?.businessDisplayName ||
      (city ? `${examFocus} Academy · ${city}` : `${examFocus} Coaching`),
    examFocus,
    city,
    ownerName: 'Director',
    batches,
    students: firstBatch
      ? [
          {
            id: 'stu_1',
            name: 'Sample Student (Tap to Edit)',
            phone: '',
            batchId: firstBatch.id,
            rollNo: '01',
            admissionDate: todayIso(),
            feeType: feePlan,
            totalFee: baseFee,
            totalInstallments: feePlan === 'emi' ? 3 : 1,
            nextDueDate: nextMonthIso(10),
            attendance: {},
          },
        ]
      : [],
    payments: [],
    expenses: [],
    updatedAt: Date.now(),
  };
  saveCoachingWorkspace(seeded);
  return seeded;
}

export function saveCoachingWorkspace(data: CoachingWorkspaceData): void {
  try {
    localStorage.setItem(
      COACHING_KEY,
      JSON.stringify({ ...data, updatedAt: Date.now() })
    );
  } catch {
    // ignore
  }
}

export function syncCoachingWorkspaceFromWizard(
  profile: BusinessSetupProfile,
  leakedShopNames: string[] = []
): CoachingWorkspaceData {
  try {
    const raw = localStorage.getItem(COACHING_KEY);
    if (raw) {
      const existing = loadCoachingWorkspace(profile, leakedShopNames);
      const examFocus = profile.coachingExam || existing.examFocus;
      const feePlan = profile.coachingFeePlan || 'emi';
      const city = profile.district || profile.stateName || existing.city;
      let batches = existing.batches || [];
      if (profile.coachingBatches && profile.coachingBatches.length > 0) {
        const existingNames = new Set(batches.map((b) => b.name.toLowerCase()));
        const additions: CoachingBatch[] = profile.coachingBatches
          .filter((name) => !existingNames.has(name.toLowerCase()))
          .map((name, i) => ({
            id: `batch_${Date.now()}_${i}`,
            name,
            exam: examFocus,
            timing: i % 2 === 0 ? '8:00 AM – 10:00 AM' : '4:00 PM – 6:00 PM',
            teacher: 'Faculty',
            defaultCourseFee: profile.maxStaffSalary || 12000,
            defaultFeeType: feePlan,
            defaultInstallments: feePlan === 'emi' ? 3 : 1,
          }));
        batches = [...batches, ...additions];
      }
      const updated: CoachingWorkspaceData = {
        ...existing,
        examFocus,
        city,
        instituteName:
          profile.businessDisplayName ||
          (city ? `${examFocus} Coaching · ${city}` : existing.instituteName),
        ownerName: scrubIfLeaked(existing.ownerName, leakedShopNames, 'Director'),
        batches,
        updatedAt: Date.now(),
      };
      saveCoachingWorkspace(updated);
      return updated;
    }
  } catch {
    // fall through to fresh creation
  }
  return createFreshCoachingWorkspace(profile);
}

/* ------------------------ HOTEL & RESTAURANT STORE ------------------------ */

export function loadHospitalityWorkspace(
  profile?: BusinessSetupProfile | null,
  leakedShopNames: string[] = []
): HospitalityWorkspaceData {
  try {
    const raw = localStorage.getItem(HOSPITALITY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as HospitalityWorkspaceData;
      if (parsed && Array.isArray(parsed.units) && Array.isArray(parsed.team)) {
        const cleanOwner = scrubIfLeaked(parsed.ownerName, leakedShopNames, 'Manager');
        if (cleanOwner !== parsed.ownerName) {
          const cleaned = { ...parsed, ownerName: cleanOwner };
          saveHospitalityWorkspace(cleaned);
          return cleaned;
        }
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  const venueType = profile?.hospitalityVenueType || 'Restaurant / Cafe';
  const isHotel = venueType.toLowerCase().includes('hotel') || venueType.toLowerCase().includes('lodge');
  const city = profile?.district || profile?.stateName || '';
  const unitKind: HospitalityUnit['kind'] = isHotel ? 'Room' : 'Table';
  const baseSalary = profile?.maxStaffSalary || 14000;

  const units: HospitalityUnit[] = Array.from({ length: 6 }, (_, i) => ({
    id: `unit_${i + 1}`,
    code: isHotel ? `Room ${101 + i}` : `Table ${String(i + 1).padStart(2, '0')}`,
    kind: unitKind,
    capacity: isHotel ? 2 : 4,
    status: 'available',
    guestOrOrderLabel: '',
    runningBill: 0,
  }));

  const seeded: HospitalityWorkspaceData = {
    venueName:
      profile?.businessDisplayName ||
      (city ? `${venueType} · ${city}` : `My ${venueType}`),
    venueType,
    city,
    ownerName: 'Manager',
    units,
    team: [
      {
        id: 'ht_1',
        name: isHotel ? 'Front Desk Staff (Sample)' : 'Head Chef (Sample)',
        phone: '',
        department: isHotel ? 'Front Desk' : 'Kitchen',
        shift: 'Morning',
        monthlySalary: baseSalary,
        attendance: {},
        advanceTotal: 0,
        tipsEarned: 0,
      },
    ],
    cashbook: [],
    updatedAt: Date.now(),
  };
  saveHospitalityWorkspace(seeded);
  return seeded;
}

export function saveHospitalityWorkspace(data: HospitalityWorkspaceData): void {
  try {
    localStorage.setItem(
      HOSPITALITY_KEY,
      JSON.stringify({ ...data, updatedAt: Date.now() })
    );
  } catch {
    // ignore
  }
}

export function syncHospitalityWorkspaceFromWizard(
  profile: BusinessSetupProfile,
  leakedShopNames: string[] = []
): HospitalityWorkspaceData {
  const existing = loadHospitalityWorkspace(profile, leakedShopNames);
  const venueType = profile.hospitalityVenueType || existing.venueType;
  const city = profile.district || profile.stateName || existing.city;
  const updated: HospitalityWorkspaceData = {
    ...existing,
    venueType,
    city,
    venueName:
      profile.businessDisplayName ||
      (city ? `${venueType} · ${city}` : existing.venueName),
    ownerName: scrubIfLeaked(existing.ownerName, leakedShopNames, 'Manager'),
    updatedAt: Date.now(),
  };
  saveHospitalityWorkspace(updated);
  return updated;
}

/* --------------------------- CONTRACTOR STORE --------------------------- */

export function loadContractorWorkspace(
  profile?: BusinessSetupProfile | null,
  leakedShopNames: string[] = []
): ContractorWorkspaceData {
  try {
    const raw = localStorage.getItem(CONTRACTOR_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ContractorWorkspaceData;
      if (parsed && Array.isArray(parsed.sites) && Array.isArray(parsed.workers)) {
        const cleanOwner = scrubIfLeaked(parsed.ownerName, leakedShopNames, 'Contractor');
        if (cleanOwner !== parsed.ownerName) {
          const cleaned = { ...parsed, ownerName: cleanOwner };
          saveContractorWorkspace(cleaned);
          return cleaned;
        }
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  const workType = profile?.contractorWorkType || 'Civil / Building Work';
  const city = profile?.district || profile?.stateName || '';
  const dailyRate =
    profile?.maxStaffSalary && profile.maxStaffSalary >= 3000
      ? Math.round(profile.maxStaffSalary / 26)
      : 650;

  const seeded: ContractorWorkspaceData = {
    companyName:
      profile?.businessDisplayName ||
      (city ? `${workType} · ${city}` : 'My Construction Sites'),
    workType,
    city,
    ownerName: 'Contractor',
    sites: [
      {
        id: 'site_1',
        name: city ? `${city} Main Site` : 'Main Project Site',
        location: city || 'Active Site',
        clientName: 'Client Project',
        status: 'active',
        budget: 250000,
      },
    ],
    workers: [
      {
        id: 'wk_1',
        name: 'Sample Mistri (Tap to Edit)',
        phone: '',
        trade: 'Mistri',
        siteId: 'site_1',
        dailyRate,
        attendance: {},
        kharchaTotal: 0,
        paidTotal: 0,
      },
    ],
    entries: [],
    updatedAt: Date.now(),
  };
  saveContractorWorkspace(seeded);
  return seeded;
}

export function saveContractorWorkspace(data: ContractorWorkspaceData): void {
  try {
    localStorage.setItem(
      CONTRACTOR_KEY,
      JSON.stringify({ ...data, updatedAt: Date.now() })
    );
  } catch {
    // ignore
  }
}

export function syncContractorWorkspaceFromWizard(
  profile: BusinessSetupProfile,
  leakedShopNames: string[] = []
): ContractorWorkspaceData {
  const existing = loadContractorWorkspace(profile, leakedShopNames);
  const workType = profile.contractorWorkType || existing.workType;
  const city = profile.district || profile.stateName || existing.city;
  const updated: ContractorWorkspaceData = {
    ...existing,
    workType,
    city,
    companyName:
      profile.businessDisplayName ||
      (city ? `${workType} · ${city}` : existing.companyName),
    ownerName: scrubIfLeaked(existing.ownerName, leakedShopNames, 'Contractor'),
    updatedAt: Date.now(),
  };
  saveContractorWorkspace(updated);
  return updated;
}

/* ------------------------- TRANSPORT & COURIER STORE ------------------------- */

export function createEmptyTransportWorkspace(
  profile?: BusinessSetupProfile | null
): TransportWorkspaceData {
  const serviceType = profile?.businessSubType || 'Transport & Courier';
  const city = profile?.district || profile?.stateName || '';
  return {
    companyName:
      profile?.businessDisplayName ||
      (city ? `${city} Transport & Courier` : 'Transport & Courier'),
    serviceType,
    city,
    ownerName: 'Hub Manager',
    hubCode: '',
    tollFreeOrPhone: '',
    clientLoginUsername: '',
    consignments: [],
    centers: [],
    complaints: [],
    staff: [],
    ledger: [],
    updatedAt: Date.now(),
  };
}

export function loadTransportWorkspace(
  profile?: BusinessSetupProfile | null,
  leakedShopNames: string[] = [],
  scopeKey?: string | null
): TransportWorkspaceData {
  try {
    // Always remove legacy global un-scoped transport caches so prior accounts never leak
    localStorage.removeItem(TRANSPORT_KEY);
    localStorage.removeItem(TRANSPORT_LEGACY_CLEAN_KEY);

    if (scopeKey === null) {
      return createEmptyTransportWorkspace(profile);
    }

    const storageKey = getTransportStorageKey(scopeKey);
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as TransportWorkspaceData;
      if (parsed && Array.isArray(parsed.consignments)) {
        const cleanOwner = scrubIfLeaked(parsed.ownerName, leakedShopNames, 'Hub Manager');
        if (cleanOwner !== parsed.ownerName) {
          const cleaned = { ...parsed, ownerName: cleanOwner };
          saveTransportWorkspace(cleaned, scopeKey);
          return cleaned;
        }
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  const emptyWorkspace = createEmptyTransportWorkspace(profile);
  if (scopeKey !== null) {
    saveTransportWorkspace(emptyWorkspace, scopeKey);
  }
  return emptyWorkspace;
}

export function saveTransportWorkspace(
  data: TransportWorkspaceData,
  scopeKey?: string | null
): void {
  if (scopeKey === null) return;
  try {
    localStorage.setItem(
      getTransportStorageKey(scopeKey),
      JSON.stringify({ ...data, updatedAt: Date.now() })
    );
  } catch {
    // ignore
  }
}

export function syncTransportWorkspaceFromWizard(
  profile: BusinessSetupProfile,
  leakedShopNames: string[] = [],
  scopeKey?: string | null
): TransportWorkspaceData {
  const existing = loadTransportWorkspace(profile, leakedShopNames, scopeKey);
  const serviceType = profile.businessSubType || existing.serviceType;
  const city = profile.district || profile.stateName || existing.city;
  const updated: TransportWorkspaceData = {
    ...existing,
    serviceType,
    city,
    companyName:
      profile.businessDisplayName ||
      (city ? `${serviceType} · ${city}` : existing.companyName),
    ownerName: scrubIfLeaked(existing.ownerName, leakedShopNames, 'Hub Manager'),
    updatedAt: Date.now(),
  };
  saveTransportWorkspace(updated, scopeKey);
  return updated;
}

export { currentYm, todayIso, nextMonthIso };
