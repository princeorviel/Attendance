import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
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
  ShopExpenseAccount,
  ShopExpenseEntry,
  ShopExpenseItem,
} from '../types';

const LOCAL_SHOP_EXPENSES_PREFIX = 'meri_hazri_shop_expenses_v1::';

export const DEFAULT_TEA_COFFEE_ITEMS: ShopExpenseItem[] = [
  { id: 'normal_tea', name: 'Normal Tea', unitLabel: 'cup', rate: 10 },
  { id: 'special_tea', name: 'Special Tea', unitLabel: 'cup', rate: 15 },
  { id: 'coffee', name: 'Coffee', unitLabel: 'cup', rate: 20 },
];

export interface ShopExpensePreset {
  id: string;
  name: string;
  shortLabel: string;
  unitLabel: string;
  unitRate: number;
  isUnitBased: boolean;
  items?: ShopExpenseItem[];
  helperText: string;
}

export const SHOP_EXPENSE_PRESETS: ShopExpensePreset[] = [
  {
    id: 'tea_coffee',
    name: 'Tea & Coffee',
    shortLabel: 'Tea & Coffee',
    unitLabel: 'cup',
    unitRate: 10,
    isUnitBased: true,
    items: DEFAULT_TEA_COFFEE_ITEMS,
    helperText:
      'Track Normal Tea, Special Tea & Coffee daily per cup and settle anytime.',
  },
  {
    id: 'transport',
    name: 'Transport & Freight',
    shortLabel: 'Transport & Freight',
    unitLabel: 'freight',
    unitRate: 0,
    isUnitBased: false,
    helperText:
      'Track daily parcels, LR numbers, pending lots, freight credit & auto cartage.',
  },
  {
    id: 'water',
    name: 'Drinking Water',
    shortLabel: 'Water Jar',
    unitLabel: 'jar',
    unitRate: 30,
    isUnitBased: true,
    items: [{ id: 'water_jar', name: 'Water Jar', unitLabel: 'jar', rate: 30 }],
    helperText: 'Track daily water jars with a running vendor balance.',
  },
  {
    id: 'snacks',
    name: 'Snacks & Refreshments',
    shortLabel: 'Snacks',
    unitLabel: 'plate',
    unitRate: 20,
    isUnitBased: true,
    items: [
      { id: 'snacks_plate', name: 'Snacks', unitLabel: 'plate', rate: 20 },
    ],
    helperText: 'Log daily office snacks and settle whenever convenient.',
  },
  {
    id: 'milk',
    name: 'Milk Supply',
    shortLabel: 'Milk',
    unitLabel: 'litre',
    unitRate: 60,
    isUnitBased: true,
    items: [{ id: 'milk_litre', name: 'Milk', unitLabel: 'litre', rate: 60 }],
    helperText: 'Per-litre daily milk log with cumulative balance.',
  },
  {
    id: 'general',
    name: 'Other Expenses',
    shortLabel: 'Other Expenses',
    unitLabel: '₹',
    unitRate: 0,
    isUnitBased: false,
    helperText: 'Enter direct ₹ amounts for miscellaneous daily shop expenses.',
  },
];

export interface ExpenseAccountSummary {
  totalExpense: number;
  totalPaid: number;
  balanceDue: number;
  totalQty: number;
  todayQty: number;
  todayExpense: number;
  todayPaid: number;
  monthQty: number;
  monthExpense: number;
  monthPaid: number;
  lastEntryDate: string | null;
}

export interface TransportCarrierSummary {
  transportName: string;
  totalFreight: number;
  creditFreight: number;
  paidOnDelivery: number;
  settlementPaid: number;
  balanceDue: number;
  totalCartage: number;
  shipmentCount: number;
  lastDate: string;
}

export interface TransportLedgerSummary {
  totalFreight: number;
  totalFreightPaid: number;
  totalFreightDue: number;
  totalCartage: number;
  todayFreight: number;
  todayCartage: number;
  monthFreight: number;
  monthCartage: number;
  pendingLotsCount: number;
  pendingShipmentsCount: number;
  carriers: TransportCarrierSummary[];
}

export const COMMON_TRANSPORT_CITIES: string[] = [
  'Delhi',
  'Surat',
  'Kolkata',
  'Mumbai',
  'Ahmedabad',
  'Jaipur',
  'Ludhiana',
  'Kanpur',
  'Indore',
  'Bhiwandi',
  'Tiruppur',
  'Panipat',
  'Bengaluru',
  'Hyderabad',
  'Pune',
  'Chennai',
  'Agra',
  'Varanasi',
  'Patna',
  'Nagpur',
  'Lucknow',
  'Raipur',
];

export function resolveEntryOriginCity(entry: ShopExpenseEntry): string {
  if (entry.originCity && entry.originCity.trim()) {
    return entry.originCity.trim();
  }
  const haystack = `${entry.partyName || ''} ${entry.note || ''}`.toLowerCase();
  if (haystack.trim()) {
    for (const city of COMMON_TRANSPORT_CITIES) {
      const regex = new RegExp(`\\b${city.toLowerCase()}\\b`, 'i');
      if (regex.test(haystack)) {
        return city;
      }
    }
  }
  return '';
}

export type TransportDateScope = 'day' | 'month_upto' | 'all_upto';

export interface TransportEntityBreakdown {
  key: string;
  name: string;
  subtitle: string;
  deliveriesCount: number;
  totalParcelsOrdered: number;
  parcelsReceived: number;
  parcelsPending: number;
  totalFreight: number;
  creditFreight: number;
  paidOnDelivery: number;
  settlementPaid: number;
  balanceDue: number;
  totalCartage: number;
  cities: string[];
  transports: string[];
  parties: string[];
  lastDate: string;
}

export interface TransportDayBucket {
  date: string;
  deliveriesCount: number;
  parcelsReceived: number;
  parcelsPending: number;
  freight: number;
  creditFreight: number;
  cartage: number;
  settlementPaid: number;
  entries: ShopExpenseEntry[];
}

export interface TransportHubReport {
  scope: TransportDateScope;
  selectedDate: string;
  deliveriesCount: number;
  totalParcelsOrdered: number;
  parcelsReceived: number;
  parcelsPending: number;
  pendingShipmentsCount: number;
  totalFreight: number;
  creditFreight: number;
  paidOnDelivery: number;
  settlementPaid: number;
  totalFreightPaid: number;
  balanceDue: number;
  totalCartage: number;
  totalLogisticsCost: number;
  avgCostPerParcel: number;
  byTransport: TransportEntityBreakdown[];
  byParty: TransportEntityBreakdown[];
  byCity: TransportEntityBreakdown[];
  byDay: TransportDayBucket[];
  filteredEntries: ShopExpenseEntry[];
  pendingEntries: ShopExpenseEntry[];
}

function isDateInTransportScope(
  dateKey: string,
  selectedDate: string,
  scope: TransportDateScope
): boolean {
  if (!dateKey || !selectedDate) return false;
  if (scope === 'day') return dateKey === selectedDate;
  if (scope === 'month_upto') {
    const ymPrefix = selectedDate.slice(0, 7);
    return dateKey.startsWith(ymPrefix) && dateKey <= selectedDate;
  }
  return dateKey <= selectedDate;
}

export function calculateTransportHubReport(
  account: ShopExpenseAccount,
  selectedDate: string,
  scope: TransportDateScope
): TransportHubReport {
  let deliveriesCount = 0;
  let totalParcelsOrdered = 0;
  let parcelsReceived = 0;
  let parcelsPending = 0;
  let pendingShipmentsCount = 0;
  let totalFreight = 0;
  let creditFreight = 0;
  let paidOnDelivery = 0;
  let settlementPaid = 0;
  let totalCartage = 0;

  const transportMap = new Map<
    string,
    TransportEntityBreakdown & {
      _citySet: Set<string>;
      _trSet: Set<string>;
      _partySet: Set<string>;
    }
  >();
  const partyMap = new Map<
    string,
    TransportEntityBreakdown & {
      _citySet: Set<string>;
      _trSet: Set<string>;
      _partySet: Set<string>;
    }
  >();
  const cityMap = new Map<
    string,
    TransportEntityBreakdown & {
      _citySet: Set<string>;
      _trSet: Set<string>;
      _partySet: Set<string>;
    }
  >();
  const dayMap = new Map<string, TransportDayBucket>();

  const ensureBucket = (
    map: typeof transportMap,
    rawName: string,
    fallback: string
  ) => {
    const clean = rawName.trim() || fallback;
    const key = clean.toLowerCase();
    let b = map.get(key);
    if (!b) {
      b = {
        key,
        name: clean,
        subtitle: '',
        deliveriesCount: 0,
        totalParcelsOrdered: 0,
        parcelsReceived: 0,
        parcelsPending: 0,
        totalFreight: 0,
        creditFreight: 0,
        paidOnDelivery: 0,
        settlementPaid: 0,
        balanceDue: 0,
        totalCartage: 0,
        cities: [],
        transports: [],
        parties: [],
        lastDate: '',
        _citySet: new Set<string>(),
        _trSet: new Set<string>(),
        _partySet: new Set<string>(),
      };
      map.set(key, b);
    }
    return b;
  };

  const ensureDay = (d: string): TransportDayBucket => {
    let bucket = dayMap.get(d);
    if (!bucket) {
      bucket = {
        date: d,
        deliveriesCount: 0,
        parcelsReceived: 0,
        parcelsPending: 0,
        freight: 0,
        creditFreight: 0,
        cartage: 0,
        settlementPaid: 0,
        entries: [],
      };
      dayMap.set(d, bucket);
    }
    return bucket;
  };

  const filteredEntries: ShopExpenseEntry[] = [];
  const pendingEntries: ShopExpenseEntry[] = [];

  for (const entry of account.entries || []) {
    const inScope = isDateInTransportScope(entry.date, selectedDate, scope);
    const hasLotReceipts =
      Array.isArray(entry.lotReceipts) && entry.lotReceipts.length > 0;

    // Also include split-lot arrivals whose subsequent receipt falls in the selected day/scope!
    const receiptsInScope = hasLotReceipts
      ? entry.lotReceipts!.filter((r) =>
          isDateInTransportScope(r.date, selectedDate, scope)
        )
      : [];

    if (!inScope && receiptsInScope.length === 0) {
      continue;
    }

    const transportName = (entry.transportName || '').trim() || 'General Transport';
    const partyName = (entry.partyName || '').trim() || 'Unspecified Party';
    const cityName = resolveEntryOriginCity(entry) || 'Unspecified City';

    if (entry.type === 'expense') {
      const entryAmt = inScope ? Number(entry.amount) || 0 : 0;

      // Cartage occurring specifically within the selected date/scope
      const scopedCartage = hasLotReceipts
        ? receiptsInScope.reduce((s, r) => s + (Number(r.cartage) || 0), 0)
        : inScope
          ? Number(entry.cartageAmount) || 0
          : 0;

      // Parcels received as of selectedDate (for upto scopes) or specifically on selectedDate (for day scope)
      const totalLots = Number(entry.totalLots) || 0;
      let scopedReceived = 0;
      let receivedUpToDate = 0;

      if (hasLotReceipts) {
        scopedReceived = receiptsInScope.reduce(
          (s, r) => s + (Number(r.qty) || 0),
          0
        );
        receivedUpToDate = entry.lotReceipts!
          .filter((r) => r.date && r.date <= selectedDate)
          .reduce((s, r) => s + (Number(r.qty) || 0), 0);
      } else if (totalLots > 0) {
        scopedReceived = inScope ? Number(entry.receivedLots) || 0 : 0;
        receivedUpToDate =
          entry.date && entry.date <= selectedDate
            ? Number(entry.receivedLots) || 0
            : 0;
      } else if (inScope) {
        // Entry didn't specify lot count — count as 1 parcel received
        scopedReceived = 1;
        receivedUpToDate = 1;
      }

      const orderedInScope = inScope ? (totalLots > 0 ? totalLots : 1) : 0;
      const pendingAsOfDate =
        inScope && totalLots > 0
          ? Math.max(0, Math.round((totalLots - receivedUpToDate) * 100) / 100)
          : 0;

      filteredEntries.push(entry);
      if (pendingAsOfDate > 0) {
        pendingEntries.push(entry);
        pendingShipmentsCount += 1;
      }

      if (inScope) deliveriesCount += 1;
      totalParcelsOrdered += orderedInScope;
      parcelsReceived += scopedReceived;
      parcelsPending += pendingAsOfDate;
      totalFreight += entryAmt;
      totalCartage += scopedCartage;

      if (entryAmt > 0) {
        if (entry.freightPaid) {
          paidOnDelivery += entryAmt;
        } else {
          creditFreight += entryAmt;
        }
      }

      // Update Transport, Party, and City entity buckets
      const trB = ensureBucket(transportMap, transportName, 'General Transport');
      const ptB = ensureBucket(partyMap, partyName, 'Unspecified Party');
      const ctB = ensureBucket(cityMap, cityName, 'Unspecified City');

      const updateEntity = (b: typeof trB) => {
        if (inScope) b.deliveriesCount += 1;
        b.totalParcelsOrdered += orderedInScope;
        b.parcelsReceived += scopedReceived;
        b.parcelsPending += pendingAsOfDate;
        b.totalFreight += entryAmt;
        b.totalCartage += scopedCartage;
        if (entryAmt > 0) {
          if (entry.freightPaid) b.paidOnDelivery += entryAmt;
          else b.creditFreight += entryAmt;
        }
        if (cityName !== 'Unspecified City') b._citySet.add(cityName);
        if (transportName) b._trSet.add(transportName);
        if (partyName !== 'Unspecified Party') b._partySet.add(partyName);
        if (entry.date && entry.date > b.lastDate) b.lastDate = entry.date;
      };

      updateEntity(trB);
      updateEntity(ptB);
      updateEntity(ctB);

      // Update Day Bucket
      const dayKey = inScope
        ? entry.date
        : receiptsInScope[receiptsInScope.length - 1]?.date || entry.date;
      const dayB = ensureDay(dayKey);
      if (inScope) dayB.deliveriesCount += 1;
      dayB.parcelsReceived += scopedReceived;
      dayB.parcelsPending += pendingAsOfDate;
      dayB.freight += entryAmt;
      if (entryAmt > 0 && !entry.freightPaid) dayB.creditFreight += entryAmt;
      dayB.cartage += scopedCartage;
      dayB.entries.push(entry);
    } else if (entry.type === 'payment' && inScope) {
      const payAmt = Number(entry.amount) || 0;
      filteredEntries.push(entry);
      settlementPaid += payAmt;

      const trB = ensureBucket(transportMap, transportName, 'General Transport');
      trB.settlementPaid += payAmt;
      if (entry.date && entry.date > trB.lastDate) trB.lastDate = entry.date;

      const dayB = ensureDay(entry.date);
      dayB.settlementPaid += payAmt;
      dayB.entries.push(entry);
    }
  }

  const finalizeBuckets = (
    map: typeof transportMap,
    mode: 'transport' | 'party' | 'city'
  ): TransportEntityBreakdown[] => {
    const out: TransportEntityBreakdown[] = [];
    map.forEach((b) => {
      const cities = Array.from(b._citySet);
      const transports = Array.from(b._trSet);
      const parties = Array.from(b._partySet);
      const subtitle =
        mode === 'transport'
          ? cities.length > 0
            ? cities.slice(0, 3).join(', ')
            : parties.slice(0, 2).join(', ')
          : mode === 'party'
            ? [cities[0], transports[0]].filter(Boolean).join(' · ')
            : `${parties.length} ${parties.length === 1 ? 'party' : 'parties'}${transports.length > 0 ? ` · ${transports.slice(0, 2).join(', ')}` : ''}`;

      out.push({
        key: b.key,
        name: b.name,
        subtitle,
        deliveriesCount: b.deliveriesCount,
        totalParcelsOrdered: Math.round(b.totalParcelsOrdered * 100) / 100,
        parcelsReceived: Math.round(b.parcelsReceived * 100) / 100,
        parcelsPending: Math.round(b.parcelsPending * 100) / 100,
        totalFreight: Math.round(b.totalFreight * 100) / 100,
        creditFreight: Math.round(b.creditFreight * 100) / 100,
        paidOnDelivery: Math.round(b.paidOnDelivery * 100) / 100,
        settlementPaid: Math.round(b.settlementPaid * 100) / 100,
        balanceDue: Math.round((b.creditFreight - b.settlementPaid) * 100) / 100,
        totalCartage: Math.round(b.totalCartage * 100) / 100,
        cities,
        transports,
        parties,
        lastDate: b.lastDate,
      });
    });

    out.sort((a, b) => {
      if (mode === 'transport' && b.balanceDue !== a.balanceDue) {
        return b.balanceDue - a.balanceDue;
      }
      if (b.parcelsReceived !== a.parcelsReceived) {
        return b.parcelsReceived - a.parcelsReceived;
      }
      return b.totalFreight - a.totalFreight;
    });
    return out;
  };

  const byDay = Array.from(dayMap.values())
    .map((d) => ({
      ...d,
      parcelsReceived: Math.round(d.parcelsReceived * 100) / 100,
      parcelsPending: Math.round(d.parcelsPending * 100) / 100,
      freight: Math.round(d.freight * 100) / 100,
      creditFreight: Math.round(d.creditFreight * 100) / 100,
      cartage: Math.round(d.cartage * 100) / 100,
      settlementPaid: Math.round(d.settlementPaid * 100) / 100,
      entries: [...d.entries].sort(
        (a, b) => b.createdAt - a.createdAt || b.id - a.id
      ),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  const totalFreightPaid =
    Math.round((paidOnDelivery + settlementPaid) * 100) / 100;
  const balanceDue = Math.round((creditFreight - settlementPaid) * 100) / 100;
  const totalLogisticsCost =
    Math.round((totalFreight + totalCartage) * 100) / 100;
  const avgCostPerParcel =
    parcelsReceived > 0 ? Math.round(totalLogisticsCost / parcelsReceived) : 0;

  filteredEntries.sort((a, b) =>
    b.date !== a.date
      ? b.date.localeCompare(a.date)
      : b.createdAt - a.createdAt || b.id - a.id
  );
  pendingEntries.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

  return {
    scope,
    selectedDate,
    deliveriesCount,
    totalParcelsOrdered: Math.round(totalParcelsOrdered * 100) / 100,
    parcelsReceived: Math.round(parcelsReceived * 100) / 100,
    parcelsPending: Math.round(parcelsPending * 100) / 100,
    pendingShipmentsCount,
    totalFreight: Math.round(totalFreight * 100) / 100,
    creditFreight: Math.round(creditFreight * 100) / 100,
    paidOnDelivery: Math.round(paidOnDelivery * 100) / 100,
    settlementPaid: Math.round(settlementPaid * 100) / 100,
    totalFreightPaid,
    balanceDue,
    totalCartage: Math.round(totalCartage * 100) / 100,
    totalLogisticsCost,
    avgCostPerParcel,
    byTransport: finalizeBuckets(transportMap, 'transport'),
    byParty: finalizeBuckets(partyMap, 'party'),
    byCity: finalizeBuckets(cityMap, 'city'),
    byDay,
    filteredEntries,
    pendingEntries,
  };
}

export function isTransportExpenseAccount(
  account: Pick<ShopExpenseAccount, 'unitLabel' | 'id'>
): boolean {
  return (
    account.unitLabel === 'freight' ||
    account.id.startsWith('trp_') ||
    account.id === '__virtual_transport__'
  );
}

export function calculateTransportLedgerSummary(
  account: ShopExpenseAccount,
  todayKey: string,
  ymKey: string
): TransportLedgerSummary {
  let totalFreight = 0;
  let totalFreightPaid = 0;
  let totalCartage = 0;
  let todayFreight = 0;
  let todayCartage = 0;
  let monthFreight = 0;
  let monthCartage = 0;
  let pendingLotsCount = 0;
  let pendingShipmentsCount = 0;

  const carrierMap = new Map<string, TransportCarrierSummary>();

  const getCarrier = (rawName: string): TransportCarrierSummary => {
    const clean = rawName.trim() || 'General Transport';
    const key = clean.toLowerCase();
    let c = carrierMap.get(key);
    if (!c) {
      c = {
        transportName: clean,
        totalFreight: 0,
        creditFreight: 0,
        paidOnDelivery: 0,
        settlementPaid: 0,
        balanceDue: 0,
        totalCartage: 0,
        shipmentCount: 0,
        lastDate: '',
      };
      carrierMap.set(key, c);
    }
    return c;
  };

  for (const entry of account.entries || []) {
    const amt = Number(entry.amount) || 0;
    const hasLotReceipts =
      Array.isArray(entry.lotReceipts) && entry.lotReceipts.length > 0;
    const cartage = hasLotReceipts
      ? entry.lotReceipts!.reduce((s, r) => s + (Number(r.cartage) || 0), 0)
      : Number(entry.cartageAmount) || 0;

    const carrier = getCarrier(entry.transportName || 'General Transport');
    if (entry.date && entry.date > carrier.lastDate) {
      carrier.lastDate = entry.date;
    }

    if (entry.type === 'expense') {
      totalFreight += amt;
      totalCartage += cartage;
      carrier.totalFreight += amt;
      carrier.totalCartage += cartage;
      carrier.shipmentCount += 1;

      if (entry.freightPaid) {
        totalFreightPaid += amt;
        carrier.paidOnDelivery += amt;
      } else {
        carrier.creditFreight += amt;
      }

      if (entry.date === todayKey) {
        todayFreight += amt;
      }
      if (entry.date && entry.date.startsWith(ymKey)) {
        monthFreight += amt;
      }

      if (hasLotReceipts) {
        for (const r of entry.lotReceipts!) {
          const rc = Number(r.cartage) || 0;
          if (rc > 0) {
            if (r.date === todayKey) todayCartage += rc;
            if (r.date && r.date.startsWith(ymKey)) monthCartage += rc;
          }
        }
      } else if (cartage > 0) {
        if (entry.date === todayKey) todayCartage += cartage;
        if (entry.date && entry.date.startsWith(ymKey)) monthCartage += cartage;
      }

      const totLots = Number(entry.totalLots) || 0;
      const recLots = Number(entry.receivedLots) || 0;
      if (totLots > 0 && recLots < totLots) {
        pendingShipmentsCount += 1;
        pendingLotsCount += Math.round((totLots - recLots) * 100) / 100;
      }
    } else if (entry.type === 'payment') {
      totalFreightPaid += amt;
      carrier.settlementPaid += amt;
    }
  }

  const carriers = Array.from(carrierMap.values()).map((c) => ({
    ...c,
    totalFreight: Math.round(c.totalFreight * 100) / 100,
    creditFreight: Math.round(c.creditFreight * 100) / 100,
    paidOnDelivery: Math.round(c.paidOnDelivery * 100) / 100,
    settlementPaid: Math.round(c.settlementPaid * 100) / 100,
    balanceDue: Math.round((c.creditFreight - c.settlementPaid) * 100) / 100,
    totalCartage: Math.round(c.totalCartage * 100) / 100,
  }));

  carriers.sort((a, b) => {
    if (b.balanceDue !== a.balanceDue) return b.balanceDue - a.balanceDue;
    return b.lastDate.localeCompare(a.lastDate);
  });

  return {
    totalFreight: Math.round(totalFreight * 100) / 100,
    totalFreightPaid: Math.round(totalFreightPaid * 100) / 100,
    totalFreightDue: Math.round((totalFreight - totalFreightPaid) * 100) / 100,
    totalCartage: Math.round(totalCartage * 100) / 100,
    todayFreight: Math.round(todayFreight * 100) / 100,
    todayCartage: Math.round(todayCartage * 100) / 100,
    monthFreight: Math.round(monthFreight * 100) / 100,
    monthCartage: Math.round(monthCartage * 100) / 100,
    pendingLotsCount: Math.round(pendingLotsCount * 100) / 100,
    pendingShipmentsCount,
    carriers,
  };
}

export interface DailyExpenseSummaryRow {
  date: string;
  totalQty: number;
  totalExpense: number;
  totalPaid: number;
  entries: ShopExpenseEntry[];
}

export function getEffectiveAccountItems(
  account: ShopExpenseAccount
): ShopExpenseItem[] {
  if (!account.isUnitBased) return [];
  if (Array.isArray(account.items) && account.items.length > 0) {
    return account.items;
  }
  return [
    {
      id: 'default',
      name: account.name,
      unitLabel: account.unitLabel || 'unit',
      rate: account.unitRate || 0,
    },
  ];
}

export function getTodayQtyByItem(
  account: ShopExpenseAccount,
  todayKey: string
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const e of account.entries || []) {
    if (e.type !== 'expense' || e.date !== todayKey) continue;
    const key = e.itemId || 'default';
    counts[key] =
      Math.round(((counts[key] || 0) + (Number(e.qty) || 0)) * 100) / 100;
  }
  return counts;
}

export function calculateExpenseAccountSummary(
  account: ShopExpenseAccount,
  todayKey: string,
  ymKey: string
): ExpenseAccountSummary {
  let totalExpense = 0;
  let totalPaid = 0;
  let totalQty = 0;
  let todayQty = 0;
  let todayExpense = 0;
  let todayPaid = 0;
  let monthQty = 0;
  let monthExpense = 0;
  let monthPaid = 0;
  let lastEntryDate: string | null = null;

  const isTransport = isTransportExpenseAccount(account);

  for (const entry of account.entries || []) {
    const amt = Number(entry.amount) || 0;
    const qty = Number(entry.qty) || 0;
    if (entry.date && (!lastEntryDate || entry.date > lastEntryDate)) {
      lastEntryDate = entry.date;
    }
    if (entry.type === 'expense') {
      totalExpense += amt;
      totalQty += qty;
      if (isTransport && entry.freightPaid) {
        totalPaid += amt;
      }
      if (entry.date === todayKey) {
        todayExpense += amt;
        todayQty += qty;
        if (isTransport && entry.freightPaid) {
          todayPaid += amt;
        }
      }
      if (entry.date && entry.date.startsWith(ymKey)) {
        monthExpense += amt;
        monthQty += qty;
        if (isTransport && entry.freightPaid) {
          monthPaid += amt;
        }
      }
    } else if (entry.type === 'payment') {
      totalPaid += amt;
      if (entry.date === todayKey) {
        todayPaid += amt;
      }
      if (entry.date && entry.date.startsWith(ymKey)) {
        monthPaid += amt;
      }
    }
  }

  return {
    totalExpense: Math.round(totalExpense * 100) / 100,
    totalPaid: Math.round(totalPaid * 100) / 100,
    balanceDue: Math.round((totalExpense - totalPaid) * 100) / 100,
    totalQty: Math.round(totalQty * 100) / 100,
    todayQty: Math.round(todayQty * 100) / 100,
    todayExpense: Math.round(todayExpense * 100) / 100,
    todayPaid: Math.round(todayPaid * 100) / 100,
    monthQty: Math.round(monthQty * 100) / 100,
    monthExpense: Math.round(monthExpense * 100) / 100,
    monthPaid: Math.round(monthPaid * 100) / 100,
    lastEntryDate,
  };
}

export function groupExpenseEntriesByDate(
  entries: ShopExpenseEntry[]
): DailyExpenseSummaryRow[] {
  const map = new Map<string, DailyExpenseSummaryRow>();
  for (const entry of entries || []) {
    const d = entry.date || '';
    let bucket = map.get(d);
    if (!bucket) {
      bucket = {
        date: d,
        totalQty: 0,
        totalExpense: 0,
        totalPaid: 0,
        entries: [],
      };
      map.set(d, bucket);
    }
    bucket.entries.push(entry);
    if (entry.type === 'expense') {
      bucket.totalExpense += Number(entry.amount) || 0;
      bucket.totalQty += Number(entry.qty) || 0;
    } else {
      bucket.totalPaid += Number(entry.amount) || 0;
    }
  }
  const rows = Array.from(map.values());
  rows.sort((a, b) => b.date.localeCompare(a.date));
  for (const row of rows) {
    row.entries.sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);
    row.totalExpense = Math.round(row.totalExpense * 100) / 100;
    row.totalPaid = Math.round(row.totalPaid * 100) / 100;
    row.totalQty = Math.round(row.totalQty * 100) / 100;
  }
  return rows;
}

export function makeExpenseAccountId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `exp_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function makeExpenseItemId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 24);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${slug || 'item'}_${rand}`;
}

function sanitizeExpenseId(raw: string): string {
  const clean = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  return clean || makeExpenseAccountId();
}

function sanitizeItemsForStorage(
  items: ShopExpenseItem[] | undefined
): ShopExpenseItem[] | undefined {
  if (!Array.isArray(items) || items.length === 0) return undefined;
  return items.slice(0, 30).map((item, idx) => {
    const rateRaw = Number(item.rate);
    const rate =
      Number.isFinite(rateRaw) && rateRaw >= 0 && rateRaw <= 100000
        ? Math.round(rateRaw * 100) / 100
        : 0;
    const cleanName = (item.name || `Item ${idx + 1}`).trim().slice(0, 60);
    return {
      id:
        (item.id || `item_${idx + 1}`)
          .replace(/[^a-zA-Z0-9_-]/g, '')
          .slice(0, 48) || `item_${idx + 1}`,
      name: cleanName || `Item ${idx + 1}`,
      unitLabel: (item.unitLabel || 'cup').trim().slice(0, 20) || 'cup',
      rate,
    };
  });
}

function sanitizeEntriesForStorage(
  entries: ShopExpenseEntry[]
): ShopExpenseEntry[] {
  if (!Array.isArray(entries)) return [];
  return entries.slice(-2000).map((e, idx) => {
    const clean: ShopExpenseEntry = {
      id: Number(e.id) || Date.now() + idx,
      type: e.type === 'payment' ? 'payment' : 'expense',
      date: typeof e.date === 'string' ? e.date.slice(0, 10) : '',
      amount: Math.max(0, Math.round((Number(e.amount) || 0) * 100) / 100),
      createdAt: Number(e.createdAt) || Date.now(),
    };
    if (typeof e.itemId === 'string' && e.itemId.trim()) {
      clean.itemId = e.itemId.trim().slice(0, 48);
    }
    if (typeof e.itemName === 'string' && e.itemName.trim()) {
      clean.itemName = e.itemName.trim().slice(0, 60);
    }
    if (typeof e.qty === 'number' && Number.isFinite(e.qty) && e.qty > 0) {
      clean.qty = Math.round(e.qty * 100) / 100;
    }
    if (
      typeof e.unitRate === 'number' &&
      Number.isFinite(e.unitRate) &&
      e.unitRate >= 0
    ) {
      clean.unitRate = Math.round(e.unitRate * 100) / 100;
    }
    const note = (e.note || '').trim().slice(0, 140);
    if (note) {
      clean.note = note;
    }
    if (typeof e.transportName === 'string' && e.transportName.trim()) {
      clean.transportName = e.transportName.trim().slice(0, 80);
    }
    if (typeof e.lrNumber === 'string' && e.lrNumber.trim()) {
      clean.lrNumber = e.lrNumber.trim().slice(0, 48);
    }
    if (typeof e.partyName === 'string' && e.partyName.trim()) {
      clean.partyName = e.partyName.trim().slice(0, 80);
    }
    if (typeof e.originCity === 'string' && e.originCity.trim()) {
      clean.originCity = e.originCity.trim().slice(0, 48);
    }
    if (typeof e.freightPaid === 'boolean') {
      clean.freightPaid = e.freightPaid;
    }
    if (
      typeof e.cartageAmount === 'number' &&
      Number.isFinite(e.cartageAmount) &&
      e.cartageAmount > 0
    ) {
      clean.cartageAmount = Math.round(e.cartageAmount * 100) / 100;
    }
    if (
      typeof e.totalLots === 'number' &&
      Number.isFinite(e.totalLots) &&
      e.totalLots > 0
    ) {
      clean.totalLots = Math.round(e.totalLots * 100) / 100;
    }
    if (
      typeof e.receivedLots === 'number' &&
      Number.isFinite(e.receivedLots) &&
      e.receivedLots >= 0
    ) {
      clean.receivedLots = Math.round(e.receivedLots * 100) / 100;
    }
    if (Array.isArray(e.lotReceipts) && e.lotReceipts.length > 0) {
      clean.lotReceipts = e.lotReceipts.slice(0, 50).map((r) => {
        const rec: {
          date: string;
          qty: number;
          cartage?: number;
          note?: string;
        } = {
          date: typeof r.date === 'string' ? r.date.slice(0, 10) : '',
          qty: Math.max(0, Math.round((Number(r.qty) || 0) * 100) / 100),
        };
        if (
          typeof r.cartage === 'number' &&
          Number.isFinite(r.cartage) &&
          r.cartage > 0
        ) {
          rec.cartage = Math.round(r.cartage * 100) / 100;
        }
        const rn = (r.note || '').trim().slice(0, 80);
        if (rn) rec.note = rn;
        return rec;
      });
    }
    return clean;
  });
}

export function sanitizeShopExpenseAccount(
  raw: Partial<ShopExpenseAccount>
): ShopExpenseAccount {
  const isUnitBased = raw.isUnitBased !== false;
  const cleanItems = isUnitBased ? sanitizeItemsForStorage(raw.items) : undefined;
  const unitRateRaw = Number(raw.unitRate);
  const fallbackRate = cleanItems?.[0]?.rate ?? 0;
  const unitRate =
    Number.isFinite(unitRateRaw) && unitRateRaw >= 0 && unitRateRaw <= 100000
      ? Math.round(unitRateRaw * 100) / 100
      : fallbackRate;
  const now = Date.now();
  const out: ShopExpenseAccount = {
    id: sanitizeExpenseId(raw.id || ''),
    name: (raw.name || 'Tea & Coffee').trim().slice(0, 80) || 'Tea & Coffee',
    unitLabel:
      (raw.unitLabel || cleanItems?.[0]?.unitLabel || (isUnitBased ? 'cup' : '₹'))
        .trim()
        .slice(0, 24) || (isUnitBased ? 'cup' : '₹'),
    unitRate: isUnitBased ? (unitRate || fallbackRate) : 0,
    isUnitBased,
    entries: sanitizeEntriesForStorage(raw.entries || []),
    createdAt: Number(raw.createdAt) || now,
    updatedAt: Number(raw.updatedAt) || now,
  };
  if (cleanItems && cleanItems.length > 0) {
    out.items = cleanItems;
  }
  return out;
}

export function loadLocalShopExpenses(shopKey: string): ShopExpenseAccount[] {
  if (!shopKey) return [];
  try {
    const raw = localStorage.getItem(`${LOCAL_SHOP_EXPENSES_PREFIX}${shopKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => sanitizeShopExpenseAccount(item))
      .sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

export function saveLocalShopExpenses(
  shopKey: string,
  accounts: ShopExpenseAccount[]
): void {
  if (!shopKey) return;
  try {
    const clean = accounts.map((a) => sanitizeShopExpenseAccount(a));
    localStorage.setItem(
      `${LOCAL_SHOP_EXPENSES_PREFIX}${shopKey}`,
      JSON.stringify(clean)
    );
  } catch {
    // ignore storage quota errors
  }
}

function timestampToMs(val: unknown, fallback: number): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'toMillis' in val) {
    try {
      return (val as { toMillis: () => number }).toMillis();
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function subscribeShopExpenseAccounts(
  shopId: string,
  onData: (accounts: ShopExpenseAccount[]) => void
): () => void {
  const path = `shops/${shopId}/expenseAccounts`;
  const colRef = collection(db, 'shops', shopId, 'expenseAccounts');
  return onSnapshot(
    colRef,
    (snap) => {
      const list: ShopExpenseAccount[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const now = Date.now();
        list.push(
          sanitizeShopExpenseAccount({
            id: (typeof d.expenseId === 'string' && d.expenseId) || docSnap.id,
            name: typeof d.name === 'string' ? d.name : 'Tea & Coffee',
            unitLabel: typeof d.unitLabel === 'string' ? d.unitLabel : 'cup',
            unitRate: typeof d.unitRate === 'number' ? d.unitRate : 0,
            isUnitBased: Boolean(d.isUnitBased),
            items: Array.isArray(d.items)
              ? (d.items as ShopExpenseItem[])
              : undefined,
            entries: Array.isArray(d.entries)
              ? (d.entries as ShopExpenseEntry[])
              : [],
            createdAt: timestampToMs(d.createdAt, now),
            updatedAt: timestampToMs(d.updatedAt, now),
          })
        );
      });
      list.sort((a, b) => a.createdAt - b.createdAt);
      onData(list);
    },
    (err) => {
      if (isOfflineFirestoreError(err)) return;
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function createShopExpenseAccountCloud(
  shopId: string,
  ownerUid: string,
  account: ShopExpenseAccount
): Promise<void> {
  const clean = sanitizeShopExpenseAccount(account);
  const path = `shops/${shopId}/expenseAccounts/${clean.id}`;
  const payload: Record<string, unknown> = {
    expenseId: clean.id,
    shopId,
    ownerUid,
    name: clean.name,
    unitLabel: clean.unitLabel,
    unitRate: clean.unitRate,
    isUnitBased: clean.isUnitBased,
    entries: clean.entries,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (clean.items && clean.items.length > 0) {
    payload.items = clean.items;
  }
  try {
    await setDoc(doc(db, 'shops', shopId, 'expenseAccounts', clean.id), payload);
  } catch (err) {
    if (isOfflineFirestoreError(err)) return;
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateShopExpenseAccountCloud(
  shopId: string,
  account: ShopExpenseAccount
): Promise<void> {
  const clean = sanitizeShopExpenseAccount(account);
  const path = `shops/${shopId}/expenseAccounts/${clean.id}`;
  const payload: Record<string, unknown> = {
    name: clean.name,
    unitLabel: clean.unitLabel,
    unitRate: clean.unitRate,
    isUnitBased: clean.isUnitBased,
    items: clean.items || [],
    entries: clean.entries,
    updatedAt: serverTimestamp(),
  };
  try {
    await updateDoc(
      doc(db, 'shops', shopId, 'expenseAccounts', clean.id),
      payload
    );
  } catch (err) {
    if (isOfflineFirestoreError(err)) return;
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteShopExpenseAccountCloud(
  shopId: string,
  expenseId: string
): Promise<void> {
  const cleanId = sanitizeExpenseId(expenseId);
  const path = `shops/${shopId}/expenseAccounts/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'shops', shopId, 'expenseAccounts', cleanId));
  } catch (err) {
    if (isOfflineFirestoreError(err)) return;
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
