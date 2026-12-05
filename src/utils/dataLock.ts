import {
  Account,
  AttendanceStatus,
  DataMismatchItem,
  DayEntry,
  MoneyEntry,
  ShopDoc,
  ShopRequestedStatusCode,
} from '../types';
import {
  MONTH_NAMES,
  SAL_LOAN_DEFAULT_EMI_KEY,
  STATUS_META,
  formatDisplayDate,
  formatRs,
  getHolidayName,
  isLoanEntry,
} from './hazri';

export const DEFAULT_SHOP_CLOSE_TIME = '21:00';
export const SMART_CLOSING_DELAY_MINUTES = 30;

export interface SmartClosingStatus {
  presentCount: number;
  punchedOutCount: number;
  threshold: number;
  closingDetected: boolean;
  triggeredAtHHMM: string | null;
  autoLockAtHHMM: string | null;
  minutesRemaining: number;
  isAutoLockReady: boolean;
}

export function getNowHHMM(date = new Date()): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function parseTimeToMinutes(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const m24 = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  if (m24) {
    return Number(m24[1]) * 60 + Number(m24[2]);
  }
  const m12 = /^(\d{1,2}):([0-5]\d)\s*(AM|PM)$/i.exec(trimmed);
  if (m12) {
    let h = Number(m12[1]);
    const min = Number(m12[2]);
    const mer = m12[3].toUpperCase();
    if (h < 1 || h > 12) return null;
    if (mer === 'AM') {
      if (h === 12) h = 0;
    } else {
      if (h !== 12) h += 12;
    }
    return h * 60 + min;
  }
  return null;
}

export function minutesToHHMM(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12Hr(hhmm: string | undefined): string {
  const clean = hhmm && /^\d{2}:\d{2}$/.test(hhmm) ? hhmm : DEFAULT_SHOP_CLOSE_TIME;
  const [hStr, mStr] = clean.split(':');
  const h = Number(hStr);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${ampm}`;
}

export function isValidHHMM(val: string): boolean {
  return /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(val);
}

/**
 * Detects shop closing automatically when roughly half (>= 50%) of today's
 * present staff members have pressed Punch Out, and schedules Data Lock
 * activation 30 minutes after that threshold is reached.
 */
export function computeSmartClosingStatus(
  staffAccounts: Account[] | null | undefined,
  todayKey: string,
  nowHHMM: string,
  ownerUid?: string,
  delayMinutes = SMART_CLOSING_DELAY_MINUTES
): SmartClosingStatus {
  const empty: SmartClosingStatus = {
    presentCount: 0,
    punchedOutCount: 0,
    threshold: 0,
    closingDetected: false,
    triggeredAtHHMM: null,
    autoLockAtHHMM: null,
    minutesRemaining: 0,
    isAutoLockReady: false,
  };
  if (!Array.isArray(staffAccounts) || staffAccounts.length === 0 || !todayKey) {
    return empty;
  }

  let presentCount = 0;
  const punchOutMinutes: number[] = [];

  for (const acct of staffAccounts) {
    if (acct.roleLabel === 'owner' || (ownerUid && acct.linkedUid === ownerUid)) {
      continue;
    }
    const selfDay = acct.selfDays?.[todayKey];
    const ownerDay = acct.days?.[todayKey];
    const status = selfDay?.s || ownerDay?.s || '';
    const hasIn = Boolean(selfDay?.inTime || ownerDay?.inTime);
    const isPresent = status === 'P' || status === 'H' || (hasIn && status !== 'A' && status !== 'L');
    if (!isPresent) continue;

    presentCount += 1;
    const outStr = selfDay?.outTime || ownerDay?.outTime;
    const outMin = parseTimeToMinutes(outStr);
    if (outMin !== null) {
      punchOutMinutes.push(outMin);
    }
  }

  if (presentCount === 0) return empty;

  const threshold = Math.max(1, Math.ceil(presentCount / 2));
  const punchedOutCount = punchOutMinutes.length;

  if (punchedOutCount < threshold) {
    return {
      presentCount,
      punchedOutCount,
      threshold,
      closingDetected: false,
      triggeredAtHHMM: null,
      autoLockAtHHMM: null,
      minutesRemaining: 0,
      isAutoLockReady: false,
    };
  }

  punchOutMinutes.sort((a, b) => a - b);
  const triggerMin = punchOutMinutes[threshold - 1];
  const autoLockMin = Math.min(23 * 60 + 59, triggerMin + delayMinutes);
  const nowMin = parseTimeToMinutes(nowHHMM) ?? 0;
  const minutesRemaining = Math.max(0, autoLockMin - nowMin);
  const isAutoLockReady = nowMin >= autoLockMin;

  return {
    presentCount,
    punchedOutCount,
    threshold,
    closingDetected: true,
    triggeredAtHHMM: minutesToHHMM(triggerMin),
    autoLockAtHHMM: minutesToHHMM(autoLockMin),
    minutesRemaining,
    isAutoLockReady,
  };
}

/**
 * Returns whether a given dateKey (YYYY-MM-DD) is locked for a shop.
 * A date is locked when:
 * 1) Owner or an authorized Manager explicitly locks it in `shop.lockedDates[dateKey]`, OR
 * 2) Half (>= 50%) of today's present staff have punched out AND 30 minutes have passed
 *    (Smart Shop Closing Auto-Lock), OR
 * 3) Fallback Shop Close time arrives (`nowHHMM >= shop.shopCloseTime` for today,
 *    or past dates >= `lockStartDate`).
 */
export function isDateLockedForShop(
  shop: ShopDoc | null | undefined,
  dateKey: string,
  todayKey: string,
  nowHHMM: string,
  staffAccounts?: Account[]
): boolean {
  if (!shop || !dateKey) return false;
  if (shop.lockedDates && shop.lockedDates[dateKey]) {
    return true;
  }

  if (dateKey === todayKey && staffAccounts && staffAccounts.length > 0) {
    const smart = computeSmartClosingStatus(
      staffAccounts,
      todayKey,
      nowHHMM,
      shop.ownerUid
    );
    if (smart.isAutoLockReady) {
      return true;
    }
  }

  const closeTime = isValidHHMM(shop.shopCloseTime || '')
    ? (shop.shopCloseTime as string)
    : DEFAULT_SHOP_CLOSE_TIME;

  if (dateKey === todayKey) {
    return nowHHMM >= closeTime;
  }
  if (dateKey < todayKey) {
    const epoch = getShopLockEpochDate(shop, todayKey);
    return dateKey >= epoch;
  }
  return false;
}

export function getShopLockEpochDate(shop: ShopDoc, todayKey: string): string {
  if (shop.lockStartDate && /^\d{4}-\d{2}-\d{2}$/.test(shop.lockStartDate)) {
    return shop.lockStartDate;
  }
  const explicitDates = Object.keys(shop.lockedDates || {})
    .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
    .sort();
  if (explicitDates.length > 0) {
    return explicitDates[0];
  }
  return todayKey;
}

export function isDateExplicitlyLocked(
  shop: ShopDoc | null | undefined,
  dateKey: string
): boolean {
  return Boolean(shop?.lockedDates && shop.lockedDates[dateKey]);
}

function isImplicitOff(dateKey: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return false;
  const dw = new Date(`${dateKey}T00:00:00`).getDay();
  return dw === 0 || Boolean(getHolidayName(dateKey));
}

function normalizeStatusForCompare(
  raw: AttendanceStatus | undefined,
  dateKey: string
): AttendanceStatus {
  if (raw) return raw;
  return isImplicitOff(dateKey) ? 'O' : '';
}

function sumMoneyOnDate(
  list: MoneyEntry[] | undefined,
  dateKey: string,
  type: 'adv' | 'pay'
): number {
  if (!Array.isArray(list)) return 0;
  let sum = 0;
  for (const m of list) {
    if (m.d === dateKey && m.t === type) {
      sum += Number(m.a) || 0;
    }
  }
  return Math.round(sum * 100) / 100;
}

function formatMonthLabel(ymKey: string): string {
  const [y, m] = ymKey.split('-');
  const idx = Number(m) - 1;
  if (idx >= 0 && idx < 12) {
    return `${MONTH_NAMES[idx]} ${y}`;
  }
  return ymKey;
}

function statusLabel(s: AttendanceStatus): string {
  if (!s) return 'Unmarked';
  return STATUS_META[s]?.label || s;
}

/**
 * Computes all per-day (Attendance, Advance, Payment) and monthly (Salary) mismatches
 * between Owner's authoritative record (`days`, `money`, `sal`) and Staff's record
 * (`selfDays`, `selfMoney`, `selfSal`) across all locked dates.
 */
export function computeAccountMismatches(
  account: Account | null | undefined,
  shop: ShopDoc | null | undefined,
  todayKey: string,
  nowHHMM: string
): DataMismatchItem[] {
  if (!account || !shop) return [];
  // Owner's own personal card never has a mismatch against itself
  if (account.roleLabel === 'owner' || account.linkedUid === shop.ownerUid) {
    return [];
  }

  const mismatches: DataMismatchItem[] = [];

  // Collect all candidate dates across owner & staff records + explicit locked dates
  const candidateDates = new Set<string>();
  Object.keys(account.days || {}).forEach((d) => candidateDates.add(d));
  Object.keys(account.selfDays || {}).forEach((d) => candidateDates.add(d));
  (account.money || []).forEach((m) => {
    if (m.d) candidateDates.add(m.d);
  });
  (account.selfMoney || []).forEach((m) => {
    if (m.d) candidateDates.add(m.d);
  });
  Object.keys(shop.lockedDates || {}).forEach((d) => candidateDates.add(d));

  const sortedDates = Array.from(candidateDates)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort((a, b) => b.localeCompare(a));

  const lockedMonths = new Set<string>();

  for (const dateKey of sortedDates) {
    const locked = isDateLockedForShop(shop, dateKey, todayKey, nowHHMM);
    if (!locked) continue;
    lockedMonths.add(dateKey.slice(0, 7));

    // 1. Attendance comparison
    const rawOwner = account.days?.[dateKey]?.s || '';
    const rawStaff = account.selfDays?.[dateKey]?.s || '';
    const normOwner = normalizeStatusForCompare(rawOwner, dateKey);
    const normStaff = normalizeStatusForCompare(rawStaff, dateKey);

    if (normOwner !== normStaff) {
      const explicit = isDateExplicitlyLocked(shop, dateKey);
      // Trigger mismatch if:
      // - Staff marked something different from Owner (e.g. Staff=P, Owner=A or '')
      // - OR Owner marked A/L/H (deduction/leave) while Staff left empty
      // - OR date was explicitly locked and either side has an explicit mark
      const shouldFlag =
        rawStaff !== '' ||
        rawOwner === 'A' ||
        rawOwner === 'L' ||
        rawOwner === 'H' ||
        (explicit && rawOwner !== '' && rawOwner !== 'O');

      if (shouldFlag) {
        mismatches.push({
          id: `att_${dateKey}`,
          kind: 'attendance',
          dateKey,
          title: `Attendance · ${formatDisplayDate(dateKey)}`,
          ownerDisplay: statusLabel(normOwner),
          staffDisplay: statusLabel(normStaff),
          ownerStatus: rawOwner,
          staffStatus: rawStaff,
        });
      }
    }

    // 2. Advance comparison
    const ownerAdv = sumMoneyOnDate(account.money, dateKey, 'adv');
    const staffAdv = sumMoneyOnDate(account.selfMoney, dateKey, 'adv');
    if (ownerAdv !== staffAdv && (ownerAdv > 0 || staffAdv > 0)) {
      mismatches.push({
        id: `adv_${dateKey}`,
        kind: 'advance',
        dateKey,
        title: `Advance · ${formatDisplayDate(dateKey)}`,
        ownerDisplay: formatRs(ownerAdv),
        staffDisplay: formatRs(staffAdv),
        ownerAmount: ownerAdv,
        staffAmount: staffAdv,
      });
    }

    // 3. Payment comparison
    const ownerPay = sumMoneyOnDate(account.money, dateKey, 'pay');
    const staffPay = sumMoneyOnDate(account.selfMoney, dateKey, 'pay');
    if (ownerPay !== staffPay && (ownerPay > 0 || staffPay > 0)) {
      mismatches.push({
        id: `pay_${dateKey}`,
        kind: 'payment',
        dateKey,
        title: `Payment · ${formatDisplayDate(dateKey)}`,
        ownerDisplay: formatRs(ownerPay),
        staffDisplay: formatRs(staffPay),
        ownerAmount: ownerPay,
        staffAmount: staffPay,
      });
    }
  }

  // 4. Monthly Salary comparison (for any month that has at least one locked date)
  const salaryMonths = new Set<string>();
  Object.keys(account.sal || {}).forEach((k) => {
    if (/^\d{4}-\d{2}$/.test(k)) salaryMonths.add(k);
  });
  Object.keys(account.selfSal || {}).forEach((k) => {
    if (/^\d{4}-\d{2}$/.test(k)) salaryMonths.add(k);
  });

  const sortedSalaryMonths = Array.from(salaryMonths).sort((a, b) =>
    b.localeCompare(a)
  );
  for (const ymKey of sortedSalaryMonths) {
    if (!lockedMonths.has(ymKey)) continue;
    const ownerSal = Number(account.sal?.[ymKey] || 0);
    const hasStaffSalEntry =
      account.selfSal !== undefined && ymKey in account.selfSal;
    if (!hasStaffSalEntry) continue;
    const staffSal = Number(account.selfSal?.[ymKey] || 0);
    if (ownerSal !== staffSal && (ownerSal > 0 || staffSal > 0)) {
      mismatches.push({
        id: `sal_${ymKey}`,
        kind: 'salary',
        ymKey,
        title: `Monthly Salary · ${formatMonthLabel(ymKey)}`,
        ownerDisplay: ownerSal > 0 ? formatRs(ownerSal) : 'Not set',
        staffDisplay: staffSal > 0 ? formatRs(staffSal) : 'Not set',
        ownerAmount: ownerSal,
        staffAmount: staffSal,
      });
    }
  }

  return mismatches;
}

/**
 * Builds the effective Account object shown on Staff's screen:
 * - For UNLOCKED dates: Staff sees their own self-marked attendance (`selfDays`) & advance/payment (`selfMoney`)
 * - For LOCKED dates: Owner's data (`days`, `money`, `sal`) is authoritative
 *   (while mismatches are overlaid with red ❌ indicators via `computeAccountMismatches`).
 */
export function buildStaffEffectiveAccount(
  account: Account,
  shop: ShopDoc | null | undefined,
  todayKey: string,
  nowHHMM: string
): Account {
  if (!shop) return account;

  const mergedDays: Record<string, DayEntry> = {};
  const allDates = new Set<string>([
    ...Object.keys(account.days || {}),
    ...Object.keys(account.selfDays || {}),
  ]);

  allDates.forEach((d) => {
    const locked = isDateLockedForShop(shop, d, todayKey, nowHHMM);
    if (locked) {
      if (account.days?.[d]) {
        mergedDays[d] = account.days[d];
      }
    } else {
      const staffEntry = account.selfDays?.[d];
      if (staffEntry) {
        mergedDays[d] = staffEntry;
      }
    }
  });

  // Merge money: locked dates come from Owner (`money`), unlocked dates come from Staff (`selfMoney`).
  // Big Advance / Loan entries (`loan_add`, `loan_emi`, `loan_repay`) from Owner are always preserved
  // (including old loans without a date), plus any non-duplicate unlocked staff loan entries.
  const mergedMoney: MoneyEntry[] = [];
  const seenLoanIds = new Set<number>();
  (account.money || []).forEach((m) => {
    if (isLoanEntry(m)) {
      mergedMoney.push(m);
      seenLoanIds.add(m.id);
      return;
    }
    if (isDateLockedForShop(shop, m.d, todayKey, nowHHMM)) {
      mergedMoney.push(m);
    }
  });
  (account.selfMoney || []).forEach((m) => {
    if (isLoanEntry(m)) {
      if (
        !seenLoanIds.has(m.id) &&
        (!m.d || !isDateLockedForShop(shop, m.d, todayKey, nowHHMM))
      ) {
        mergedMoney.push(m);
      }
      return;
    }
    if (!isDateLockedForShop(shop, m.d, todayKey, nowHHMM)) {
      mergedMoney.push(m);
    }
  });

  // Merge salary: if month has any locked date and owner set salary, use owner's; else staff's selfSal fallback to owner's
  const mergedSal: Record<string, number> = { ...(account.sal || {}) };
  const allSalKeys = new Set<string>([
    ...Object.keys(account.sal || {}),
    ...Object.keys(account.selfSal || {}),
  ]);
  const lockedMonths = new Set<string>();
  Object.keys(shop.lockedDates || {}).forEach((d) => {
    if (d.length >= 7) lockedMonths.add(d.slice(0, 7));
  });
  if (isDateLockedForShop(shop, todayKey, todayKey, nowHHMM)) {
    lockedMonths.add(todayKey.slice(0, 7));
  }

  allSalKeys.forEach((k) => {
    if (!/^\d{4}-\d{2}$/.test(k)) return;
    const isMonthLocked =
      lockedMonths.has(k) ||
      (k < todayKey.slice(0, 7) &&
        k >= getShopLockEpochDate(shop, todayKey).slice(0, 7));
    if (isMonthLocked) {
      if (account.sal?.[k] !== undefined) {
        mergedSal[k] = account.sal[k];
      }
    } else if (account.selfSal && k in account.selfSal) {
      mergedSal[k] = account.selfSal[k];
    }
  });

  if (
    account.selfSal &&
    SAL_LOAN_DEFAULT_EMI_KEY in account.selfSal &&
    Number.isFinite(Number(account.selfSal[SAL_LOAN_DEFAULT_EMI_KEY]))
  ) {
    mergedSal[SAL_LOAN_DEFAULT_EMI_KEY] = Number(
      account.selfSal[SAL_LOAN_DEFAULT_EMI_KEY]
    );
  }

  return {
    ...account,
    days: mergedDays,
    money: mergedMoney,
    sal: mergedSal,
  };
}

/**
 * Helper to build the Firestore patch when Owner resolves a mismatch:
 * - mode === 'accept_staff': Owner updates their official data to match Staff's value.
 * - mode === 'keep_owner': Owner confirms their data is final and syncs Staff's self data to match Owner.
 */
export function buildMismatchResolutionPatch(
  account: Account,
  mismatch: DataMismatchItem,
  mode: 'accept_staff' | 'keep_owner'
): {
  days?: Record<string, DayEntry>;
  selfDays?: Record<string, DayEntry>;
  money?: MoneyEntry[];
  selfMoney?: MoneyEntry[];
  sal?: Record<string, number>;
  selfSal?: Record<string, number>;
} {
  if (mismatch.kind === 'attendance' && mismatch.dateKey) {
    const dk = mismatch.dateKey;
    if (mode === 'accept_staff') {
      const nextDays = { ...(account.days || {}) };
      const staffEntry = account.selfDays?.[dk];
      if (staffEntry?.s) {
        nextDays[dk] = {
          ...(nextDays[dk] || {}),
          ...staffEntry,
        };
      } else {
        delete nextDays[dk];
      }
      return { days: nextDays };
    } else {
      const nextSelfDays = { ...(account.selfDays || {}) };
      const ownerEntry = account.days?.[dk];
      if (ownerEntry?.s) {
        nextSelfDays[dk] = {
          ...(nextSelfDays[dk] || {}),
          ...ownerEntry,
        };
      } else {
        delete nextSelfDays[dk];
      }
      return { selfDays: nextSelfDays };
    }
  }

  if (
    (mismatch.kind === 'advance' || mismatch.kind === 'payment') &&
    mismatch.dateKey
  ) {
    const dk = mismatch.dateKey;
    const t: 'adv' | 'pay' = mismatch.kind === 'advance' ? 'adv' : 'pay';
    if (mode === 'accept_staff') {
      const keptOwner = (account.money || []).filter(
        (m) => !(m.d === dk && m.t === t)
      );
      const staffEntries = (account.selfMoney || []).filter(
        (m) => m.d === dk && m.t === t
      );
      return { money: [...keptOwner, ...staffEntries] };
    } else {
      const keptStaff = (account.selfMoney || []).filter(
        (m) => !(m.d === dk && m.t === t)
      );
      const ownerEntries = (account.money || []).filter(
        (m) => m.d === dk && m.t === t
      );
      return { selfMoney: [...keptStaff, ...ownerEntries] };
    }
  }

  if (mismatch.kind === 'salary' && mismatch.ymKey) {
    const ym = mismatch.ymKey;
    if (mode === 'accept_staff') {
      const staffVal = Number(account.selfSal?.[ym] || 0);
      return {
        sal: {
          ...(account.sal || {}),
          [ym]: staffVal,
        },
      };
    } else {
      const ownerVal = Number(account.sal?.[ym] || 0);
      return {
        selfSal: {
          ...(account.selfSal || {}),
          [ym]: ownerVal,
        },
      };
    }
  }

  return {};
}

export function mismatchToRequestStatus(
  mismatch: DataMismatchItem
): ShopRequestedStatusCode {
  if (mismatch.kind === 'attendance') {
    const s = mismatch.staffStatus;
    if (s === 'P' || s === 'A' || s === 'H' || s === 'L' || s === 'O') return s;
    return 'P';
  }
  if (mismatch.kind === 'advance') return 'ADV';
  if (mismatch.kind === 'payment') return 'PAY';
  return 'SAL';
}
