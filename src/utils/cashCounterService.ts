import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
  isOfflineFirestoreError,
} from '../firebase';
import {
  Account,
  CashCounterQuickEntry,
  CashCounterQuickEntryType,
  CashDenominationMap,
  ShopCashCounterDay,
  ShopExpenseAccount,
} from '../types';
import { isTransportExpenseAccount } from './shopExpenseService';

const LOCAL_CASH_COUNTER_PREFIX = 'meri_hazri_cash_counter_v1::';

const VALID_DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

export const INDIAN_CASH_DENOMINATIONS = [
  500, 200, 100, 50, 20, 10, 5, 2, 1,
] as const;

const ALLOWED_DENOM_KEYS = new Set(
  INDIAN_CASH_DENOMINATIONS.map((d) => String(d))
);

export function sanitizeDenominations(raw: unknown): CashDenominationMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: CashDenominationMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!ALLOWED_DENOM_KEYS.has(k)) continue;
    const count = Math.floor(Number(v));
    if (Number.isFinite(count) && count > 0) {
      clean[k] = Math.min(100000, count);
    }
  }
  return clean;
}

export function computeDenominationsTotal(
  map?: CashDenominationMap | null
): { total: number; totalNotes: number } {
  if (!map) return { total: 0, totalNotes: 0 };
  let total = 0;
  let totalNotes = 0;
  for (const denom of INDIAN_CASH_DENOMINATIONS) {
    const count = Math.max(0, Math.floor(Number(map[String(denom)]) || 0));
    if (count > 0) {
      total += denom * count;
      totalNotes += count;
    }
  }
  return { total, totalNotes };
}

export function formatDenominationsSummary(
  map?: CashDenominationMap | null
): string {
  if (!map) return '';
  const parts: string[] = [];
  for (const denom of INDIAN_CASH_DENOMINATIONS) {
    const count = Math.max(0, Math.floor(Number(map[String(denom)]) || 0));
    if (count > 0) {
      parts.push(`₹${denom}×${count}`);
    }
  }
  return parts.join(' · ');
}

function clampMoney(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(100000000, Math.round(n * 100) / 100);
}

function sanitizeQuickEntries(raw: unknown): CashCounterQuickEntry[] {
  if (!Array.isArray(raw)) return [];
  const validTypes: CashCounterQuickEntryType[] = [
    'cash_sale',
    'upi_sale',
    'cash_in',
    'cash_out',
  ];
  const out: CashCounterQuickEntry[] = [];
  for (const item of raw.slice(0, 200)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const t = obj.type as CashCounterQuickEntryType;
    if (!validTypes.includes(t)) continue;
    const amount = clampMoney(obj.amount);
    if (amount <= 0) continue;
    const id = Number(obj.id) || Date.now() + out.length;
    const ts = Number(obj.ts) || Date.now();
    const note =
      typeof obj.note === 'string' && obj.note.trim()
        ? obj.note.trim().slice(0, 120)
        : undefined;
    out.push({
      id,
      type: t,
      amount,
      ...(note ? { note } : {}),
      ts,
    });
  }
  return out;
}

export function sanitizeCashCounterDay(
  raw: Partial<ShopCashCounterDay> | Record<string, unknown>,
  fallbackDateKey?: string
): ShopCashCounterDay | null {
  const dateKey = String(raw.dateKey || fallbackDateKey || '').trim();
  if (!VALID_DATE_KEY_RE.test(dateKey)) return null;

  const now = Date.now();
  const countedRaw = raw.countedCash;
  const hasCounted =
    countedRaw !== undefined &&
    countedRaw !== null &&
    countedRaw !== '' &&
    Number.isFinite(Number(countedRaw)) &&
    Number(countedRaw) >= 0;

  const noteStr =
    typeof raw.note === 'string' && raw.note.trim()
      ? raw.note.trim().slice(0, 250)
      : undefined;

  const entries = sanitizeQuickEntries(raw.entries);
  const openingDenominations = sanitizeDenominations(raw.openingDenominations);
  const closingDenominations = sanitizeDenominations(raw.closingDenominations);

  return {
    dateKey,
    openingCash: clampMoney(raw.openingCash),
    cashSales: clampMoney(raw.cashSales),
    upiSales: clampMoney(raw.upiSales),
    cashIn: clampMoney(raw.cashIn),
    cashOut: clampMoney(raw.cashOut),
    includeShopExpenses:
      raw.includeShopExpenses === undefined
        ? true
        : Boolean(raw.includeShopExpenses),
    includeStaffPayouts:
      raw.includeStaffPayouts === undefined
        ? true
        : Boolean(raw.includeStaffPayouts),
    ...(hasCounted ? { countedCash: clampMoney(countedRaw) } : {}),
    ...(Object.keys(openingDenominations).length > 0
      ? { openingDenominations }
      : {}),
    ...(Object.keys(closingDenominations).length > 0
      ? { closingDenominations }
      : {}),
    ...(entries.length > 0 ? { entries } : {}),
    ...(noteStr ? { note: noteStr } : {}),
    createdAt: Number(raw.createdAt) || now,
    updatedAt: Number(raw.updatedAt) || now,
  };
}

export function loadLocalCashCounter(
  scopeKey: string
): Record<string, ShopCashCounterDay> {
  try {
    const raw = localStorage.getItem(`${LOCAL_CASH_COUNTER_PREFIX}${scopeKey}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Record<string, ShopCashCounterDay> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const clean = sanitizeCashCounterDay(v as Record<string, unknown>, k);
      if (clean) result[clean.dateKey] = clean;
    }
    return result;
  } catch {
    return {};
  }
}

export function saveLocalCashCounter(
  scopeKey: string,
  records: Record<string, ShopCashCounterDay>
): void {
  try {
    localStorage.setItem(
      `${LOCAL_CASH_COUNTER_PREFIX}${scopeKey}`,
      JSON.stringify(records)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function subscribeShopCashCounter(
  shopId: string,
  onData: (records: Record<string, ShopCashCounterDay>) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `shops/${shopId}/cashCounter`;
  const q = query(
    collection(db, 'shops', shopId, 'cashCounter'),
    orderBy('dateKey', 'desc'),
    limit(90)
  );
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, ShopCashCounterDay> = {};
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const createdMs =
          d.createdAt && typeof d.createdAt.toMillis === 'function'
            ? d.createdAt.toMillis()
            : Date.now();
        const updatedMs =
          d.updatedAt && typeof d.updatedAt.toMillis === 'function'
            ? d.updatedAt.toMillis()
            : Date.now();
        const clean = sanitizeCashCounterDay(
          {
            ...d,
            dateKey: d.dateKey || docSnap.id,
            createdAt: createdMs,
            updatedAt: updatedMs,
          },
          docSnap.id
        );
        if (clean) {
          map[clean.dateKey] = clean;
        }
      });
      onData(map);
    },
    (err) => {
      if (!isOfflineFirestoreError(err)) {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          onError?.(wrapped);
          return;
        }
      }
      onError?.(err);
    }
  );
}

export async function saveShopCashCounterDayInCloud(
  shopId: string,
  ownerUid: string,
  day: ShopCashCounterDay
): Promise<void> {
  const clean = sanitizeCashCounterDay(day, day.dateKey);
  if (!clean) return;

  const path = `shops/${shopId}/cashCounter/${clean.dateKey}`;
  const ref = doc(db, 'shops', shopId, 'cashCounter', clean.dateKey);

  const updatableFields: Record<string, unknown> = {
    openingCash: clean.openingCash,
    cashSales: clean.cashSales,
    upiSales: clean.upiSales,
    cashIn: clean.cashIn,
    cashOut: clean.cashOut,
    includeShopExpenses: clean.includeShopExpenses,
    includeStaffPayouts: clean.includeStaffPayouts,
    ...(clean.countedCash !== undefined
      ? { countedCash: clean.countedCash }
      : {}),
    openingDenominations: clean.openingDenominations || {},
    closingDenominations: clean.closingDenominations || {},
    entries: clean.entries || [],
    ...(clean.note ? { note: clean.note } : {}),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, updatableFields);
    } else {
      await setDoc(ref, {
        dateKey: clean.dateKey,
        shopId,
        ownerUid,
        ...updatableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }
}

export async function deleteShopCashCounterDayInCloud(
  shopId: string,
  dateKey: string
): Promise<void> {
  if (!VALID_DATE_KEY_RE.test(dateKey)) return;
  const path = `shops/${shopId}/cashCounter/${dateKey}`;
  try {
    await deleteDoc(doc(db, 'shops', shopId, 'cashCounter', dateKey));
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }
}

export interface AutoCashOutflowItem {
  id: string;
  source: 'shop' | 'staff';
  label: string;
  subLabel?: string;
  amount: number;
}

export interface AutoDailyCashOutflows {
  shopItems: AutoCashOutflowItem[];
  staffItems: AutoCashOutflowItem[];
  shopTotal: number;
  staffTotal: number;
  combinedTotal: number;
}

/**
 * Automatically computes all cash outflows already logged on `dateKey` across
 * Shop Vendors / Transport & Freight and Staff Advances / Salary Payments / Daily TA.
 * Zero double entry for the shopkeeper!
 */
export function computeAutoDailyCashOutflows(
  dateKey: string,
  shopExpenses: ShopExpenseAccount[],
  staffAccounts: Account[]
): AutoDailyCashOutflows {
  const shopItems: AutoCashOutflowItem[] = [];
  const staffItems: AutoCashOutflowItem[] = [];

  for (const acc of shopExpenses) {
    const isTransport = isTransportExpenseAccount(acc);
    for (const entry of acc.entries || []) {
      const amt = Math.max(0, Number(entry.amount) || 0);
      if (entry.type === 'payment') {
        if (entry.date === dateKey && amt > 0) {
          shopItems.push({
            id: `shop-pay-${acc.id}-${entry.id}`,
            source: 'shop',
            label: isTransport
              ? `${entry.transportName || acc.name} (Freight Paid)`
              : `${acc.name} (Vendor Paid)`,
            subLabel: entry.note || undefined,
            amount: Math.round(amt * 100) / 100,
          });
        }
      } else if (entry.type === 'expense') {
        if (isTransport) {
          // Paid-on-delivery freight
          if (entry.date === dateKey && entry.freightPaid && amt > 0) {
            shopItems.push({
              id: `trp-fr-${acc.id}-${entry.id}`,
              source: 'shop',
              label: `${entry.transportName || 'Transport'} Freight Paid`,
              subLabel: entry.lrNumber ? `LR ${entry.lrNumber}` : entry.note,
              amount: Math.round(amt * 100) / 100,
            });
          }
          // Rickshaw / Auto cartage paid in cash on delivery or lot receipt
          const hasLotReceipts =
            Array.isArray(entry.lotReceipts) && entry.lotReceipts.length > 0;
          if (hasLotReceipts) {
            entry.lotReceipts!.forEach((r, idx) => {
              const rc = Math.max(0, Number(r.cartage) || 0);
              if (r.date === dateKey && rc > 0) {
                shopItems.push({
                  id: `trp-lot-${acc.id}-${entry.id}-${idx}`,
                  source: 'shop',
                  label: `${entry.transportName || 'Transport'} Cartage / Auto`,
                  subLabel: r.note || (entry.lrNumber ? `LR ${entry.lrNumber}` : undefined),
                  amount: Math.round(rc * 100) / 100,
                });
              }
            });
          } else {
            const cartage = Math.max(0, Number(entry.cartageAmount) || 0);
            if (entry.date === dateKey && cartage > 0) {
              shopItems.push({
                id: `trp-cart-${acc.id}-${entry.id}`,
                source: 'shop',
                label: `${entry.transportName || 'Transport'} Cartage / Auto`,
                subLabel: entry.lrNumber ? `LR ${entry.lrNumber}` : entry.note,
                amount: Math.round(cartage * 100) / 100,
              });
            }
          }
        } else if (!acc.isUnitBased && entry.date === dateKey && amt > 0) {
          // Direct ₹ cash expense accounts (e.g. Other Expenses / Packaging / Misc)
          shopItems.push({
            id: `shop-dir-${acc.id}-${entry.id}`,
            source: 'shop',
            label: acc.name,
            subLabel: entry.note || entry.itemName || undefined,
            amount: Math.round(amt * 100) / 100,
          });
        }
      }
    }
  }

  for (const acct of staffAccounts) {
    if (acct.roleLabel === 'owner') continue;
    // Money entries: Advances, Salary Payments, and Loans given out today
    for (const m of acct.money || []) {
      if (m.d !== dateKey) continue;
      if (m.t !== 'adv' && m.t !== 'pay' && m.t !== 'loan_add') continue;
      const amt = Math.max(0, Number(m.a) || 0);
      if (amt <= 0) continue;
      const kindLabel =
        m.t === 'adv' ? 'Advance' : m.t === 'pay' ? 'Salary Paid' : 'Loan Given';
      staffItems.push({
        id: `staff-m-${acct.id}-${m.id}`,
        source: 'staff',
        label: `${acct.name} · ${kindLabel}`,
        subLabel: m.n || undefined,
        amount: Math.round(amt * 100) / 100,
      });
    }
    // Daily Trip TA paid on this date
    const dayTa = Math.max(0, Number(acct.days?.[dateKey]?.ta) || 0);
    if (dayTa > 0) {
      staffItems.push({
        id: `staff-ta-${acct.id}-${dateKey}`,
        source: 'staff',
        label: `${acct.name} · Trip TA`,
        subLabel: acct.days?.[dateKey]?.taNote || undefined,
        amount: Math.round(dayTa * 100) / 100,
      });
    }
  }

  const shopTotal =
    Math.round(shopItems.reduce((s, i) => s + i.amount, 0) * 100) / 100;
  const staffTotal =
    Math.round(staffItems.reduce((s, i) => s + i.amount, 0) * 100) / 100;

  return {
    shopItems,
    staffItems,
    shopTotal,
    staffTotal,
    combinedTotal: Math.round((shopTotal + staffTotal) * 100) / 100,
  };
}

export interface CashCounterDayComputed {
  totalSales: number;
  effectiveShopOut: number;
  effectiveStaffOut: number;
  totalCashIn: number;
  totalCashOut: number;
  expectedClosing: number;
  countedCash?: number;
  difference: number | null; // countedCash - expectedClosing (0 = match, <0 = short, >0 = excess)
}

export function computeCashCounterSummary(
  day: Pick<
    ShopCashCounterDay,
    | 'openingCash'
    | 'cashSales'
    | 'upiSales'
    | 'cashIn'
    | 'cashOut'
    | 'includeShopExpenses'
    | 'includeStaffPayouts'
    | 'countedCash'
  >,
  autoOutflows: AutoDailyCashOutflows
): CashCounterDayComputed {
  const totalSales = Math.round((day.cashSales + day.upiSales) * 100) / 100;
  const effectiveShopOut = day.includeShopExpenses ? autoOutflows.shopTotal : 0;
  const effectiveStaffOut = day.includeStaffPayouts ? autoOutflows.staffTotal : 0;
  const totalCashIn = Math.round((day.cashSales + day.cashIn) * 100) / 100;
  const totalCashOut =
    Math.round((effectiveShopOut + effectiveStaffOut + day.cashOut) * 100) /
    100;
  const expectedClosing =
    Math.round((day.openingCash + totalCashIn - totalCashOut) * 100) / 100;
  const difference =
    day.countedCash !== undefined
      ? Math.round((day.countedCash - expectedClosing) * 100) / 100
      : null;

  return {
    totalSales,
    effectiveShopOut,
    effectiveStaffOut,
    totalCashIn,
    totalCashOut,
    expectedClosing,
    countedCash: day.countedCash,
    difference,
  };
}
