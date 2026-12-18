import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
  isOfflineFirestoreError,
} from '../firebase';
import { PersonalExpenseEntry, PersonalExpenseKind } from '../types';

const LOCAL_PERSONAL_EXPENSES_PREFIX = 'meri_hazri_staff_personal_expenses_v1::';

export interface PersonalCategoryMeta {
  id: string;
  label: string;
  shortLabel: string;
  hint: string;
}

export const PERSONAL_EXPENSE_CATEGORIES: PersonalCategoryMeta[] = [
  {
    id: 'grocery',
    label: 'Groceries & Market',
    shortLabel: 'Groceries',
    hint: 'Ration, vegetables, fruits, kitchen items',
  },
  {
    id: 'rent',
    label: 'House Rent',
    shortLabel: 'Rent',
    hint: 'Monthly room or house rent',
  },
  {
    id: 'gas',
    label: 'Gas & Fuel',
    shortLabel: 'Gas & Fuel',
    hint: 'LPG cylinder, petrol, diesel',
  },
  {
    id: 'bills',
    label: 'Bills & Recharge',
    shortLabel: 'Bills',
    hint: 'Electricity, water, mobile & Wi-Fi',
  },
  {
    id: 'travel',
    label: 'Travel & Auto',
    shortLabel: 'Travel',
    hint: 'Auto, bus, train, daily commute',
  },
  {
    id: 'medical',
    label: 'Medical & Health',
    shortLabel: 'Medical',
    hint: 'Medicines, doctor visit, lab tests',
  },
  {
    id: 'other',
    label: 'Other Expenses',
    shortLabel: 'Other',
    hint: 'Shopping, family support & daily misc',
  },
];

const CATEGORY_MAP = new Map(
  PERSONAL_EXPENSE_CATEGORIES.map((c) => [c.id, c])
);

export function getPersonalCategoryLabel(category: string): string {
  const clean = (category || '').trim();
  if (!clean) return 'Other Expenses';
  const preset = CATEGORY_MAP.get(clean.toLowerCase());
  return preset ? preset.label : clean;
}

export function normalizePersonalCategoryKey(category: string): string {
  const clean = (category || '').trim();
  if (!clean) return 'other';
  const lower = clean.toLowerCase();
  if (CATEGORY_MAP.has(lower)) return lower;
  for (const preset of PERSONAL_EXPENSE_CATEGORIES) {
    if (
      preset.label.toLowerCase() === lower ||
      preset.shortLabel.toLowerCase() === lower
    ) {
      return preset.id;
    }
  }
  return clean;
}

export function isUdharKind(kind: PersonalExpenseKind): boolean {
  return (
    kind === 'lent' ||
    kind === 'borrowed' ||
    kind === 'repaid_in' ||
    kind === 'repaid_out'
  );
}

export function getKindLabel(kind: PersonalExpenseKind): string {
  switch (kind) {
    case 'expense':
      return 'Expense';
    case 'lent':
      return 'Lent Money';
    case 'borrowed':
      return 'Borrowed';
    case 'repaid_in':
      return 'Received Back';
    case 'repaid_out':
      return 'Paid Back';
  }
}

export function makePersonalExpenseId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `pexp_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function roundMoney(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function isValidDateKey(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

function toTimestampMs(val: unknown, fallback: number): number {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis?: unknown }).toMillis === 'function'
  ) {
    try {
      return (val as { toMillis: () => number }).toMillis();
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function sanitizePersonalExpenseEntry(
  raw: Partial<PersonalExpenseEntry>
): PersonalExpenseEntry | null {
  const kind: PersonalExpenseKind =
    raw.kind === 'lent' ||
    raw.kind === 'borrowed' ||
    raw.kind === 'repaid_in' ||
    raw.kind === 'repaid_out'
      ? raw.kind
      : 'expense';

  const amount = roundMoney(Number(raw.amount) || 0);
  if (amount <= 0 || amount > 100000000) return null;

  const date = isValidDateKey(raw.date)
    ? raw.date
    : new Date().toISOString().slice(0, 10);

  const id =
    typeof raw.id === 'string' && /^[a-zA-Z0-9_-]{3,128}$/.test(raw.id)
      ? raw.id
      : makePersonalExpenseId();

  const category = isUdharKind(kind)
    ? 'udhar'
    : normalizePersonalCategoryKey(String(raw.category || 'other')).slice(
        0,
        48
      );

  const personName =
    typeof raw.personName === 'string' && raw.personName.trim()
      ? raw.personName.trim().slice(0, 80)
      : undefined;

  const note =
    typeof raw.note === 'string' && raw.note.trim()
      ? raw.note.trim().slice(0, 200)
      : undefined;

  const now = Date.now();
  const createdAt = toTimestampMs(raw.createdAt, now);
  const updatedAt = toTimestampMs(raw.updatedAt, createdAt);

  return {
    id,
    ...(typeof raw.uid === 'string' && raw.uid ? { uid: raw.uid } : {}),
    kind,
    category,
    ...(personName ? { personName } : {}),
    amount,
    date,
    ...(note ? { note } : {}),
    createdAt,
    updatedAt,
  };
}

export function sortPersonalExpensesDesc(
  entries: PersonalExpenseEntry[]
): PersonalExpenseEntry[] {
  return [...entries].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

export function loadLocalPersonalExpenses(
  scopeKey: string
): PersonalExpenseEntry[] {
  try {
    const raw = localStorage.getItem(
      `${LOCAL_PERSONAL_EXPENSES_PREFIX}${scopeKey}`
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: PersonalExpenseEntry[] = [];
    for (const item of parsed) {
      const clean = sanitizePersonalExpenseEntry(item);
      if (clean) valid.push(clean);
    }
    return sortPersonalExpensesDesc(valid);
  } catch {
    return [];
  }
}

export function saveLocalPersonalExpenses(
  scopeKey: string,
  entries: PersonalExpenseEntry[]
): void {
  try {
    localStorage.setItem(
      `${LOCAL_PERSONAL_EXPENSES_PREFIX}${scopeKey}`,
      JSON.stringify(entries.slice(0, 1500))
    );
  } catch {
    // ignore quota errors
  }
}

export function subscribePersonalExpenses(
  uid: string,
  onData: (entries: PersonalExpenseEntry[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `users/${uid}/personalExpenses`;
  const q = query(
    collection(db, 'users', uid, 'personalExpenses'),
    where('uid', '==', uid),
    limit(500)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: PersonalExpenseEntry[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const clean = sanitizePersonalExpenseEntry({
          id: typeof d.entryId === 'string' ? d.entryId : docSnap.id,
          uid: typeof d.uid === 'string' ? d.uid : uid,
          kind: d.kind as PersonalExpenseKind,
          category: typeof d.category === 'string' ? d.category : 'other',
          personName:
            typeof d.personName === 'string' ? d.personName : undefined,
          amount: Number(d.amount) || 0,
          date: typeof d.date === 'string' ? d.date : '',
          note: typeof d.note === 'string' ? d.note : undefined,
          createdAt: toTimestampMs(d.createdAt, Date.now()),
          updatedAt: toTimestampMs(d.updatedAt, Date.now()),
        });
        if (clean) list.push(clean);
      });
      onData(sortPersonalExpensesDesc(list));
    },
    (err) => {
      if (isOfflineFirestoreError(err)) {
        onError?.(err);
        return;
      }
      onError?.(err);
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // already logged
      }
    }
  );
}

export async function createPersonalExpenseInCloud(
  uid: string,
  entry: PersonalExpenseEntry
): Promise<void> {
  const path = `users/${uid}/personalExpenses/${entry.id}`;
  const clean = sanitizePersonalExpenseEntry({ ...entry, uid });
  if (!clean) return;
  const payload: Record<string, unknown> = {
    entryId: clean.id,
    uid,
    kind: clean.kind,
    category: clean.category,
    amount: clean.amount,
    date: clean.date,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (clean.personName) payload.personName = clean.personName;
  if (clean.note) payload.note = clean.note;

  try {
    await setDoc(doc(db, 'users', uid, 'personalExpenses', clean.id), payload);
  } catch (err) {
    if (isOfflineFirestoreError(err)) return;
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deletePersonalExpenseInCloud(
  uid: string,
  entryId: string
): Promise<void> {
  const path = `users/${uid}/personalExpenses/${entryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'personalExpenses', entryId));
  } catch (err) {
    if (isOfflineFirestoreError(err)) return;
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface PersonalCategorySummaryRow {
  categoryKey: string;
  label: string;
  dayAmount: number;
  dayCount: number;
  monthAmount: number;
  totalAmount: number;
  entries: PersonalExpenseEntry[];
}

export interface PersonalUdharPersonSummary {
  personKey: string;
  personName: string;
  totalLent: number;
  totalBorrowed: number;
  totalRepaidIn: number;
  totalRepaidOut: number;
  /** Positive = To Receive from person, Negative = To Pay to person, 0 = Settled */
  netBalance: number;
  dayActivityCount: number;
  lastDate: string;
  entries: PersonalExpenseEntry[];
}

export interface PersonalDateGroup {
  date: string;
  expenseTotal: number;
  udharCount: number;
  entries: PersonalExpenseEntry[];
}

export interface PersonalExpenseOverview {
  daySpent: number;
  dayExpenseCount: number;
  monthSpent: number;
  totalSpentAll: number;
  totalToReceive: number;
  totalToPay: number;
  unsettledPeopleCount: number;
  categoryRows: PersonalCategorySummaryRow[];
  udharPeople: PersonalUdharPersonSummary[];
  personSuggestions: string[];
  dateGroups: PersonalDateGroup[];
}

export function calculatePersonalExpenseOverview(
  entries: PersonalExpenseEntry[],
  activeDate: string,
  ymKey: string
): PersonalExpenseOverview {
  const sorted = sortPersonalExpensesDesc(entries);
  let daySpent = 0;
  let dayExpenseCount = 0;
  let monthSpent = 0;
  let totalSpentAll = 0;

  const catMap = new Map<string, PersonalCategorySummaryRow>();
  const personMap = new Map<string, PersonalUdharPersonSummary>();
  const dateMap = new Map<string, PersonalDateGroup>();

  for (const e of sorted) {
    // Date group
    let dGroup = dateMap.get(e.date);
    if (!dGroup) {
      dGroup = { date: e.date, expenseTotal: 0, udharCount: 0, entries: [] };
      dateMap.set(e.date, dGroup);
    }
    dGroup.entries.push(e);

    if (e.kind === 'expense') {
      totalSpentAll += e.amount;
      dGroup.expenseTotal += e.amount;
      if (e.date === activeDate) {
        daySpent += e.amount;
        dayExpenseCount += 1;
      }
      if (e.date.startsWith(ymKey)) {
        monthSpent += e.amount;
      }

      const catKey = normalizePersonalCategoryKey(e.category);
      let row = catMap.get(catKey);
      if (!row) {
        row = {
          categoryKey: catKey,
          label: getPersonalCategoryLabel(catKey),
          dayAmount: 0,
          dayCount: 0,
          monthAmount: 0,
          totalAmount: 0,
          entries: [],
        };
        catMap.set(catKey, row);
      }
      row.totalAmount += e.amount;
      if (e.date === activeDate) {
        row.dayAmount += e.amount;
        row.dayCount += 1;
      }
      if (e.date.startsWith(ymKey)) {
        row.monthAmount += e.amount;
      }
      row.entries.push(e);
    } else {
      dGroup.udharCount += 1;
      const displayName = (e.personName || 'Someone').trim();
      const key = displayName.toLowerCase();
      let person = personMap.get(key);
      if (!person) {
        person = {
          personKey: key,
          personName: displayName,
          totalLent: 0,
          totalBorrowed: 0,
          totalRepaidIn: 0,
          totalRepaidOut: 0,
          netBalance: 0,
          dayActivityCount: 0,
          lastDate: e.date,
          entries: [],
        };
        personMap.set(key, person);
      }
      if (e.kind === 'lent') {
        person.totalLent += e.amount;
        person.netBalance += e.amount;
      } else if (e.kind === 'borrowed') {
        person.totalBorrowed += e.amount;
        person.netBalance -= e.amount;
      } else if (e.kind === 'repaid_in') {
        person.totalRepaidIn += e.amount;
        person.netBalance -= e.amount;
      } else if (e.kind === 'repaid_out') {
        person.totalRepaidOut += e.amount;
        person.netBalance += e.amount;
      }
      if (e.date === activeDate) {
        person.dayActivityCount += 1;
      }
      if (e.date > person.lastDate) {
        person.lastDate = e.date;
      }
      person.entries.push(e);
    }
  }

  const categoryRows = Array.from(catMap.values())
    .map((r) => ({
      ...r,
      dayAmount: roundMoney(r.dayAmount),
      monthAmount: roundMoney(r.monthAmount),
      totalAmount: roundMoney(r.totalAmount),
    }))
    .sort((a, b) => {
      if (a.dayAmount !== b.dayAmount) return b.dayAmount - a.dayAmount;
      if (a.monthAmount !== b.monthAmount) return b.monthAmount - a.monthAmount;
      return b.totalAmount - a.totalAmount;
    });

  let totalToReceive = 0;
  let totalToPay = 0;
  let unsettledPeopleCount = 0;

  const udharPeople = Array.from(personMap.values())
    .map((p) => {
      const net = roundMoney(p.netBalance);
      if (net > 0) {
        totalToReceive += net;
        unsettledPeopleCount += 1;
      } else if (net < 0) {
        totalToPay += Math.abs(net);
        unsettledPeopleCount += 1;
      }
      return {
        ...p,
        totalLent: roundMoney(p.totalLent),
        totalBorrowed: roundMoney(p.totalBorrowed),
        totalRepaidIn: roundMoney(p.totalRepaidIn),
        totalRepaidOut: roundMoney(p.totalRepaidOut),
        netBalance: net,
      };
    })
    .sort((a, b) => {
      const aOpen = Math.abs(a.netBalance) > 0 ? 1 : 0;
      const bOpen = Math.abs(b.netBalance) > 0 ? 1 : 0;
      if (aOpen !== bOpen) return bOpen - aOpen;
      if (Math.abs(a.netBalance) !== Math.abs(b.netBalance)) {
        return Math.abs(b.netBalance) - Math.abs(a.netBalance);
      }
      return b.lastDate.localeCompare(a.lastDate);
    });

  const dateGroups = Array.from(dateMap.values())
    .map((g) => ({ ...g, expenseTotal: roundMoney(g.expenseTotal) }))
    .sort((a, b) => b.date.localeCompare(a.date));

  return {
    daySpent: roundMoney(daySpent),
    dayExpenseCount,
    monthSpent: roundMoney(monthSpent),
    totalSpentAll: roundMoney(totalSpentAll),
    totalToReceive: roundMoney(totalToReceive),
    totalToPay: roundMoney(totalToPay),
    unsettledPeopleCount,
    categoryRows,
    udharPeople,
    personSuggestions: udharPeople.map((p) => p.personName),
    dateGroups,
  };
}
