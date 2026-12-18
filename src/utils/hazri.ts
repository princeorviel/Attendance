import {
  Account,
  AttendanceStatus,
  LocalShop,
  ManagerPermissions,
  MoneyEntry,
  MoneyEntryType,
  RootState,
  SalaryBasis,
  SalaryRule,
  ShopRole,
  UserAccountType,
} from '../types';
import {
  sealRootForStorage,
  stripPrivateFields,
  unsealRootFromStorage,
} from './cryptoVault';

export const STORAGE_KEY = 'meri_hazri_v1';
export const THEME_KEY = 'meri_hazri_theme';

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MONTH_NAMES_HI = MONTH_NAMES;

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const STATUS_META: Record<
  Exclude<AttendanceStatus, ''>,
  { label: string; short: string; hi: string }
> = {
  P: { label: 'Present', short: 'P', hi: 'Present' },
  A: { label: 'Absent', short: 'A', hi: 'Absent' },
  L: { label: 'Leave', short: 'L', hi: 'Leave' },
  H: { label: 'Half Day', short: 'H', hi: 'Half Day' },
  O: { label: 'Holiday', short: 'OFF', hi: 'Public / Weekly Holiday' },
};

export const FIXED_HOLIDAYS: Record<string, string> = {
  '01-26': 'Republic Day',
  '08-15': 'Independence Day',
  '10-02': 'Gandhi Jayanti',
  '12-25': 'Christmas',
};

export const VARIABLE_HOLIDAYS: Record<string, string> = {
  '2026-03-04': 'Holi',
  '2026-11-08': 'Diwali',
  '2027-03-10': 'Eid-ul-Fitr',
  '2027-03-23': 'Holi',
  '2027-03-26': 'Good Friday',
  '2027-10-29': 'Diwali',
};

export const EMOJI_PRESETS = ['😀', '😎', '👨', '👩', '🧔', '👳', '🧕', '🐯'];

export const STORY_COLORS = [
  'linear-gradient(135deg, #4f46e5 0%, #9333ea 100%)',
  'linear-gradient(135deg, #ec4899 0%, #f97316 100%)',
  'linear-gradient(135deg, #059669 0%, #0d9488 100%)',
  'linear-gradient(135deg, #2563eb 0%, #06b6d4 100%)',
  'linear-gradient(135deg, #dc2626 0%, #db2777 100%)',
  '#111827',
];

export const STORY_STICKERS = [
  '',
  '🔥 On Duty',
  '☕ Coffee Break',
  '🎉 Holiday Mode',
  '💪 Full Energy',
  '📍 On Site',
];

export const STORY_REACTIONS = ['❤️', '🔥', '👏', '😂', '😮'];

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function makeDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

export function makeYearMonthKey(year: number, monthIndex: number): string {
  return `${year}-${pad2(monthIndex + 1)}`;
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '';
  return dateStr.split('-').reverse().join('/');
}

export function formatRs(n: number): string {
  const rounded = Math.round(n);
  const abs = Math.abs(rounded).toLocaleString('en-IN');
  return rounded < 0 ? `-₹${abs}` : `₹${abs}`;
}

export function getHolidayName(dateStr: string): string {
  return VARIABLE_HOLIDAYS[dateStr] || FIXED_HOLIDAYS[dateStr.slice(5)] || '';
}

export function getEffectiveStatus(
  account: Account,
  dateStr: string,
  dayOfWeek: number
): AttendanceStatus {
  const entry = account.days[dateStr];
  if (entry && entry.s) return entry.s;
  return dayOfWeek === 0 || getHolidayName(dateStr) ? 'O' : '';
}

export function hashPin(raw: string): string {
  const normalized = String(raw)
    .trim()
    .replace(/[\u0966-\u096f]/g, (d) => String(d.charCodeAt(0) - 2406));
  let h = 5381;
  for (let i = 0; i < normalized.length; i++) {
    h = ((h << 5) + h + normalized.charCodeAt(i)) | 0;
  }
  return String(h);
}

export function normalizeMobileNumber(raw: string | undefined): string {
  if (!raw) return '';
  const ascii = String(raw).replace(/[\u0966-\u096f]/g, (d) =>
    String(d.charCodeAt(0) - 2406)
  );
  const digits = ascii.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits.slice(0, 10);
}

export function isValidMobileNumber(raw: string | undefined): boolean {
  return /^\d{10}$/.test(normalizeMobileNumber(raw));
}

export function normalizeAccount(acct: Partial<Account>, fallbackId = 'a1'): Account {
  const base: Account = {
    id: acct.id || fallbackId,
    name: (acct.name || '').trim() || 'Staff',
    ph: acct.ph || '',
    em: acct.em || '',
    photo: acct.photo || '',
    emo: acct.emo || '',
    pin: acct.pin || '',
    e2ee: acct.e2ee?.enabled ? acct.e2ee : undefined,
    days: acct.days || {},
    ...(acct.selfDays ? { selfDays: acct.selfDays } : {}),
    money: Array.isArray(acct.money) ? acct.money : [],
    ...(Array.isArray(acct.selfMoney) ? { selfMoney: acct.selfMoney } : {}),
    sal: acct.sal || {},
    ...(acct.selfSal ? { selfSal: acct.selfSal } : {}),
    stories: Array.isArray(acct.stories) ? acct.stories : [],
    linkedUid: acct.linkedUid,
    linkedEmail: acct.linkedEmail,
    roleLabel: acct.roleLabel,
    post: acct.post,
    shopId: acct.shopId,
    phoneVerified: acct.phoneVerified,
    ...(acct.taEnabled !== undefined ? { taEnabled: Boolean(acct.taEnabled) } : {}),
    ...(acct.taAmount !== undefined ? { taAmount: Number(acct.taAmount) || 0 } : {}),
    ...(acct.taMode === 'monthly' || acct.taMode === 'per_day' ? { taMode: acct.taMode } : {}),
    ...(acct.daEnabled !== undefined ? { daEnabled: Boolean(acct.daEnabled) } : {}),
    ...(acct.daPercent !== undefined ? { daPercent: Number(acct.daPercent) || 0 } : {}),
    ...(acct.commissionEnabled !== undefined
      ? { commissionEnabled: Boolean(acct.commissionEnabled) }
      : {}),
    ...(acct.commissionRate !== undefined
      ? { commissionRate: Math.max(0, Math.min(100, Number(acct.commissionRate) || 0)) }
      : {}),
    ...(acct.salesTarget !== undefined
      ? { salesTarget: Math.max(0, Math.min(100000000, Number(acct.salesTarget) || 0)) }
      : {}),
    ...(acct.targetBonusAmount !== undefined
      ? { targetBonusAmount: Math.max(0, Math.min(10000000, Number(acct.targetBonusAmount) || 0)) }
      : {}),
    ...(acct.monthlyBonuses && typeof acct.monthlyBonuses === 'object'
      ? { monthlyBonuses: acct.monthlyBonuses }
      : {}),
    ...(acct.monthlyCommissions && typeof acct.monthlyCommissions === 'object'
      ? { monthlyCommissions: acct.monthlyCommissions }
      : {}),
  };
  return base.e2ee?.enabled ? stripPrivateFields(base) : base;
}

export function getFallbackRoot(): RootState {
  return {
    cur: 'a1',
    accts: [
      {
        id: 'a1',
        name: 'My Account',
        days: {},
        money: [],
        sal: {},
        stories: [],
      },
    ],
  };
}

export function parseRootObject(parsed: unknown): RootState {
  const fallback = getFallbackRoot();
  if (!parsed || typeof parsed !== 'object') return fallback;
  const obj = parsed as Record<string, unknown>;
  if (Array.isArray(obj.accts) && obj.accts.length > 0) {
    let accts = obj.accts.map((a, i) =>
      normalizeAccount((a || {}) as Partial<Account>, `a${i + 1}`)
    );
    const curExists = accts.some((a) => a.id === obj.cur);
    const rawUserType = obj.userType;
    const userType: UserAccountType | undefined =
      rawUserType === 'staff' || rawUserType === 'shopkeeper'
        ? rawUserType
        : accts.length > 1
          ? 'shopkeeper'
          : undefined;

    let shops: LocalShop[] | undefined = Array.isArray(obj.shops)
      ? obj.shops
          .filter(
            (s): s is Record<string, unknown> =>
              Boolean(s) && typeof s === 'object'
          )
          .map((s, idx) => ({
            id: String(s.id || `shop_${idx + 1}`),
            name: String(s.name || 'My Workplace').trim() || 'My Workplace',
            ownerPhone: s.ownerPhone ? String(s.ownerPhone) : '',
            ownerAccountId: String(s.ownerAccountId || accts[0].id),
            ...(s.defaultSalaryRule && typeof s.defaultSalaryRule === 'object'
              ? {
                  defaultSalaryRule: sanitizeSalaryRule(
                    s.defaultSalaryRule,
                    NEW_INSTALL_DEFAULT_SALARY_RULE
                  ),
                }
              : {}),
          }))
      : undefined;

    let activeShopId =
      typeof obj.activeShopId === 'string' ? obj.activeShopId : undefined;

    if (userType === 'shopkeeper') {
      if (!shops || shops.length === 0) {
        const defaultShopId = 'shop_1';
        const firstOwner =
          accts.find((a) => a.roleLabel === 'owner') || accts[0];
        shops = [
          {
            id: defaultShopId,
            name: 'My Shop',
            ownerPhone: firstOwner.ph || '',
            ownerAccountId: firstOwner.id,
          },
        ];
        activeShopId = defaultShopId;
        accts = accts.map((a) => ({
          ...a,
          shopId: a.shopId || defaultShopId,
          roleLabel:
            a.roleLabel || (a.id === firstOwner.id ? 'owner' : 'staff'),
        }));
      } else {
        const validShopIds = new Set(shops.map((s) => s.id));
        if (!activeShopId || !validShopIds.has(activeShopId)) {
          activeShopId = shops[0].id;
        }
        accts = accts.map((a) => {
          const shopId =
            a.shopId && validShopIds.has(a.shopId) ? a.shopId : shops![0].id;
          const shopRef = shops!.find((s) => s.id === shopId);
          return {
            ...a,
            shopId,
            roleLabel:
              a.roleLabel ||
              (shopRef?.ownerAccountId === a.id ? 'owner' : 'staff'),
          };
        });
      }
    }

    const parsedDefaultRule =
      obj.defaultSalaryRule && typeof obj.defaultSalaryRule === 'object'
        ? sanitizeSalaryRule(obj.defaultSalaryRule, NEW_INSTALL_DEFAULT_SALARY_RULE)
        : undefined;

    return {
      cur: curExists ? String(obj.cur) : accts[0].id,
      accts,
      userType,
      activeShopId,
      shops,
      defaultSalaryRule: parsedDefaultRule,
    };
  }
  if (obj.days && typeof obj.days === 'object') {
    return {
      cur: 'a1',
      accts: [
        normalizeAccount({
          id: 'a1',
          name: 'My Account',
          days: obj.days as Account['days'],
          money: Array.isArray(obj.money) ? (obj.money as Account['money']) : [],
          sal: (obj.sal || {}) as Account['sal'],
        }),
      ],
    };
  }
  return fallback;
}

export function loadRoot(): RootState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getFallbackRoot();
    const parsed = JSON.parse(raw);
    if (parsed && parsed.v === 'E2EE_STORE_V1') {
      return getFallbackRoot();
    }
    return parseRootObject(parsed);
  } catch {
    return getFallbackRoot();
  }
}

export async function loadRootAsync(): Promise<RootState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getFallbackRoot();
    const parsed = await unsealRootFromStorage(raw);
    return parseRootObject(parsed);
  } catch {
    return getFallbackRoot();
  }
}

export function saveRoot(root: RootState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(root));
  } catch {
    // Storage quota exceeded or restricted
  }
}

export async function saveRootAsync(
  root: RootState,
  sessionMasterKeys: Record<string, Uint8Array>
): Promise<void> {
  try {
    const sealed = await sealRootForStorage(root, sessionMasterKeys);
    localStorage.setItem(STORAGE_KEY, sealed);
  } catch {
    // Storage quota exceeded or restricted
  }
}

export function getLiveStories(account: Account) {
  const now = Date.now();
  return (account.stories || []).filter((s) => now - s.ts < 86400000);
}

export function getRelativeTime(ts: number): string {
  const mins = Math.floor((Date.now() - ts) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

export function getAccountColorHue(index: number): number {
  return (index * 70 + 245) % 360;
}

export function isRegularMoneyEntry(m: Pick<MoneyEntry, 't'>): boolean {
  return m.t === 'adv' || m.t === 'pay';
}

export function isLoanEntry(m: Pick<MoneyEntry, 't'>): boolean {
  return m.t === 'loan_add' || m.t === 'loan_emi' || m.t === 'loan_repay';
}

export function getMoneyTypeLabel(t: MoneyEntryType): string {
  switch (t) {
    case 'adv':
      return 'Advance';
    case 'pay':
      return 'Payment';
    case 'loan_add':
      return 'Big Advance';
    case 'loan_emi':
      return 'Big Advance EMI';
    case 'loan_repay':
      return 'Big Advance Repay';
    default:
      return 'Transaction';
  }
}

export function getMoneySumForDate(
  account: Account,
  dateStr: string,
  type: 'adv' | 'pay'
): number {
  return account.money
    .filter((m) => m.d === dateStr && m.t === type)
    .reduce((sum, m) => sum + m.a, 0);
}

export function hasMoneyOnDate(account: Account, dateStr: string): boolean {
  return account.money.some((m) => m.d === dateStr && isRegularMoneyEntry(m));
}

export function getMoneyEntryNote(account: Account, entry: MoneyEntry): string {
  const direct = (entry.n || '').trim();
  if (direct) return direct;
  if (entry.d && isRegularMoneyEntry(entry)) {
    const hasOtherType = account.money.some(
      (m) => m.d === entry.d && isRegularMoneyEntry(m) && m.t !== entry.t
    );
    if (!hasOtherType) {
      const dayNote = (
        account.days?.[entry.d]?.n ||
        account.selfDays?.[entry.d]?.n ||
        ''
      ).trim();
      if (dayNote) return dayNote;
    }
  }
  return '';
}

export function getMoneyNotesForDate(
  account: Account,
  dateStr: string
): string {
  const seen = new Set<string>();
  const notes: string[] = [];
  for (const m of account.money) {
    if (m.d === dateStr && isRegularMoneyEntry(m)) {
      const n = (m.n || '').trim();
      if (n && !seen.has(n)) {
        seen.add(n);
        notes.push(n);
      }
    }
  }
  return notes.join(', ');
}

export function getMoneyNotesForDateByType(
  account: Account,
  dateStr: string,
  type: 'adv' | 'pay'
): string {
  const seen = new Set<string>();
  const notes: string[] = [];
  for (const m of account.money) {
    if (m.d === dateStr && m.t === type) {
      const n = (m.n || '').trim();
      if (n && !seen.has(n)) {
        seen.add(n);
        notes.push(n);
      }
    }
  }
  return notes.join(', ');
}

export function composeMoneyNote(takenFrom: string, reason: string): string {
  const from = takenFrom.trim();
  const why = reason.trim();
  if (from && why) return `From: ${from} · Note: ${why}`;
  if (from) return `From: ${from}`;
  if (why) return `Note: ${why}`;
  return '';
}

export function parseMoneyNote(raw: string): {
  takenFrom: string;
  reason: string;
  isStructured: boolean;
} {
  const text = (raw || '').trim();
  if (!text) return { takenFrom: '', reason: '', isStructured: false };

  const bothMatch = /^(?:From|किनसे):\s*(.+?)\s*·\s*(?:Note|Reason|क्यों):\s*(.+)$/i.exec(
    text
  );
  if (bothMatch) {
    return {
      takenFrom: bothMatch[1].trim(),
      reason: bothMatch[2].trim(),
      isStructured: true,
    };
  }
  const fromOnly = /^(?:From|किनसे):\s*(.+)$/i.exec(text);
  if (fromOnly) {
    return {
      takenFrom: fromOnly[1].trim(),
      reason: '',
      isStructured: true,
    };
  }
  const whyOnly = /^(?:Note|Reason|क्यों):\s*(.+)$/i.exec(text);
  if (whyOnly) {
    return {
      takenFrom: '',
      reason: whyOnly[1].trim(),
      isStructured: true,
    };
  }
  return { takenFrom: '', reason: text, isStructured: false };
}

export const SAL_RULE_BASIS_KEY = '__rule_basis';
export const SAL_RULE_DAYS_KEY = '__rule_days';
export const SAL_RULE_RATE_KEY = '__rule_rate';
export const SAL_RULE_SUN_PAID_KEY = '__rule_sun_paid';
export const SAL_RULE_HOL_PAID_KEY = '__rule_hol_paid';
export const SAL_RULE_DEDUCT_MODE_KEY = '__rule_deduct_mode';
export const SAL_LOAN_DEFAULT_EMI_KEY = '__loan_default_emi';

export interface LoanSummary {
  entries: MoneyEntry[];
  totalLoanAdded: number;
  totalEmiPaid: number;
  totalCashRepaid: number;
  totalRepaid: number;
  remaining: number;
  pct: number;
  monthEmiEntries: MoneyEntry[];
  monthEmiTotal: number;
}

export function getAccountDefaultLoanEmi(account: Account): number {
  const raw = account.sal?.[SAL_LOAN_DEFAULT_EMI_KEY];
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Math.round(raw);
  }
  return 2000;
}

export function calculateLoanSummary(
  account: Account,
  ymKey?: string
): LoanSummary {
  const entries = (account.money || []).filter((m) => isLoanEntry(m));
  let totalLoanAdded = 0;
  let totalEmiPaid = 0;
  let totalCashRepaid = 0;
  const monthEmiEntries: MoneyEntry[] = [];
  let monthEmiTotal = 0;

  for (const m of entries) {
    const amt = Number(m.a) || 0;
    if (m.t === 'loan_add') {
      totalLoanAdded += amt;
    } else if (m.t === 'loan_emi') {
      totalEmiPaid += amt;
      const entryYm = m.ym || (m.d ? m.d.slice(0, 7) : '');
      if (ymKey && entryYm === ymKey) {
        monthEmiEntries.push(m);
        monthEmiTotal += amt;
      }
    } else if (m.t === 'loan_repay') {
      totalCashRepaid += amt;
    }
  }

  const totalRepaid = totalEmiPaid + totalCashRepaid;
  const remaining = Math.max(0, totalLoanAdded - totalRepaid);
  const pct =
    totalLoanAdded > 0
      ? Math.min(100, Math.round((totalRepaid / totalLoanAdded) * 100))
      : 0;

  return {
    entries,
    totalLoanAdded,
    totalEmiPaid,
    totalCashRepaid,
    totalRepaid,
    remaining,
    pct,
    monthEmiEntries,
    monthEmiTotal,
  };
}

export const DEFAULT_SALARY_RULE_STORAGE_KEY =
  'meri_hazri_default_salary_rule_v1';

export const SALARY_RULE_MIGRATION_26_KEY =
  'meri_hazri_salary_rule_migrated_26_v2';

export function buildFixedDaysSalaryRule(
  rawDays: number,
  sundayPaidOverride?: boolean
): SalaryRule {
  const days = Math.max(1, Math.min(31, Math.round(rawDays)));
  const isFullMonthStyle = days >= 28;
  return {
    basis: 'custom_days',
    customDays: days,
    sundayPaid:
      typeof sundayPaidOverride === 'boolean'
        ? sundayPaidOverride
        : isFullMonthStyle,
    holidayPaid: true,
    deductAbsentOnly: true,
  };
}

export const DEFAULT_26_SALARY_RULE: SalaryRule = buildFixedDaysSalaryRule(26);

export const NEW_INSTALL_DEFAULT_SALARY_RULE: SalaryRule =
  DEFAULT_26_SALARY_RULE;

export const LEGACY_DEFAULT_SALARY_RULE: SalaryRule = DEFAULT_26_SALARY_RULE;

export function isLegacyDefaultRuleFor26Migration(
  rule?: SalaryRule | null
): boolean {
  if (!rule) return true;
  const clean = sanitizeSalaryRule(rule, DEFAULT_26_SALARY_RULE);
  if (clean.basis === 'working_days') return true;
  if (clean.basis === 'custom_days' && !clean.customDailyRate) {
    if (clean.customDays === 25) return true;
    if (clean.customDays === 26 && !clean.deductAbsentOnly) return true;
  }
  return false;
}

export function isLegacySalMapFor26Migration(
  sal?: Record<string, number>
): boolean {
  if (!sal) return false;
  const code = sal[SAL_RULE_BASIS_KEY];
  if (code === 0) return true;
  if (code === 3 && !sal[SAL_RULE_RATE_KEY]) {
    if (sal[SAL_RULE_DAYS_KEY] === 25) return true;
    if (sal[SAL_RULE_DAYS_KEY] === 26 && sal[SAL_RULE_DEDUCT_MODE_KEY] !== 1) {
      return true;
    }
  }
  return false;
}

export const FRESH_START_MIN_YM = '2026-11';
export const FRESH_START_MIN_DATE = '2026-11-01';

export function hasRecordsBeforeFreshStart(
  account: Account,
  minYm = FRESH_START_MIN_YM
): boolean {
  const minDate = `${minYm}-01`;
  if (
    Object.keys(account.days || {}).some(
      (k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && k < minDate
    )
  ) {
    return true;
  }
  if (
    Object.keys(account.selfDays || {}).some(
      (k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && k < minDate
    )
  ) {
    return true;
  }
  if (
    (account.money || []).some((m) => {
      const ym = m.t === 'loan_emi' && m.ym ? m.ym : (m.d || '').slice(0, 7);
      return /^\d{4}-\d{2}$/.test(ym) && ym < minYm;
    })
  ) {
    return true;
  }
  if (
    (account.selfMoney || []).some((m) => {
      const ym = m.t === 'loan_emi' && m.ym ? m.ym : (m.d || '').slice(0, 7);
      return /^\d{4}-\d{2}$/.test(ym) && ym < minYm;
    })
  ) {
    return true;
  }
  if (
    Object.keys(account.sal || {}).some(
      (k) => /^\d{4}-\d{2}$/.test(k) && k < minYm
    )
  ) {
    return true;
  }
  if (
    Object.keys(account.selfSal || {}).some(
      (k) => /^\d{4}-\d{2}$/.test(k) && k < minYm
    )
  ) {
    return true;
  }
  return false;
}

export function pruneDaysBeforeDate(
  days: Account['days'] | undefined,
  minDate = FRESH_START_MIN_DATE
): Account['days'] {
  const next: Account['days'] = {};
  if (!days) return next;
  for (const [k, v] of Object.entries(days)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && k < minDate) continue;
    next[k] = v;
  }
  return next;
}

export function pruneMoneyBeforeYM(
  money: MoneyEntry[] | undefined,
  minYm = FRESH_START_MIN_YM
): MoneyEntry[] {
  if (!Array.isArray(money)) return [];
  return money.filter((m) => {
    const ym = m.t === 'loan_emi' && m.ym ? m.ym : (m.d || '').slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(ym) && ym < minYm) return false;
    return true;
  });
}

export function pruneSalBeforeYM(
  sal: Record<string, number> | undefined,
  minYm = FRESH_START_MIN_YM
): Record<string, number> {
  const next: Record<string, number> = {};
  if (!sal) return next;
  for (const [k, v] of Object.entries(sal)) {
    if (/^\d{4}-\d{2}$/.test(k) && k < minYm) continue;
    next[k] = v;
  }
  return next;
}

export function sanitizeSalaryRule(
  raw: unknown,
  fallback: SalaryRule = NEW_INSTALL_DEFAULT_SALARY_RULE
): SalaryRule {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback };
  }
  const r = raw as Partial<SalaryRule>;
  if (r.basis === 'working_days') {
    return { basis: 'working_days' };
  }
  if (r.basis === 'calendar_days') {
    return {
      basis: 'calendar_days',
      sundayPaid: r.sundayPaid !== false,
      deductAbsentOnly: r.deductAbsentOnly !== false,
    };
  }
  if (r.basis === 'custom_days') {
    const validDays =
      typeof r.customDays === 'number' &&
      Number.isFinite(r.customDays) &&
      r.customDays >= 1 &&
      r.customDays <= 31
        ? Math.round(r.customDays)
        : undefined;
    const validRate =
      typeof r.customDailyRate === 'number' &&
      Number.isFinite(r.customDailyRate) &&
      r.customDailyRate > 0
        ? r.customDailyRate
        : undefined;
    if (validDays || validRate) {
      return {
        basis: 'custom_days',
        customDays: validRate ? undefined : validDays,
        customDailyRate: validRate,
        sundayPaid: Boolean(r.sundayPaid),
        holidayPaid: r.holidayPaid !== false,
        deductAbsentOnly: Boolean(r.deductAbsentOnly),
      };
    }
  }
  return { ...fallback };
}

export function initOrLoadDefaultSalaryRule(
  existingRootRule?: SalaryRule
): SalaryRule {
  try {
    const alreadyMigrated =
      localStorage.getItem(SALARY_RULE_MIGRATION_26_KEY) === '1';
    const raw = localStorage.getItem(DEFAULT_SALARY_RULE_STORAGE_KEY);
    if (raw) {
      const parsed = sanitizeSalaryRule(
        JSON.parse(raw),
        DEFAULT_26_SALARY_RULE
      );
      if (!alreadyMigrated) {
        localStorage.setItem(SALARY_RULE_MIGRATION_26_KEY, '1');
        if (isLegacyDefaultRuleFor26Migration(parsed)) {
          return saveDefaultSalaryRule(DEFAULT_26_SALARY_RULE);
        }
      }
      return parsed;
    }
    if (!alreadyMigrated) {
      localStorage.setItem(SALARY_RULE_MIGRATION_26_KEY, '1');
    }
    if (
      existingRootRule &&
      !isLegacyDefaultRuleFor26Migration(existingRootRule)
    ) {
      return saveDefaultSalaryRule(existingRootRule);
    }
    return saveDefaultSalaryRule(DEFAULT_26_SALARY_RULE);
  } catch {
    if (
      existingRootRule &&
      !isLegacyDefaultRuleFor26Migration(existingRootRule)
    ) {
      return sanitizeSalaryRule(existingRootRule, DEFAULT_26_SALARY_RULE);
    }
    return { ...DEFAULT_26_SALARY_RULE };
  }
}

export function loadDefaultSalaryRule(): SalaryRule {
  return initOrLoadDefaultSalaryRule();
}

export function saveDefaultSalaryRule(rule: SalaryRule): SalaryRule {
  const clean = sanitizeSalaryRule(rule, NEW_INSTALL_DEFAULT_SALARY_RULE);
  try {
    localStorage.setItem(
      DEFAULT_SALARY_RULE_STORAGE_KEY,
      JSON.stringify(clean)
    );
  } catch {
    // ignore storage quota / private mode
  }
  return clean;
}

export function areSalaryRulesEqual(a: SalaryRule, b: SalaryRule): boolean {
  const ca = sanitizeSalaryRule(a);
  const cb = sanitizeSalaryRule(b);
  if (ca.basis !== cb.basis) return false;
  if (ca.basis === 'working_days') return true;
  if (ca.basis === 'calendar_days') {
    return (
      (ca.sundayPaid !== false) === (cb.sundayPaid !== false) &&
      (ca.deductAbsentOnly !== false) === (cb.deductAbsentOnly !== false)
    );
  }
  return (
    (ca.customDays ?? 0) === (cb.customDays ?? 0) &&
    (ca.customDailyRate ?? 0) === (cb.customDailyRate ?? 0) &&
    Boolean(ca.sundayPaid) === Boolean(cb.sundayPaid) &&
    (ca.holidayPaid !== false) === (cb.holidayPaid !== false) &&
    Boolean(ca.deductAbsentOnly) === Boolean(cb.deductAbsentOnly)
  );
}

export function formatSalaryRuleLabel(
  rule: SalaryRule,
  totalWorkingDays?: number,
  daysInMonth?: number
): string {
  const clean = sanitizeSalaryRule(rule);
  if (clean.basis === 'working_days') {
    return totalWorkingDays
      ? `Working Days (÷${totalWorkingDays}d · Sun Off)`
      : 'Working Days (Sun Off)';
  }
  if (clean.basis === 'calendar_days') {
    const sunTag = clean.sundayPaid === false ? ' · Sun Unpaid' : ' · Sun Paid';
    return daysInMonth
      ? `Month Days (÷${daysInMonth}d${sunTag})`
      : `Month Days (28–31${sunTag})`;
  }
  if (clean.customDailyRate && clean.customDailyRate > 0) {
    return `Daily Rate (${formatRs(clean.customDailyRate)}/day${clean.sundayPaid ? ' · Sun Paid' : ''})`;
  }
  if (clean.customDays) {
    const sunTag = clean.sundayPaid ? ' · Sun Paid' : ' · Sun Unpaid';
    return `Fixed ${clean.customDays} Days (÷${clean.customDays}${sunTag})`;
  }
  return 'Fixed 26 Days (÷26 · Sun Unpaid)';
}

export function getAccountSalaryRule(
  account: Account,
  fallbackRule?: SalaryRule
): SalaryRule {
  const code = account.sal?.[SAL_RULE_BASIS_KEY];
  const rawDays = account.sal?.[SAL_RULE_DAYS_KEY];
  const rawRate = account.sal?.[SAL_RULE_RATE_KEY];
  const validCustomDays =
    typeof rawDays === 'number' &&
    Number.isFinite(rawDays) &&
    rawDays >= 1 &&
    rawDays <= 31
      ? Math.round(rawDays)
      : undefined;
  const validCustomRate =
    typeof rawRate === 'number' && Number.isFinite(rawRate) && rawRate > 0
      ? rawRate
      : undefined;

  if (code === 0) return { basis: 'working_days' };
  if (code === 1 || code === 2) {
    return {
      basis: 'calendar_days',
      sundayPaid: account.sal?.[SAL_RULE_SUN_PAID_KEY] !== 0,
      deductAbsentOnly: account.sal?.[SAL_RULE_DEDUCT_MODE_KEY] !== 0,
    };
  }
  if (code === 3 && (validCustomDays || validCustomRate)) {
    return {
      basis: 'custom_days',
      customDays: validCustomDays,
      customDailyRate: validCustomRate,
      sundayPaid: account.sal?.[SAL_RULE_SUN_PAID_KEY] === 1,
      holidayPaid: account.sal?.[SAL_RULE_HOL_PAID_KEY] !== 0,
      deductAbsentOnly: account.sal?.[SAL_RULE_DEDUCT_MODE_KEY] === 1,
    };
  }
  return fallbackRule
    ? sanitizeSalaryRule(fallbackRule, NEW_INSTALL_DEFAULT_SALARY_RULE)
    : loadDefaultSalaryRule();
}

export function applySalaryRuleToSalMap(
  sal: Record<string, number>,
  rule: SalaryRule
): Record<string, number> {
  const next: Record<string, number> = { ...sal };
  const basisCode =
    rule.basis === 'calendar_days'
      ? 1
      : rule.basis === 'custom_days'
        ? 3
        : 0;
  next[SAL_RULE_BASIS_KEY] = basisCode;

  if (rule.basis === 'custom_days') {
    if (rule.customDailyRate && rule.customDailyRate > 0) {
      next[SAL_RULE_RATE_KEY] = rule.customDailyRate;
      delete next[SAL_RULE_DAYS_KEY];
    } else if (rule.customDays && rule.customDays >= 1) {
      next[SAL_RULE_DAYS_KEY] = Math.max(
        1,
        Math.min(31, Math.round(rule.customDays))
      );
      delete next[SAL_RULE_RATE_KEY];
    }
    next[SAL_RULE_SUN_PAID_KEY] = rule.sundayPaid ? 1 : 0;
    next[SAL_RULE_HOL_PAID_KEY] = rule.holidayPaid === false ? 0 : 1;
    next[SAL_RULE_DEDUCT_MODE_KEY] = rule.deductAbsentOnly ? 1 : 0;
  } else if (rule.basis === 'calendar_days') {
    delete next[SAL_RULE_DAYS_KEY];
    delete next[SAL_RULE_RATE_KEY];
    next[SAL_RULE_SUN_PAID_KEY] = rule.sundayPaid === false ? 0 : 1;
    delete next[SAL_RULE_HOL_PAID_KEY];
    next[SAL_RULE_DEDUCT_MODE_KEY] = rule.deductAbsentOnly === false ? 0 : 1;
  } else {
    delete next[SAL_RULE_DAYS_KEY];
    delete next[SAL_RULE_RATE_KEY];
    delete next[SAL_RULE_SUN_PAID_KEY];
    delete next[SAL_RULE_HOL_PAID_KEY];
    delete next[SAL_RULE_DEDUCT_MODE_KEY];
  }
  return next;
}

export function applyStaffSalaryInputToSalMap(
  existingSal: Record<string, number> | undefined,
  salaryType: 'monthly' | 'daily',
  amount: number,
  ymKey: string,
  fallbackRule: SalaryRule
): Record<string, number> {
  const cleanAmt = Math.max(0, Math.round(Number(amount) || 0));
  const baseSal: Record<string, number> = { ...(existingSal || {}) };
  if (cleanAmt <= 0) {
    return baseSal;
  }

  if (salaryType === 'daily') {
    const dailyRule: SalaryRule = {
      basis: 'custom_days',
      customDailyRate: cleanAmt,
      sundayPaid: false,
      holidayPaid: false,
      deductAbsentOnly: false,
    };
    return applySalaryRuleToSalMap(baseSal, dailyRule);
  }

  // Monthly salary: ensure any prior custom daily rate is cleared back to a monthly rule
  const hasDailyRate =
    baseSal[SAL_RULE_BASIS_KEY] === 3 &&
    typeof baseSal[SAL_RULE_RATE_KEY] === 'number' &&
    baseSal[SAL_RULE_RATE_KEY] > 0;

  const monthlyRule: SalaryRule =
    fallbackRule.basis === 'custom_days' && fallbackRule.customDailyRate
      ? { basis: 'working_days' }
      : fallbackRule;

  const next = hasDailyRate
    ? applySalaryRuleToSalMap(baseSal, monthlyRule)
    : baseSal[SAL_RULE_BASIS_KEY] === undefined
      ? applySalaryRuleToSalMap(baseSal, monthlyRule)
      : { ...baseSal };

  next[ymKey] = cleanAmt;
  return next;
}

export function readStaffSalaryInputFromSalMap(
  sal: Record<string, number> | undefined,
  ymKey: string
): { salaryType: 'monthly' | 'daily'; amount: number } {
  const map = sal || {};
  if (
    map[SAL_RULE_BASIS_KEY] === 3 &&
    typeof map[SAL_RULE_RATE_KEY] === 'number' &&
    Number.isFinite(map[SAL_RULE_RATE_KEY]) &&
    map[SAL_RULE_RATE_KEY] > 0
  ) {
    return { salaryType: 'daily', amount: Math.round(map[SAL_RULE_RATE_KEY]) };
  }

  const exact = Number(map[ymKey]);
  if (Number.isFinite(exact) && exact > 0) {
    return { salaryType: 'monthly', amount: Math.round(exact) };
  }

  const ymEntries = Object.entries(map)
    .filter(([k, v]) => /^\d{4}-\d{2}$/.test(k) && Number(v) > 0)
    .sort(([a], [b]) => b.localeCompare(a));

  if (ymEntries.length > 0) {
    return { salaryType: 'monthly', amount: Math.round(Number(ymEntries[0][1])) };
  }

  return { salaryType: 'monthly', amount: 0 };
}

export interface CarryForwardMonthItem {
  ymKey: string;
  year: number;
  monthIndex: number;
  salary: number;
  payableDays: number;
  grossEarned: number;
  totalAdvance: number;
  totalLoanEmi: number;
  totalPayment: number;
  monthNet: number;
  runningBalance: number;
  counts: Record<Exclude<AttendanceStatus, ''>, number>;
}

export interface MonthCalculation {
  counts: Record<Exclude<AttendanceStatus, ''>, number>;
  daysInMonth: number;
  totalWorkingDays: number;
  workingDaysUpToDate: number;
  divisorDays: number;
  baseDaysUpToDate: number;
  salaryBasis: SalaryBasis;
  salaryRule: SalaryRule;
  unmarkedDays: number;
  payableDays: number;
  salary: number;
  perDayRate: number;
  grossEarned: number;
  totalAdvance: number;
  totalPayment: number;
  totalLoanEmi: number;
  loanRemaining: number;
  loanTotalAdded: number;
  loanTotalRepaid: number;
  openingBalance: number;
  carryForwardBreakdown: CarryForwardMonthItem[];
  monthNet: number;
  netBalance: number;
  lastKnownSalary: number;
  monthMoney: Account['money'];
  monthLoanEmiEntries: Account['money'];
  todayExcludedUnmarked: boolean;
}

function calculateSingleMonthRaw(
  account: Account,
  year: number,
  monthIndex: number,
  upToDate: string,
  defaultSalaryRule?: SalaryRule,
  effectiveToday?: string
) {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const ymKey = makeYearMonthKey(year, monthIndex);
  const monthEndKey = makeDateKey(year, monthIndex, daysInMonth);
  const rule = getAccountSalaryRule(account, defaultSalaryRule);
  const salaryBasis = rule.basis;

  const counts: Record<Exclude<AttendanceStatus, ''>, number> = {
    P: 0,
    A: 0,
    L: 0,
    H: 0,
    O: 0,
  };

  let totalWorkingDays = 0;
  let workingDaysUpToDate = 0;
  let calendarDaysUpToDate = 0;
  let sundayOffUpToDate = 0;
  let sundayExplicitWorkDays = 0;
  let nonSunHolidayUpToDate = 0;
  let todayExcludedUnmarked = false;

  const isRuleSundayPaid =
    salaryBasis === 'working_days'
      ? false
      : salaryBasis === 'calendar_days'
        ? rule.sundayPaid !== false
        : Boolean(rule.sundayPaid);

  for (let d = 1; d <= daysInMonth; d++) {
    const k = makeDateKey(year, monthIndex, d);
    const dw = new Date(year, monthIndex, d).getDay();
    const explicitStatus = account.days[k]?.s || '';
    const s = getEffectiveStatus(account, k, dw);
    if (dw !== 0) {
      totalWorkingDays++;
    }
    if (k <= upToDate) {
      // Do not count future dates unless attendance is explicitly marked
      if (effectiveToday && k > effectiveToday && !explicitStatus) {
        continue;
      }
      // Do not count today in salary days until today's attendance is marked
      if (effectiveToday && k === effectiveToday && !s) {
        todayExcludedUnmarked = true;
        continue;
      }

      if (dw !== 0) {
        workingDaysUpToDate++;
      }
      calendarDaysUpToDate++;
      if (dw === 0 && s === 'O') sundayOffUpToDate++;
      if (dw !== 0 && s === 'O') nonSunHolidayUpToDate++;

      if (!isRuleSundayPaid && dw === 0) {
        // Sunday is NOT a paid off day: only count if staff explicitly worked (P or H)
        if (explicitStatus === 'P' || explicitStatus === 'H') {
          counts[explicitStatus]++;
          sundayExplicitWorkDays++;
        }
      } else if (s) {
        counts[s]++;
      }
    }
  }

  const monthMoney = account.money
    .filter((x) => isRegularMoneyEntry(x) && x.d.slice(0, 7) === ymKey)
    .sort((a, b) => (a.d < b.d ? 1 : -1));

  let totalAdvance = 0;
  let totalPayment = 0;
  for (const m of monthMoney) {
    if (m.d > upToDate) continue;
    if (m.t === 'adv') totalAdvance += m.a;
    else if (m.t === 'pay') totalPayment += m.a;
  }

  const monthLoanEmiEntries = account.money
    .filter((x) => {
      if (x.t !== 'loan_emi') return false;
      if (x.ym) return x.ym === ymKey;
      return x.d.slice(0, 7) === ymKey && x.d <= upToDate;
    })
    .sort((a, b) => (a.id < b.id ? 1 : -1));

  const totalLoanEmi = monthLoanEmiEntries.reduce(
    (sum, m) => sum + (Number(m.a) || 0),
    0
  );

  const salary = account.sal[ymKey] || 0;

  let divisorDays = totalWorkingDays;
  let baseDaysUpToDate = workingDaysUpToDate;
  let unmarkedDays = 0;
  let payableDays = 0;
  let perDayRate = 0;

  if (salaryBasis === 'working_days') {
    divisorDays = totalWorkingDays;
    baseDaysUpToDate = workingDaysUpToDate + sundayExplicitWorkDays;
    payableDays = counts.P + counts.O + counts.H * 0.5;
    unmarkedDays = Math.max(
      0,
      baseDaysUpToDate -
        counts.P -
        counts.A -
        counts.L -
        counts.H -
        counts.O
    );
    perDayRate = salary && divisorDays ? salary / divisorDays : 0;
  } else if (salaryBasis === 'calendar_days') {
    divisorDays = daysInMonth;
    const deductAbsentOnly = rule.deductAbsentOnly !== false;
    baseDaysUpToDate = isRuleSundayPaid
      ? calendarDaysUpToDate
      : workingDaysUpToDate + sundayExplicitWorkDays;
    if (deductAbsentOnly) {
      unmarkedDays = 0;
      payableDays = Math.max(
        0,
        baseDaysUpToDate - (counts.A + counts.L + counts.H * 0.5)
      );
    } else {
      const paidHolidays =
        (isRuleSundayPaid ? sundayOffUpToDate : 0) + nonSunHolidayUpToDate;
      payableDays = counts.P + counts.H * 0.5 + paidHolidays;
      unmarkedDays = Math.max(
        0,
        baseDaysUpToDate -
          counts.P -
          counts.A -
          counts.L -
          counts.H -
          counts.O
      );
    }
    perDayRate = salary && divisorDays ? salary / divisorDays : 0;
  } else {
    // Custom user-configured rule
    const sundayPaid = Boolean(rule.sundayPaid);
    const holidayPaid = rule.holidayPaid !== false;
    const deductAbsentOnly = Boolean(rule.deductAbsentOnly);

    if (rule.customDailyRate && rule.customDailyRate > 0) {
      perDayRate = rule.customDailyRate;
      divisorDays = sundayPaid ? daysInMonth : totalWorkingDays;
      baseDaysUpToDate = sundayPaid
        ? calendarDaysUpToDate
        : workingDaysUpToDate + sundayExplicitWorkDays;
    } else {
      const custom = Math.max(1, Math.min(31, Math.round(rule.customDays || daysInMonth)));
      divisorDays = custom;
      const rawBase = sundayPaid
        ? calendarDaysUpToDate
        : workingDaysUpToDate + sundayExplicitWorkDays;
      const lastDayDow = new Date(year, monthIndex, daysInMonth).getDay();
      const isMonthEndReached =
        !effectiveToday ||
        monthEndKey < effectiveToday ||
        (monthEndKey === effectiveToday &&
          Boolean(getEffectiveStatus(account, monthEndKey, lastDayDow)));
      baseDaysUpToDate = deductAbsentOnly
        ? sundayPaid && upToDate >= monthEndKey && isMonthEndReached
          ? custom
          : Math.min(rawBase, custom)
        : rawBase;
      perDayRate = salary && divisorDays ? salary / divisorDays : 0;
    }

    if (deductAbsentOnly) {
      unmarkedDays = 0;
      const holidayDeduct = holidayPaid ? 0 : nonSunHolidayUpToDate;
      payableDays = Math.max(
        0,
        baseDaysUpToDate - (counts.A + counts.L + counts.H * 0.5 + holidayDeduct)
      );
    } else {
      const paidHolidays =
        (sundayPaid ? sundayOffUpToDate : 0) +
        (holidayPaid ? nonSunHolidayUpToDate : 0);
      payableDays = counts.P + counts.H * 0.5 + paidHolidays;
      unmarkedDays = Math.max(
        0,
        baseDaysUpToDate -
          counts.P -
          counts.A -
          counts.L -
          counts.H -
          counts.O
      );
    }
  }

  const grossEarned = perDayRate * payableDays;
  const monthNet = grossEarned - totalAdvance - totalPayment - totalLoanEmi;

  return {
    counts,
    daysInMonth,
    totalWorkingDays,
    workingDaysUpToDate,
    divisorDays,
    baseDaysUpToDate,
    salaryBasis,
    salaryRule: rule,
    unmarkedDays,
    payableDays,
    salary,
    perDayRate,
    grossEarned,
    totalAdvance,
    totalPayment,
    totalLoanEmi,
    monthNet,
    monthMoney,
    monthLoanEmiEntries,
    todayExcludedUnmarked,
  };
}

export function calculateMonthSummary(
  account: Account,
  year: number,
  monthIndex: number,
  upToDate: string,
  todayKey?: string,
  defaultSalaryRule?: SalaryRule
): MonthCalculation {
  const targetYM = makeYearMonthKey(year, monthIndex);
  const effectiveToday =
    todayKey ||
    (() => {
      const n = new Date();
      return makeDateKey(n.getFullYear(), n.getMonth(), n.getDate());
    })();

  const activePriorYMSet = new Set<string>();
  for (const k of Object.keys(account.days)) {
    const ym = k.slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(ym) && ym >= FRESH_START_MIN_YM && ym < targetYM) {
      activePriorYMSet.add(ym);
    }
  }
  for (const m of account.money) {
    if (m.t === 'loan_add' || m.t === 'loan_repay') continue;
    const ym = m.t === 'loan_emi' && m.ym ? m.ym : m.d.slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(ym) && ym >= FRESH_START_MIN_YM && ym < targetYM) {
      activePriorYMSet.add(ym);
    }
  }
  for (const [ym, val] of Object.entries(account.sal)) {
    if (
      /^\d{4}-\d{2}$/.test(ym) &&
      ym >= FRESH_START_MIN_YM &&
      ym < targetYM &&
      val > 0
    ) {
      activePriorYMSet.add(ym);
    }
  }

  const priorYMs = Array.from(activePriorYMSet).sort();
  let openingBalance = 0;
  let lastKnownSalary = 0;
  const carryForwardBreakdown: CarryForwardMonthItem[] = [];

  for (const ym of priorYMs) {
    const [pyStr, pmStr] = ym.split('-');
    const py = Number(pyStr);
    const pm = Number(pmStr) - 1;
    if (!Number.isFinite(py) || !Number.isFinite(pm)) continue;

    const prevDays = new Date(py, pm + 1, 0).getDate();
    const prevStart = makeDateKey(py, pm, 1);
    const prevEnd = makeDateKey(py, pm, prevDays);
    const prevUpTo =
      prevEnd <= effectiveToday
        ? prevEnd
        : prevStart <= effectiveToday
          ? effectiveToday
          : prevEnd;

    const rawPrev = calculateSingleMonthRaw(
      account,
      py,
      pm,
      prevUpTo,
      defaultSalaryRule,
      effectiveToday
    );
    openingBalance += rawPrev.monthNet;
    if (rawPrev.salary > 0) lastKnownSalary = rawPrev.salary;

    const hasFinancialActivity =
      Math.round(rawPrev.grossEarned) !== 0 ||
      Math.round(rawPrev.totalAdvance) !== 0 ||
      Math.round(rawPrev.totalLoanEmi) !== 0 ||
      Math.round(rawPrev.totalPayment) !== 0 ||
      Math.round(rawPrev.monthNet) !== 0;

    if (hasFinancialActivity) {
      carryForwardBreakdown.push({
        ymKey: ym,
        year: py,
        monthIndex: pm,
        salary: rawPrev.salary,
        payableDays: rawPrev.payableDays,
        grossEarned: rawPrev.grossEarned,
        totalAdvance: rawPrev.totalAdvance,
        totalLoanEmi: rawPrev.totalLoanEmi,
        totalPayment: rawPrev.totalPayment,
        monthNet: rawPrev.monthNet,
        runningBalance: openingBalance,
        counts: rawPrev.counts,
      });
    }
  }

  const current = calculateSingleMonthRaw(
    account,
    year,
    monthIndex,
    upToDate,
    defaultSalaryRule,
    effectiveToday
  );
  const netBalance = openingBalance + current.monthNet;
  const loanSummary = calculateLoanSummary(account, targetYM);

  return {
    ...current,
    loanRemaining: loanSummary.remaining,
    loanTotalAdded: loanSummary.totalLoanAdded,
    loanTotalRepaid: loanSummary.totalRepaid,
    openingBalance,
    carryForwardBreakdown,
    netBalance,
    lastKnownSalary,
  };
}

export function resizeSquareAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const m = Math.min(img.width, img.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(
          img,
          (img.width - m) / 2,
          (img.height - m) / 2,
          m,
          m,
          0,
          0,
          size,
          size
        );
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function resizeStoryImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const w = Math.min(360, img.width);
        const h = Math.round((img.height * w) / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.65));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function resizeStoryPhotoBlob(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const w = Math.min(1080, img.width);
        const h = Math.round((img.height * w) / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error('Blob creation failed'));
          },
          'image/jpeg',
          0.85
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function buildLedgerStatementText(
  account: Account,
  year: number,
  monthIndex: number,
  upToDate: string,
  todayKey: string,
  scope: 'month' | 'all'
): string {
  const lines: string[] = [];
  lines.push(`*${account.name} — Payroll & Account Statement*`);
  if (account.ph) lines.push(`Phone: ${account.ph}`);

  if (scope === 'month') {
    const calc = calculateMonthSummary(
      account,
      year,
      monthIndex,
      upToDate,
      todayKey
    );
    lines.push(
      `Period: ${MONTH_NAMES[monthIndex]} ${year} (Up to ${formatDisplayDate(upToDate)})`
    );
    lines.push('------------------------');
    lines.push(
      `Attendance: Present ${calc.counts.P} | Absent ${calc.counts.A} | Leave ${calc.counts.L} | Half ${calc.counts.H} | Holiday ${calc.counts.O}`
    );

    if (Math.round(calc.openingBalance) !== 0) {
      lines.push(
        `Opening Balance (Carry Forward): ${
          calc.openingBalance > 0
            ? `+ ${formatRs(calc.openingBalance)}`
            : `− ${formatRs(Math.abs(calc.openingBalance))}`
        }`
      );
    }

    if (calc.salary > 0) {
      lines.push(`Monthly Salary: ${formatRs(calc.salary)}`);
      lines.push(
        `Gross Earnings (${calc.payableDays} days): ${formatRs(calc.grossEarned)}`
      );
    }

    lines.push(`Advance Taken: − ${formatRs(calc.totalAdvance)}`);
    if (calc.totalLoanEmi > 0) {
      lines.push(`Big Advance EMI Deduction: − ${formatRs(calc.totalLoanEmi)}`);
    }
    lines.push(`Payment Received: − ${formatRs(calc.totalPayment)}`);
    lines.push(`*Net Payable Balance: ${formatRs(calc.netBalance)}*`);
    if (calc.loanTotalAdded > 0) {
      lines.push(
        `Big Advance Balance: ${formatRs(calc.loanRemaining)} (Total ${formatRs(calc.loanTotalAdded)} · Repaid ${formatRs(calc.loanTotalRepaid)})`
      );
    }

    const visibleMoney = [
      ...calc.monthMoney.filter((m) => m.d <= upToDate),
      ...calc.monthLoanEmiEntries,
    ].sort((a, b) => (a.d > b.d ? 1 : -1));

    lines.push('');
    lines.push('*Transactions (Advance / Payment / EMI):*');
    if (visibleMoney.length === 0) {
      lines.push('• No transactions recorded this month');
    } else {
      visibleMoney.forEach((m) => {
        const label = getMoneyTypeLabel(m.t);
        const dateStr = m.d ? formatDisplayDate(m.d) : m.ym || '—';
        const reason = getMoneyEntryNote(account, m);
        lines.push(
          `• ${dateStr} — ${label} ${formatRs(m.a)}${
            reason ? ` (${reason})` : ''
          }`
        );
      });
    }
    return lines.join('\n');
  }

  // Full all-months ledger
  const ymSet = new Set<string>();
  Object.keys(account.days).forEach((k) => {
    const ym = k.slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(ym)) ymSet.add(ym);
  });
  account.money.forEach((m) => {
    if (m.t === 'loan_add' || m.t === 'loan_repay') return;
    const ym = m.t === 'loan_emi' && m.ym ? m.ym : m.d.slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(ym)) ymSet.add(ym);
  });
  Object.entries(account.sal).forEach(([ym, val]) => {
    if (/^\d{4}-\d{2}$/.test(ym) && val > 0) ymSet.add(ym);
  });
  ymSet.add(makeYearMonthKey(year, monthIndex));

  const sortedYMs = Array.from(ymSet).sort();
  lines.push(`Full Account Ledger (Up to ${formatDisplayDate(todayKey)})`);
  lines.push('------------------------');

  let running = 0;
  for (const ym of sortedYMs) {
    const [yStr, mStr] = ym.split('-');
    const y = Number(yStr);
    const m = Number(mStr) - 1;
    const dim = new Date(y, m + 1, 0).getDate();
    const mStart = makeDateKey(y, m, 1);
    const mEnd = makeDateKey(y, m, dim);
    const mUpTo =
      mEnd <= todayKey ? mEnd : mStart <= todayKey ? todayKey : mEnd;
    const raw = calculateSingleMonthRaw(account, y, m, mUpTo);
    running += raw.monthNet;
    const emiPart =
      raw.totalLoanEmi > 0 ? ` | EMI ${formatRs(raw.totalLoanEmi)}` : '';
    lines.push(
      `• ${MONTH_NAMES[m]} ${y}: P:${raw.counts.P} A:${raw.counts.A} L:${raw.counts.L} H:${raw.counts.H} | Earned ${formatRs(raw.grossEarned)} | Adv ${formatRs(raw.totalAdvance)}${emiPart} | Pay ${formatRs(raw.totalPayment)} | Bal ${formatRs(running)}`
    );
  }

  const allLoan = calculateLoanSummary(account);
  lines.push('------------------------');
  lines.push(`*Current Net Balance: ${formatRs(running)}*`);
  if (allLoan.totalLoanAdded > 0) {
    lines.push(
      `*Big Advance Remaining: ${formatRs(allLoan.remaining)}* (Total ${formatRs(allLoan.totalLoanAdded)} · Repaid ${formatRs(allLoan.totalRepaid)})`
    );
  }

  const allMoney = [...account.money].sort((a, b) =>
    (a.d || '0000-00-00') > (b.d || '0000-00-00') ? 1 : -1
  );
  lines.push('');
  lines.push('*All Transactions:*');
  if (allMoney.length === 0) {
    lines.push('• No transactions recorded');
  } else {
    allMoney.forEach((m) => {
      const label = getMoneyTypeLabel(m.t);
      const dateStr = m.noDate || !m.d ? 'Opening Big Advance' : formatDisplayDate(m.d);
      const reason = getMoneyEntryNote(account, m);
      lines.push(
        `• ${dateStr} — ${label} ${formatRs(m.a)}${
          reason ? ` (${reason})` : ''
        }`
      );
    });
  }

  return lines.join('\n');
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildAccountLedgerCsv(
  account: Account,
  year: number,
  monthIndex: number,
  upToDate: string,
  todayKey: string,
  scope: 'month' | 'all'
): string {
  const rows: string[] = [];
  rows.push(['Account', 'Date', 'Type', 'Amount', 'Note'].join(','));

  if (scope === 'month') {
    const calc = calculateMonthSummary(
      account,
      year,
      monthIndex,
      upToDate,
      todayKey
    );
    const list = [
      ...calc.monthMoney.filter((m) => m.d <= upToDate),
      ...calc.monthLoanEmiEntries,
    ].sort((a, b) => (a.d > b.d ? 1 : -1));
    list.forEach((m) => {
      rows.push(
        [
          escapeCsvCell(account.name),
          escapeCsvCell(m.d ? formatDisplayDate(m.d) : m.ym || ''),
          escapeCsvCell(getMoneyTypeLabel(m.t)),
          escapeCsvCell(m.a),
          escapeCsvCell(getMoneyEntryNote(account, m)),
        ].join(',')
      );
    });
    rows.push('');
    rows.push(['Summary', 'Value', '', '', ''].join(','));
    rows.push(
      ['Carry Forward', Math.round(calc.openingBalance), '', '', ''].join(',')
    );
    rows.push(['Monthly Salary', Math.round(calc.salary), '', '', ''].join(','));
    rows.push(
      ['Month Earnings', Math.round(calc.grossEarned), '', '', ''].join(',')
    );
    rows.push(
      ['Total Advance', Math.round(calc.totalAdvance), '', '', ''].join(',')
    );
    if (calc.totalLoanEmi > 0) {
      rows.push(
        ['Big Advance EMI Cut', Math.round(calc.totalLoanEmi), '', '', ''].join(',')
      );
    }
    rows.push(
      ['Total Payment', Math.round(calc.totalPayment), '', '', ''].join(',')
    );
    rows.push(
      ['Net Balance', Math.round(calc.netBalance), '', '', ''].join(',')
    );
    if (calc.loanTotalAdded > 0) {
      rows.push(
        ['Big Advance Remaining', Math.round(calc.loanRemaining), '', '', ''].join(',')
      );
    }
    return `\uFEFF${rows.join('\n')}`;
  }

  const allMoney = [...account.money].sort((a, b) =>
    (a.d || '0000-00-00') > (b.d || '0000-00-00') ? 1 : -1
  );
  allMoney.forEach((m) => {
    rows.push(
      [
        escapeCsvCell(account.name),
        escapeCsvCell(m.noDate || !m.d ? 'Old Big Advance' : formatDisplayDate(m.d)),
        escapeCsvCell(getMoneyTypeLabel(m.t)),
        escapeCsvCell(m.a),
        escapeCsvCell(getMoneyEntryNote(account, m)),
      ].join(',')
    );
  });
  return `\uFEFF${rows.join('\n')}`;
}

export const FULL_OWNER_PERMISSIONS: ManagerPermissions = {
  canMarkAttendance: true,
  canApproveRequests: true,
  canManageMoney: true,
  canEditSalary: true,
  canManageStaff: true,
};

export const DEFAULT_MANAGER_PERMISSIONS: ManagerPermissions = {
  canMarkAttendance: true,
  canApproveRequests: true,
  canManageMoney: true,
  canEditSalary: false,
  canManageStaff: false,
};

export function resolveEffectivePermissions(
  role: ShopRole | null | undefined,
  custom?: Partial<ManagerPermissions>
): ManagerPermissions {
  if (!role || role === 'owner') return { ...FULL_OWNER_PERMISSIONS };
  if (role === 'staff') {
    return {
      canMarkAttendance: false,
      canApproveRequests: false,
      canManageMoney: false,
      canEditSalary: false,
      canManageStaff: false,
    };
  }
  return {
    ...DEFAULT_MANAGER_PERMISSIONS,
    ...(custom || {}),
  };
}

export function formatTimeShort(date: Date = new Date()): string {
  const h24 = date.getHours();
  const mins = pad2(date.getMinutes());
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${mins} ${suffix}`;
}

export function expandDateRange(fromDate: string, toDate: string): string[] {
  if (!fromDate) return [];
  const endStr = toDate && toDate >= fromDate ? toDate : fromDate;
  const start = new Date(`${fromDate}T00:00:00`);
  const end = new Date(`${endStr}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return [fromDate];
  }
  const out: string[] = [];
  const cur = new Date(start);
  let guard = 0;
  while (cur <= end && guard < 31) {
    out.push(makeDateKey(cur.getFullYear(), cur.getMonth(), cur.getDate()));
    cur.setDate(cur.getDate() + 1);
    guard++;
  }
  return out.length > 0 ? out : [fromDate];
}

export function resizePunchSelfie(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selfie'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid selfie image'));
      img.onload = () => {
        const size = 120;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const m = Math.min(img.width, img.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(
          img,
          (img.width - m) / 2,
          (img.height - m) / 2,
          m,
          m,
          0,
          0,
          size,
          size
        );
        resolve(canvas.toDataURL('image/jpeg', 0.55));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export interface MonthDailyTaSummary {
  total: number;
  daysCount: number;
  entries: Array<{ date: string; amount: number; note: string }>;
}

/**
 * Sums all per-day Trip TA entries recorded on `account.days` (or `selfDays` if provided)
 * within a given `YYYY-MM` month, optionally capped at `upToDate` (`YYYY-MM-DD`).
 */
export function getMonthDailyTaSummary(
  account: Pick<Account, 'days' | 'selfDays'>,
  ymKey: string,
  upToDate?: string,
  useSelfDays = false
): MonthDailyTaSummary {
  const source = useSelfDays ? account.selfDays || {} : account.days || {};
  const prefix = `${ymKey}-`;
  const entries: Array<{ date: string; amount: number; note: string }> = [];
  let total = 0;

  for (const [dateKey, entry] of Object.entries(source)) {
    if (!dateKey.startsWith(prefix)) continue;
    if (upToDate && dateKey > upToDate) continue;
    const amt = Math.max(0, Math.round(Number(entry?.ta) || 0));
    if (amt > 0) {
      total += amt;
      entries.push({
        date: dateKey,
        amount: amt,
        note: (entry?.taNote || '').trim(),
      });
    }
  }

  entries.sort((a, b) => a.date.localeCompare(b.date));
  return {
    total,
    daysCount: entries.length,
    entries,
  };
}

export interface MonthCommissionSummary {
  total: number;
  totalSales: number;
  daysCount: number;
  entries: Array<{ date: string; amount: number; sales: number; note: string }>;
  monthlyEntry: {
    sales: number;
    commission: number;
    rate?: number;
    note: string;
  } | null;
  dailyTotal: number;
  dailySales: number;
}

/**
 * Sums all per-day Retail Sales Commission entries recorded on `account.days`
 * (or `selfDays` if requested) within a given `YYYY-MM` month, optionally capped at `upToDate`,
 * and combines any one-time monthly lump-sum entry in `account.monthlyCommissions[ymKey]`.
 */
export function getMonthCommissionSummary(
  account: Pick<Account, 'days' | 'selfDays' | 'monthlyCommissions'>,
  ymKey: string,
  upToDate?: string,
  useSelfDays = false
): MonthCommissionSummary {
  const source = useSelfDays ? account.selfDays || {} : account.days || {};
  const prefix = `${ymKey}-`;
  const entries: Array<{
    date: string;
    amount: number;
    sales: number;
    note: string;
  }> = [];
  let dailyTotal = 0;
  let dailySales = 0;

  for (const [dateKey, entry] of Object.entries(source)) {
    if (!dateKey.startsWith(prefix)) continue;
    if (upToDate && dateKey > upToDate) continue;
    const amt = Math.max(0, Math.round((Number(entry?.comm) || 0) * 100) / 100);
    const sales = Math.max(0, Math.round(Number(entry?.sales) || 0));
    if (amt > 0 || sales > 0) {
      dailyTotal += amt;
      dailySales += sales;
      entries.push({
        date: dateKey,
        amount: amt,
        sales,
        note: (entry?.commNote || '').trim(),
      });
    }
  }

  entries.sort((a, b) => a.date.localeCompare(b.date));

  const rawMonthly = !useSelfDays ? account.monthlyCommissions?.[ymKey] : undefined;
  const mComm = rawMonthly
    ? Math.max(0, Math.round((Number(rawMonthly.commission) || 0) * 100) / 100)
    : 0;
  const mSales = rawMonthly
    ? Math.max(0, Math.round(Number(rawMonthly.sales) || 0))
    : 0;
  const monthlyEntry =
    mComm > 0 || mSales > 0
      ? {
          sales: mSales,
          commission: mComm,
          ...(rawMonthly?.rate && rawMonthly.rate > 0
            ? { rate: Math.min(100, Math.round(Number(rawMonthly.rate) * 100) / 100) }
            : {}),
          note: (rawMonthly?.note || '').trim(),
        }
      : null;

  return {
    total: Math.round((dailyTotal + mComm) * 100) / 100,
    totalSales: Math.round(dailySales + mSales),
    daysCount: entries.length,
    entries,
    monthlyEntry,
    dailyTotal: Math.round(dailyTotal * 100) / 100,
    dailySales: Math.round(dailySales),
  };
}

const SHOP_RULE_CONFIRMED_KEY = 'meri_hazri_shop_rule_confirmed_v1';

export function isShopSalaryRuleConfirmed(shopKey: string): boolean {
  if (!shopKey) return false;
  try {
    const raw = localStorage.getItem(SHOP_RULE_CONFIRMED_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    return Boolean(parsed && parsed[shopKey]);
  } catch {
    return false;
  }
}

export function markShopSalaryRuleConfirmed(shopKey: string): void {
  if (!shopKey) return;
  try {
    const raw = localStorage.getItem(SHOP_RULE_CONFIRMED_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    const next = parsed && typeof parsed === 'object' ? { ...parsed } : {};
    next[shopKey] = true;
    localStorage.setItem(SHOP_RULE_CONFIRMED_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}
