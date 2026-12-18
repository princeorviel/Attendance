import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  DoorOpen,
  IndianRupee,
  LogOut,
  MonitorSmartphone,
  Moon,
  Pencil,
  Plus,
  Receipt,
  Sun,
  Trash2,
  UserCircle2,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { DeveloperStaffInspectorModal } from '../DeveloperStaffInspectorModal';
import {
  applyInspectorAccountToLandlord,
  landlordRoomsToInspectorEntries,
} from '../../utils/staffInspectorAdapter';
import { BusinessSetupProfile, ThemeMode } from '../../types';
import { MONTH_NAMES, formatRs } from '../../utils/hazri';
import {
  LandlordExpense,
  LandlordRoom,
  LandlordWorkspaceData,
  loadLandlordWorkspace,
  saveLandlordWorkspace,
  todayIso,
} from '../../utils/workspaceStore';
import { evaluateBusinessCompliance } from '../../utils/businessCompliance';
import {
  FloatingProfileEditPopup,
  type UnifiedCloudProfileBridge,
} from '../FloatingProfileEditPopup';
import {
  FLOATING_INPUT_CLASS,
  FLOATING_SELECT_CLASS,
  FloatingFieldPill,
  FloatingHeaderRow,
  FloatingPopupOverlay,
  FloatingPrimaryCta,
  FloatingSecondaryPill,
  floatingPillToggleClass,
} from '../FloatingGlassPrimitives';

type LandlordTab = 'rooms' | 'rent' | 'expenses' | 'profile';

interface LandlordWorkspaceProps {
  businessProfile?: BusinessSetupProfile | null;
  leakedShopNames?: string[];
  initialTab?: LandlordTab;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSwitchBusiness: () => void;
  onSignOut: () => Promise<void> | void;
  onUpdateBusinessProfile?: (next: BusinessSetupProfile) => void;
  cloudProfileBridge?: UnifiedCloudProfileBridge | null;
  canInspectStaff?: boolean;
  onOpenSyncSandbox?: () => void;
}

function getRoomElectricityBill(room: LandlordRoom): { units: number; amount: number } {
  const units = Math.max(0, (room.currMeterReading || 0) - (room.prevMeterReading || 0));
  return { units, amount: Math.round(units * (room.meterRatePerUnit || 0)) };
}

export const LandlordWorkspace: React.FC<LandlordWorkspaceProps> = ({
  businessProfile,
  leakedShopNames = [],
  initialTab,
  theme,
  onToggleTheme,
  onSwitchBusiness,
  onSignOut,
  onUpdateBusinessProfile,
  cloudProfileBridge = null,
  canInspectStaff = false,
  onOpenSyncSandbox,
}) => {
  const [data, setData] = useState<LandlordWorkspaceData>(() =>
    loadLandlordWorkspace(businessProfile, leakedShopNames)
  );
  const [inspectorState, setInspectorState] = useState<{
    open: boolean;
    staffId?: string;
  }>({ open: false });
  const inspectorEntries = useMemo(
    () => landlordRoomsToInspectorEntries(data, businessProfile),
    [data, businessProfile]
  );
  const [activeTab, setActiveTab] = useState<LandlordTab>(initialTab || 'rooms');
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());
  const [roomFilter, setRoomFilter] = useState<'all' | 'occupied' | 'vacant' | 'due'>('all');
  const [toast, setToast] = useState<string | null>(null);

  // Add / Edit Room Sheet
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [roomNo, setRoomNo] = useState('');
  const [floor, setFloor] = useState('Ground Floor');
  const [unitType, setUnitType] = useState<LandlordRoom['unitType']>('Room');
  const [occupied, setOccupied] = useState(true);
  const [tenantName, setTenantName] = useState('');
  const [tenantPhone, setTenantPhone] = useState('');
  const [monthlyRent, setMonthlyRent] = useState('6500');
  const [securityDeposit, setSecurityDeposit] = useState('13000');
  const [dueDay, setDueDay] = useState('5');
  const [meterRate, setMeterRate] = useState('8');
  const [prevMeter, setPrevMeter] = useState('0');
  const [currMeter, setCurrMeter] = useState('0');
  const [waterMaint, setWaterMaint] = useState('200');

  // Inline Collect Rent / Meter Drawer
  const [collectRoomId, setCollectRoomId] = useState<string | null>(null);
  const [collectAmt, setCollectAmt] = useState('');
  const [collectMode, setCollectMode] = useState<'UPI' | 'Cash' | 'Bank'>('UPI');
  const [collectNote, setCollectNote] = useState('');

  const [meterRoomId, setMeterRoomId] = useState<string | null>(null);
  const [newMeterReading, setNewMeterReading] = useState('');

  // Receipt Modal
  const [receiptRoomId, setReceiptRoomId] = useState<string | null>(null);

  // Add Expense Form
  const [expOpen, setExpOpen] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState<LandlordExpense['category']>('Repair');
  const [expAmount, setExpAmount] = useState('');

  // Profile Edit Popup State
  const [profileEditOpen, setProfileEditOpen] = useState(false);

  useEffect(() => {
    setData(loadLandlordWorkspace(businessProfile, leakedShopNames));
  }, [businessProfile?.updatedAt]);

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2600);
  };

  const landlordCompliance = useMemo(() => {
    if (!businessProfile) return null;
    const maxRent = Math.max(
      businessProfile.maxStaffSalary || 0,
      ...data.rooms.map((r) => r.monthlyRent || 0)
    );
    const evalRes = evaluateBusinessCompliance({
      businessTypeId: 'landlord',
      businessSubType: businessProfile.businessSubType || data.propertyType,
      maxStaffCount: Math.max(businessProfile.maxStaffCount || 1, data.rooms.length),
      maxStaffSalary: maxRent,
      stateCode: businessProfile.stateCode,
    });
    return {
      stateName: businessProfile.stateName,
      applied: evalRes.items.filter((it) => it.applies),
    };
  }, [businessProfile, data.propertyType, data.rooms]);

  const persist = (next: LandlordWorkspaceData) => {
    setData(next);
    saveLandlordWorkspace(next);
  };

  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

  const roomFinancials = useMemo(() => {
    return data.rooms.map((room) => {
      const elec = getRoomElectricityBill(room);
      const totalBill = room.occupied
        ? (room.monthlyRent || 0) + elec.amount + (room.waterOrMaintCharge || 0)
        : 0;
      const monthPayments = data.payments.filter(
        (p) => p.roomId === room.id && p.monthKey === monthKey
      );
      const paid = monthPayments.reduce((sum, p) => sum + p.amount, 0);
      const due = Math.max(0, totalBill - paid);
      const status: 'vacant' | 'paid' | 'partial' | 'due' = !room.occupied
        ? 'vacant'
        : totalBill > 0 && due <= 0
          ? 'paid'
          : paid > 0
            ? 'partial'
            : 'due';
      return { room, elec, totalBill, paid, due, status, monthPayments };
    });
  }, [data.rooms, data.payments, monthKey]);

  const summary = useMemo(() => {
    let occupiedCount = 0;
    let vacantCount = 0;
    let paidRooms = 0;
    let dueRooms = 0;
    let totalExpected = 0;
    let totalCollected = 0;
    let totalDeposits = 0;
    for (const r of roomFinancials) {
      if (r.room.occupied) {
        occupiedCount += 1;
        totalExpected += r.totalBill;
        totalCollected += r.paid;
        totalDeposits += r.room.securityDeposit || 0;
        if (r.status === 'paid') paidRooms += 1;
        else dueRooms += 1;
      } else {
        vacantCount += 1;
      }
    }
    const monthExpenses = data.expenses
      .filter((e) => e.date.startsWith(monthKey))
      .reduce((sum, e) => sum + e.amount, 0);
    const pct =
      totalExpected > 0
        ? Math.min(100, Math.round((totalCollected / totalExpected) * 100))
        : 0;
    return {
      occupiedCount,
      vacantCount,
      paidRooms,
      dueRooms,
      totalExpected,
      totalCollected,
      totalPending: Math.max(0, totalExpected - totalCollected),
      totalDeposits,
      monthExpenses,
      netIncome: totalCollected - monthExpenses,
      pct,
    };
  }, [roomFinancials, data.expenses, monthKey]);

  const filteredRooms = useMemo(() => {
    if (roomFilter === 'occupied') return roomFinancials.filter((r) => r.room.occupied);
    if (roomFilter === 'vacant') return roomFinancials.filter((r) => !r.room.occupied);
    if (roomFilter === 'due')
      return roomFinancials.filter((r) => r.room.occupied && r.due > 0);
    return roomFinancials;
  }, [roomFinancials, roomFilter]);

  const openAddRoom = () => {
    const nextNum = data.rooms.length + 1;
    setEditingRoomId(null);
    setRoomNo(`Room ${100 + nextNum}`);
    setFloor('Ground Floor');
    setUnitType('Room');
    setOccupied(true);
    setTenantName('');
    setTenantPhone('');
    setMonthlyRent(String(businessProfile?.maxStaffSalary || 6500));
    setSecurityDeposit(String((businessProfile?.maxStaffSalary || 6500) * 2));
    setDueDay('5');
    setMeterRate('8');
    setPrevMeter('0');
    setCurrMeter('0');
    setWaterMaint('200');
    setRoomModalOpen(true);
  };

  const openEditRoom = (room: LandlordRoom) => {
    setEditingRoomId(room.id);
    setRoomNo(room.roomNo);
    setFloor(room.floor);
    setUnitType(room.unitType);
    setOccupied(room.occupied);
    setTenantName(room.tenantName);
    setTenantPhone(room.tenantPhone);
    setMonthlyRent(String(room.monthlyRent));
    setSecurityDeposit(String(room.securityDeposit));
    setDueDay(String(room.dueDay));
    setMeterRate(String(room.meterRatePerUnit));
    setPrevMeter(String(room.prevMeterReading));
    setCurrMeter(String(room.currMeterReading));
    setWaterMaint(String(room.waterOrMaintCharge));
    setRoomModalOpen(true);
  };

  const handleSaveRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanRoomNo = roomNo.trim();
    if (!cleanRoomNo) {
      showToast('Room / Unit number is required');
      return;
    }
    const nextRoom: LandlordRoom = {
      id: editingRoomId || `rm_${Date.now()}`,
      roomNo: cleanRoomNo,
      floor: floor.trim() || 'Ground Floor',
      unitType,
      occupied,
      tenantName: occupied ? tenantName.trim() || 'Tenant' : '',
      tenantPhone: occupied ? tenantPhone.trim() : '',
      monthlyRent: Math.max(0, Number(monthlyRent) || 0),
      securityDeposit: Math.max(0, Number(securityDeposit) || 0),
      dueDay: Math.min(28, Math.max(1, Number(dueDay) || 5)),
      meterRatePerUnit: Math.max(0, Number(meterRate) || 0),
      prevMeterReading: Math.max(0, Number(prevMeter) || 0),
      currMeterReading: Math.max(0, Number(currMeter) || 0),
      waterOrMaintCharge: Math.max(0, Number(waterMaint) || 0),
      moveInDate: todayIso(),
    };
    const nextRooms = editingRoomId
      ? data.rooms.map((r) => (r.id === editingRoomId ? nextRoom : r))
      : [...data.rooms, nextRoom];
    persist({ ...data, rooms: nextRooms });
    setRoomModalOpen(false);
    showToast(editingRoomId ? `${cleanRoomNo} updated` : `${cleanRoomNo} added`);
  };

  const handleDeleteRoom = (roomId: string) => {
    persist({
      ...data,
      rooms: data.rooms.filter((r) => r.id !== roomId),
      payments: data.payments.filter((p) => p.roomId !== roomId),
    });
    setRoomModalOpen(false);
    showToast('Unit removed');
  };

  const handleCollectRent = (e: React.FormEvent, room: LandlordRoom) => {
    e.preventDefault();
    const amt = Math.round(Number(collectAmt) || 0);
    if (amt <= 0) {
      showToast('Enter a valid amount');
      return;
    }
    const payment = {
      id: `pay_${Date.now()}`,
      roomId: room.id,
      monthKey,
      amount: amt,
      mode: collectMode,
      date: todayIso(),
      note: collectNote.trim() || `${MONTH_NAMES[monthIndex]} Rent`,
    };
    persist({ ...data, payments: [payment, ...data.payments] });
    setCollectRoomId(null);
    setCollectAmt('');
    setCollectNote('');
    showToast(`Collected ${formatRs(amt)} from ${room.tenantName || room.roomNo}`);
  };

  const handleUpdateMeter = (e: React.FormEvent, room: LandlordRoom) => {
    e.preventDefault();
    const reading = Number(newMeterReading);
    if (!Number.isFinite(reading) || reading < room.prevMeterReading) {
      showToast(`Reading must be ≥ ${room.prevMeterReading}`);
      return;
    }
    persist({
      ...data,
      rooms: data.rooms.map((r) =>
        r.id === room.id ? { ...r, currMeterReading: reading } : r
      ),
    });
    setMeterRoomId(null);
    setNewMeterReading('');
    showToast(`Bijli meter updated for ${room.roomNo}`);
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(expAmount) || 0);
    if (!expTitle.trim() || amt <= 0) {
      showToast('Enter expense title and amount');
      return;
    }
    const item: LandlordExpense = {
      id: `exp_${Date.now()}`,
      title: expTitle.trim(),
      category: expCategory,
      amount: amt,
      date: todayIso(),
    };
    persist({ ...data, expenses: [item, ...data.expenses] });
    setExpTitle('');
    setExpAmount('');
    setExpOpen(false);
    showToast(`Expense ${formatRs(amt)} saved`);
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(year, monthIndex + delta, 1);
    setYear(d.getFullYear());
    setMonthIndex(d.getMonth());
  };

  const activeReceipt = receiptRoomId
    ? roomFinancials.find((r) => r.room.id === receiptRoomId) || null
    : null;

  const receiptText = activeReceipt
    ? [
        `RENT RECEIPT — ${data.propertyName}`,
        `Month: ${MONTH_NAMES[monthIndex]} ${year}`,
        `Unit: ${activeReceipt.room.roomNo} (${activeReceipt.room.unitType})`,
        `Tenant: ${activeReceipt.room.tenantName}`,
        `--------------------------`,
        `Monthly Rent: ${formatRs(activeReceipt.room.monthlyRent)}`,
        activeReceipt.elec.amount > 0
          ? `Electricity (${activeReceipt.elec.units} units × ₹${activeReceipt.room.meterRatePerUnit}): ${formatRs(activeReceipt.elec.amount)}`
          : null,
        activeReceipt.room.waterOrMaintCharge > 0
          ? `Water / Maintenance: ${formatRs(activeReceipt.room.waterOrMaintCharge)}`
          : null,
        `Total Bill: ${formatRs(activeReceipt.totalBill)}`,
        `Paid: ${formatRs(activeReceipt.paid)}`,
        `Balance Due: ${formatRs(activeReceipt.due)}`,
        `Landlord: ${data.ownerName}`,
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-stone-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Compact Landlord Top Bar */}
      <header className="pt-safe z-30 shrink-0 border-b border-amber-200/70 bg-white/95 backdrop-blur-md dark:border-amber-900/40 dark:bg-slate-900/95">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white">
              <Building2 className="h-4 w-4" />
            </span>
            <span className="font-display truncate text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              RentBook
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {canInspectStaff && (
              <button
                type="button"
                onClick={() => setInspectorState({ open: true })}
                title="Tenant / Member Live View (Mobile & Desktop)"
                aria-label="Tenant Live View (Mobile & Desktop)"
                className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <MonitorSmartphone className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={openAddRoom}
              className="touch-manipulation inline-flex h-9 items-center gap-1 rounded-xl bg-amber-600 px-3 text-xs font-bold text-white transition-colors hover:bg-amber-700 active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">Add Room</span>
            </button>
            <button
              type="button"
              onClick={onSwitchBusiness}
              title="Switch Business Type"
              aria-label="Switch Business Type"
              className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-4">
          <div className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg dark:bg-amber-600">
            {toast}
          </div>
        </div>
      )}

      {/* Main Scrollable Area */}
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
        <div className="mx-auto w-full max-w-2xl space-y-4 px-4 pt-3.5 pb-24">
          {/* ===================== TAB 1: ROOMS & OCCUPANCY ===================== */}
          {activeTab === 'rooms' && (
            <>
              {/* Property Overview Banner */}
              <section className="overflow-hidden rounded-2xl border border-amber-200/80 bg-white shadow-2xs dark:border-amber-900/40 dark:bg-slate-900">
                <div className="bg-gradient-to-br from-amber-700 via-orange-700 to-amber-800 px-4 py-4 text-white">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-amber-100/90">
                        {businessProfile?.businessSubType || data.propertyType}
                        {data.city ? ` · ${data.city}` : ''}
                      </div>
                      <h1 className="font-display mt-0.5 truncate text-lg font-extrabold">
                        {data.propertyName}
                      </h1>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => shiftMonth(-1)}
                        aria-label="Previous month"
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <span className="min-w-[68px] text-center text-xs font-bold">
                        {MONTH_NAMES[monthIndex].slice(0, 3)} {year}
                      </span>
                      <button
                        type="button"
                        onClick={() => shiftMonth(1)}
                        aria-label="Next month"
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Rent Collection Progress */}
                  <div className="mt-4">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-amber-100">
                        Collected{' '}
                        <strong className="font-mono-num text-sm font-extrabold text-white tabular-nums">
                          {formatRs(summary.totalCollected)}
                        </strong>
                      </span>
                      <span className="font-mono-num text-amber-100 tabular-nums">
                        {summary.pct}% of {formatRs(summary.totalExpected)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-black/25">
                      <div
                        className="h-full rounded-full bg-white transition-all duration-300"
                        style={{ width: `${summary.pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* 4 Clean Architectural Metric Cells */}
                <div className="grid grid-cols-4 divide-x divide-slate-100 py-3 text-center dark:divide-slate-800">
                  <div>
                    <div className="font-mono-num text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                      {summary.occupiedCount}/{data.rooms.length}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Occupied
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-num text-lg font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
                      {summary.paidRooms}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Rent Paid
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-num text-lg font-extrabold text-rose-600 tabular-nums dark:text-rose-400">
                      {summary.dueRooms}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Rent Due
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-num text-lg font-extrabold text-amber-700 tabular-nums dark:text-amber-400">
                      {summary.vacantCount}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Vacant
                    </div>
                  </div>
                </div>
                {landlordCompliance && landlordCompliance.applied.length > 0 && (
                  <div className="border-t border-slate-100 bg-amber-50/80 px-4 py-2 text-[11px] font-semibold text-amber-900 dark:border-slate-800 dark:bg-amber-950/30 dark:text-amber-200">
                    Auto-Tax ({landlordCompliance.stateName}):{' '}
                    {landlordCompliance.applied
                      .map((it) => `${it.title} (${it.rateSummary})`)
                      .join(' · ')}
                  </div>
                )}
              </section>

              {/* Filter Segmented Control */}
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Rooms &amp; Tenants
                </h2>
                <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800">
                  {(
                    [
                      ['all', 'All'],
                      ['due', 'Due'],
                      ['occupied', 'Occupied'],
                      ['vacant', 'Vacant'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setRoomFilter(k)}
                      className={`touch-manipulation rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        roomFilter === k
                          ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-950 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rooms List */}
              <div className="space-y-3">
                {filteredRooms.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white px-4 py-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                    No rooms match this filter. Tap &ldquo;Add Room&rdquo; to create one.
                  </div>
                ) : (
                  filteredRooms.map(({ room, elec, totalBill, paid, due, status }) => {
                    const isCollectOpen = collectRoomId === room.id;
                    const isMeterOpen = meterRoomId === room.id;
                    return (
                      <article
                        key={room.id}
                        className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <h3 className="font-display truncate text-base font-extrabold text-slate-900 dark:text-white">
                                {room.roomNo}
                              </h3>
                              <span
                                className={`text-xs font-bold ${
                                  status === 'vacant'
                                    ? 'text-slate-500 dark:text-slate-400'
                                    : status === 'paid'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : status === 'partial'
                                        ? 'text-amber-600 dark:text-amber-400'
                                        : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {status === 'vacant'
                                  ? 'Vacant'
                                  : status === 'paid'
                                    ? 'Paid'
                                    : status === 'partial'
                                      ? 'Partial'
                                      : 'Rent Due'}
                              </span>
                            </div>

                            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {room.unitType} · {room.floor} · Due {room.dueDay}th
                            </div>

                            {room.occupied ? (
                              <div className="mt-2 space-y-0.5 text-xs">
                                <div className="font-bold text-slate-900 dark:text-slate-100">
                                  {room.tenantName}
                                  {room.tenantPhone ? ` · ${room.tenantPhone}` : ''}
                                </div>
                                <div className="font-mono-num text-slate-600 tabular-nums dark:text-slate-300">
                                  Rent {formatRs(room.monthlyRent)}
                                  {elec.amount > 0
                                    ? ` + Bijli ${formatRs(elec.amount)} (${elec.units}u)`
                                    : ''}
                                  {room.waterOrMaintCharge > 0
                                    ? ` + Maint ${formatRs(room.waterOrMaintCharge)}`
                                    : ''}
                                </div>
                                {room.securityDeposit > 0 && (
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    Security Deposit: {formatRs(room.securityDeposit)}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                                Expected Rent: {formatRs(room.monthlyRent)}/mo · Ready for new tenant
                              </div>
                            )}
                          </div>

                          <div className="flex shrink-0 flex-col items-end gap-1.5">
                            {room.occupied && (
                              <div className="text-right">
                                <div className="font-mono-num text-base font-extrabold text-slate-900 tabular-nums dark:text-white">
                                  {due > 0 ? formatRs(due) : formatRs(totalBill)}
                                </div>
                                <div className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                                  {due > 0 ? `Pending · Paid ${formatRs(paid)}` : 'Settled'}
                                </div>
                              </div>
                            )}
                            <div className="flex items-center gap-1.5">
                              {canInspectStaff && room.occupied && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setInspectorState({ open: true, staffId: room.id })
                                  }
                                  title={`Live View: ${room.tenantName} (Mobile & Desktop)`}
                                  aria-label={`Live View ${room.tenantName}`}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                >
                                  <MonitorSmartphone className="h-3.5 w-3.5" />
                                  <span>Live</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditRoom(room)}
                                aria-label={`Edit ${room.roomNo}`}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                              >
                                <Pencil className="h-3 w-3" />
                                <span>{room.occupied ? 'Edit' : 'Assign Tenant'}</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Action Bar for Occupied Rooms */}
                        {room.occupied && (
                          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                            {due > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setMeterRoomId(null);
                                  if (isCollectOpen) {
                                    setCollectRoomId(null);
                                  } else {
                                    setCollectRoomId(room.id);
                                    setCollectAmt(String(due));
                                    setCollectNote('');
                                  }
                                }}
                                className="touch-manipulation inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 text-xs font-bold text-white hover:bg-amber-700"
                              >
                                <IndianRupee className="h-3.5 w-3.5" />
                                <span>Collect {formatRs(due)}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setCollectRoomId(null);
                                if (isMeterOpen) {
                                  setMeterRoomId(null);
                                } else {
                                  setMeterRoomId(room.id);
                                  setNewMeterReading(String(room.currMeterReading || 0));
                                }
                              }}
                              className="touch-manipulation inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                              <Zap className="h-3.5 w-3.5 text-amber-600" />
                              <span>Bijli Meter</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setReceiptRoomId(room.id)}
                              className="touch-manipulation inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                              <Receipt className="h-3.5 w-3.5 text-emerald-600" />
                              <span>Receipt</span>
                            </button>
                          </div>
                        )}

                        {/* Inline Collect Rent Form */}
                        {isCollectOpen && (
                          <form
                            onSubmit={(e) => handleCollectRent(e, room)}
                            className="mt-3 space-y-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900/50 dark:bg-amber-950/30"
                          >
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="number"
                                inputMode="numeric"
                                min={1}
                                required
                                value={collectAmt}
                                onChange={(e) => setCollectAmt(e.target.value)}
                                placeholder="Amount ₹"
                                className="h-10 rounded-xl border border-amber-200 bg-white px-3 font-mono-num text-sm font-bold text-slate-900 focus:border-amber-500 focus:outline-none dark:border-amber-800 dark:bg-slate-900 dark:text-white"
                              />
                              <div className="grid grid-cols-3 gap-1 rounded-xl bg-white p-1 dark:bg-slate-900">
                                {(['UPI', 'Cash', 'Bank'] as const).map((m) => (
                                  <button
                                    key={m}
                                    type="button"
                                    onClick={() => setCollectMode(m)}
                                    className={`rounded-lg text-[11px] font-bold ${
                                      collectMode === m
                                        ? 'bg-amber-600 text-white'
                                        : 'text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    {m}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={collectNote}
                                onChange={(e) => setCollectNote(e.target.value)}
                                placeholder="Note (optional)"
                                className="h-9 min-w-0 flex-1 rounded-xl border border-amber-200 bg-white px-3 text-xs text-slate-900 focus:outline-none dark:border-amber-800 dark:bg-slate-900 dark:text-white"
                              />
                              <button
                                type="submit"
                                className="h-9 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700"
                              >
                                Save Rent
                              </button>
                              <button
                                type="button"
                                onClick={() => setCollectRoomId(null)}
                                aria-label="Cancel"
                                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          </form>
                        )}

                        {/* Inline Electricity Meter Reading Form */}
                        {isMeterOpen && (
                          <form
                            onSubmit={(e) => handleUpdateMeter(e, room)}
                            className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60"
                          >
                            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                              Previous Reading: <span className="font-mono-num">{room.prevMeterReading}</span> units · Rate ₹{room.meterRatePerUnit}/unit
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                inputMode="numeric"
                                min={room.prevMeterReading}
                                required
                                value={newMeterReading}
                                onChange={(e) => setNewMeterReading(e.target.value)}
                                placeholder="Current reading"
                                className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 font-mono-num text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                              />
                              <button
                                type="submit"
                                className="h-10 rounded-xl bg-amber-600 px-4 text-xs font-bold text-white hover:bg-amber-700"
                              >
                                Update Bill
                              </button>
                            </div>
                            {Number(newMeterReading) > room.prevMeterReading && (
                              <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                                Calculated Bijli Bill: {Number(newMeterReading) - room.prevMeterReading} units × ₹{room.meterRatePerUnit} ={' '}
                                {formatRs(
                                  (Number(newMeterReading) - room.prevMeterReading) *
                                    room.meterRatePerUnit
                                )}
                              </div>
                            )}
                          </form>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            </>
          )}

          {/* ===================== TAB 2: RENT & BILLS ===================== */}
          {activeTab === 'rent' && (
            <>
              <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Rent Roll · {MONTH_NAMES[monthIndex]} {year}
                    </div>
                    <div className="font-mono-num mt-1 text-2xl font-extrabold text-rose-600 tabular-nums dark:text-rose-400">
                      {formatRs(summary.totalPending)}{' '}
                      <span className="font-sans text-xs font-semibold text-slate-500">
                        Pending
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => shiftMonth(-1)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => shiftMonth(1)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 divide-x divide-slate-100 rounded-xl border border-slate-100 bg-slate-50 py-2.5 text-center dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/50">
                  <div>
                    <div className="font-mono-num text-sm font-bold text-slate-900 tabular-nums dark:text-white">
                      {formatRs(summary.totalExpected)}
                    </div>
                    <div className="text-[11px] text-slate-500">Total Billed</div>
                  </div>
                  <div>
                    <div className="font-mono-num text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                      {formatRs(summary.totalCollected)}
                    </div>
                    <div className="text-[11px] text-slate-500">Collected</div>
                  </div>
                  <div>
                    <div className="font-mono-num text-sm font-bold text-amber-700 tabular-nums dark:text-amber-400">
                      {formatRs(summary.totalDeposits)}
                    </div>
                    <div className="text-[11px] text-slate-500">Deposits Held</div>
                  </div>
                </div>
              </section>

              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="border-b border-slate-100 px-4 py-3 text-xs font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                  Recent Rent Receipts ({data.payments.length})
                </div>
                {data.payments.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-slate-500">
                    No rent collected yet. Collect rent from the Rooms tab to generate receipts.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.payments.map((p) => {
                      const rm = data.rooms.find((r) => r.id === p.roomId);
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-3 px-4 py-3"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                              {rm ? `${rm.roomNo} · ${rm.tenantName}` : 'Tenant'}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {p.date} · {p.mode}
                              {p.note ? ` · ${p.note}` : ''}
                            </div>
                          </div>
                          <div className="font-mono-num shrink-0 text-sm font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
                            + {formatRs(p.amount)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}

          {/* ===================== TAB 3: PROPERTY EXPENSES ===================== */}
          {activeTab === 'expenses' && (
            <>
              <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Net Rental Income ({MONTH_NAMES[monthIndex]})
                    </div>
                    <div className="font-mono-num mt-0.5 text-2xl font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
                      {formatRs(summary.netIncome)}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Rent {formatRs(summary.totalCollected)} − Expenses{' '}
                      {formatRs(summary.monthExpenses)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpOpen((v) => !v)}
                    className="touch-manipulation inline-flex h-10 items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 text-xs font-bold text-white hover:bg-amber-700"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add Expense</span>
                  </button>
                </div>

                {expOpen && (
                  <form
                    onSubmit={handleAddExpense}
                    className="mt-4 space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800"
                  >
                    <input
                      type="text"
                      required
                      value={expTitle}
                      onChange={(e) => setExpTitle(e.target.value)}
                      placeholder="Expense title (e.g. Plumber repair, Water motor)"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={expCategory}
                        onChange={(e) =>
                          setExpCategory(e.target.value as LandlordExpense['category'])
                        }
                        className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      >
                        <option value="Repair">Repair</option>
                        <option value="Electricity">Electricity</option>
                        <option value="Water">Water</option>
                        <option value="Maintenance">Maintenance</option>
                        <option value="Tax">Property Tax</option>
                        <option value="Other">Other</option>
                      </select>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        required
                        value={expAmount}
                        onChange={(e) => setExpAmount(e.target.value)}
                        placeholder="Amount ₹"
                        className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono-num text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="h-10 w-full rounded-xl bg-slate-900 text-xs font-bold text-white dark:bg-amber-600"
                    >
                      Save Property Expense
                    </button>
                  </form>
                )}
              </section>

              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="border-b border-slate-100 px-4 py-3 text-xs font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                  Maintenance &amp; Expense Log ({data.expenses.length})
                </div>
                {data.expenses.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-slate-500">
                    No property expenses recorded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.expenses.map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {ex.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {ex.category} · {ex.date}
                          </div>
                        </div>
                        <div className="font-mono-num shrink-0 text-sm font-bold text-rose-600 tabular-nums dark:text-rose-400">
                          − {formatRs(ex.amount)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {/* ===================== TAB 4: PROFILE & SWITCHER ===================== */}
          {activeTab === 'profile' && (
            <div className="space-y-3.5">
              <section className="rounded-[28px] border border-slate-200/90 bg-white p-5 shadow-[0_14px_38px_-24px_rgba(15,23,42,0.18)] dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-amber-600 text-white ring-4 ring-amber-500/15">
                    <Building2 className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display truncate text-[20px] font-bold tracking-tight text-slate-900 dark:text-white">
                      {data.propertyName}
                    </h2>
                    <p className="mt-0.5 truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                      Landlord · {data.ownerName || 'Property Owner'}
                    </p>
                    {cloudProfileBridge?.isConnected &&
                      cloudProfileBridge.activeJoinCode && (
                        <button
                          type="button"
                          onClick={() => setProfileEditOpen(true)}
                          className="mt-1 inline-flex items-center gap-1 truncate font-mono text-[11px] font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                        >
                          <span className="h-2 w-2 rounded-full bg-emerald-500" />
                          <span>Online · {cloudProfileBridge.activeJoinCode}</span>
                        </button>
                      )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setProfileEditOpen(true)}
                    className="touch-manipulation inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-slate-200/90 bg-slate-50/90 px-3.5 text-xs font-bold text-slate-800 transition-all hover:bg-slate-100 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#ff2b7a]" />
                    <span>Edit</span>
                  </button>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Property Type
                      </div>
                      <div className="mt-0.5 truncate text-[13.5px] font-bold text-slate-900 dark:text-white">
                        {data.propertyType || 'Rooms / House'}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Location
                      </div>
                      <div className="mt-0.5 truncate text-[13.5px] font-bold text-slate-900 dark:text-white">
                        {data.city || 'Tap Edit to add city'}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800/80">
                    <div className="min-w-0 truncate text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {landlordCompliance && landlordCompliance.applied.length > 0
                        ? `Applied: ${landlordCompliance.applied.map((a) => a.shortLabel).join(' · ')}`
                        : 'Dedicated Rent & Bijli Workspace'}
                    </div>
                    <button
                      type="button"
                      onClick={() => setProfileEditOpen(true)}
                      className="touch-manipulation shrink-0 text-[11.5px] font-bold text-[#ff2b7a] hover:underline"
                    >
                      Edit Details
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 pt-3.5 text-center dark:divide-slate-800 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setActiveTab('rooms')}
                    className="touch-manipulation px-1.5"
                  >
                    <span className="font-mono-num block text-[15px] font-bold text-slate-900 tabular-nums dark:text-white">
                      {data.rooms.length}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">Total Rooms</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('rooms')}
                    className="touch-manipulation px-1.5"
                  >
                    <span className="font-mono-num block text-[15px] font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                      {data.rooms.filter((r) => r.occupied).length}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">Occupied</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('rent')}
                    className="touch-manipulation px-1.5"
                  >
                    <span className="font-mono-num block text-[15px] font-bold text-amber-600 tabular-nums dark:text-amber-400">
                      {formatRs(
                        data.rooms
                          .filter((r) => r.occupied)
                          .reduce((s, r) => s + (r.monthlyRent || 0), 0)
                      )}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">Monthly Rent</span>
                  </button>
                </div>
              </section>

              <FloatingProfileEditPopup
                open={profileEditOpen}
                onClose={() => setProfileEditOpen(false)}
                mode="business"
                businessTypeId="landlord"
                primaryLabel="Property / Building Name"
                primaryPlaceholder="जैसे: Sharma Niwas / Krishna PG"
                typeLabel="Property Type"
                typePlaceholder="जैसे: PG / Hostel, Rooms, Flats, Shops"
                cityLabel="City / District"
                ownerLabel="Landlord Name"
                initialValues={{
                  primaryName: data.propertyName,
                  businessType: data.propertyType || '',
                  city: data.city || '',
                  ownerName: data.ownerName || '',
                  phone: cloudProfileBridge?.defaultPhone || '',
                }}
                businessProfile={businessProfile}
                showPhone={true}
                showOwnerName={true}
                showCity={true}
                showType={true}
                onSwitchBusiness={onSwitchBusiness}
                cloudBridge={cloudProfileBridge}
                saveButtonLabel="Save Property Profile"
                onSave={(vals) => {
                  persist({
                    ...data,
                    propertyName: vals.primaryName || data.propertyName,
                    propertyType: vals.businessType || data.propertyType,
                    city: vals.city || '',
                    ownerName: vals.ownerName || data.ownerName,
                  });
                  if (businessProfile && onUpdateBusinessProfile) {
                    onUpdateBusinessProfile({
                      ...businessProfile,
                      ...(vals.rulesPatch || {}),
                      businessDisplayName:
                        vals.primaryName || businessProfile.businessDisplayName,
                      businessSubType:
                        vals.businessType || businessProfile.businessSubType,
                      district: vals.city || '',
                      updatedAt: Date.now(),
                    });
                  }
                  setProfileEditOpen(false);
                  showToast('Property profile saved');
                }}
              />

              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={onSwitchBusiness}
                  className="touch-manipulation flex min-h-[54px] w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
                    <ArrowLeftRight className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      Switch Business System
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Open Shop, Coaching, Hotel/Restaurant or Contractor
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>

                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="touch-manipulation flex min-h-[54px] w-full items-center gap-3 px-4 py-3 text-left hover:bg-rose-50/70 dark:hover:bg-rose-950/30"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                    <LogOut className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                      Sign Out
                    </div>
                    <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                      Return to Welcome screen
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-rose-400" />
                </button>
              </section>
            </div>
          )}
        </div>
      </main>

      {/* Fixed 4-Tab Landlord Bottom Navigation */}
      <nav
        aria-label="Landlord navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe dark:border-slate-800 dark:bg-slate-900/95"
      >
        <div className="mx-auto grid h-14 max-w-2xl grid-cols-4">
          {(
            [
              ['rooms', 'Rooms', DoorOpen],
              ['rent', 'Rent & Bills', IndianRupee],
              ['expenses', 'Expenses', Wallet],
              ['profile', 'Profile', UserCircle2],
            ] as Array<[LandlordTab, string, React.ComponentType<{ className?: string }>]>
          ).map(([k, lbl, Icon]) => (
            <button
              key={k}
              type="button"
              onClick={() => setActiveTab(k)}
              className={`touch-manipulation flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                activeTab === k
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{lbl}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Add / Edit Room & Tenant Floating Popup */}
      {roomModalOpen && (
        <FloatingPopupOverlay
          onClose={() => setRoomModalOpen(false)}
          ariaLabel={
            editingRoomId ? 'Edit Room & Tenant' : 'Add New Room / Unit'
          }
        >
          <form
            onSubmit={handleSaveRoom}
            className="flex w-full flex-col items-center gap-2.5"
          >
            <FloatingHeaderRow
              onBack={() => setRoomModalOpen(false)}
              title={
                editingRoomId ? 'Edit Room & Tenant' : 'Add New Room / Unit'
              }
            />

            <div className="grid w-full grid-cols-2 gap-2">
              <FloatingFieldPill label="Room / Shop No. *" compact>
                <input
                  type="text"
                  required
                  value={roomNo}
                  onChange={(e) => setRoomNo(e.target.value)}
                  placeholder="e.g. Room 101"
                  className={FLOATING_INPUT_CLASS}
                />
              </FloatingFieldPill>
              <FloatingFieldPill label="Unit Type" compact>
                <select
                  value={unitType}
                  onChange={(e) =>
                    setUnitType(e.target.value as LandlordRoom['unitType'])
                  }
                  className={FLOATING_SELECT_CLASS}
                >
                  <option value="Room">Room</option>
                  <option value="1BHK">1BHK Flat</option>
                  <option value="2BHK">2BHK Flat</option>
                  <option value="Shop">Shop</option>
                  <option value="PG Bed">PG Bed</option>
                </select>
              </FloatingFieldPill>
            </div>

            <div className="grid w-full grid-cols-2 gap-2">
              <FloatingFieldPill label="Floor" compact>
                <input
                  type="text"
                  value={floor}
                  onChange={(e) => setFloor(e.target.value)}
                  placeholder="Ground Floor"
                  className={FLOATING_INPUT_CLASS}
                />
              </FloatingFieldPill>
              <div className="grid grid-cols-2 rounded-full border border-white/85 bg-white/80 p-1 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                <button
                  type="button"
                  onClick={() => setOccupied(true)}
                  className={`touch-manipulation rounded-full text-xs font-bold transition-all ${
                    occupied
                      ? 'bg-[#ff2b7a] text-white shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Occupied
                </button>
                <button
                  type="button"
                  onClick={() => setOccupied(false)}
                  className={`touch-manipulation rounded-full text-xs font-bold transition-all ${
                    !occupied
                      ? 'bg-[#ff2b7a] text-white shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  Vacant
                </button>
              </div>
            </div>

            {occupied && (
              <div className="grid w-full grid-cols-2 gap-2">
                <FloatingFieldPill label="Tenant Name *" compact>
                  <input
                    type="text"
                    required={occupied}
                    value={tenantName}
                    onChange={(e) => setTenantName(e.target.value)}
                    placeholder="e.g. Rahul Verma"
                    className={FLOATING_INPUT_CLASS}
                  />
                </FloatingFieldPill>
                <FloatingFieldPill label="Tenant Mobile" compact>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={tenantPhone}
                    onChange={(e) => setTenantPhone(e.target.value)}
                    placeholder="10-digit"
                    className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                  />
                </FloatingFieldPill>
              </div>
            )}

            <div className="grid w-full grid-cols-3 gap-1.5">
              <FloatingFieldPill label="Rent (₹)" compact>
                <input
                  type="number"
                  inputMode="numeric"
                  value={monthlyRent}
                  onChange={(e) => setMonthlyRent(e.target.value)}
                  className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                />
              </FloatingFieldPill>
              <FloatingFieldPill label="Deposit (₹)" compact>
                <input
                  type="number"
                  inputMode="numeric"
                  value={securityDeposit}
                  onChange={(e) => setSecurityDeposit(e.target.value)}
                  className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                />
              </FloatingFieldPill>
              <FloatingFieldPill label="Due Day" compact>
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                />
              </FloatingFieldPill>
            </div>

            <div className="grid w-full grid-cols-3 gap-1.5">
              <FloatingFieldPill label="₹ / Unit" compact>
                <input
                  type="number"
                  inputMode="decimal"
                  value={meterRate}
                  onChange={(e) => setMeterRate(e.target.value)}
                  className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                />
              </FloatingFieldPill>
              <FloatingFieldPill label="Prev Meter" compact>
                <input
                  type="number"
                  inputMode="numeric"
                  value={prevMeter}
                  onChange={(e) => setPrevMeter(e.target.value)}
                  className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                />
              </FloatingFieldPill>
              <FloatingFieldPill label="Water/Maint" compact>
                <input
                  type="number"
                  inputMode="numeric"
                  value={waterMaint}
                  onChange={(e) => setWaterMaint(e.target.value)}
                  className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                />
              </FloatingFieldPill>
            </div>

            <FloatingPrimaryCta
              type="submit"
              label={editingRoomId ? 'Save Room Changes' : 'Add Room'}
            />

            <div className="flex flex-wrap items-center justify-center gap-2">
              {editingRoomId && (
                <FloatingSecondaryPill
                  danger
                  onClick={() => handleDeleteRoom(editingRoomId)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </FloatingSecondaryPill>
              )}
              <FloatingSecondaryPill onClick={() => setRoomModalOpen(false)}>
                Cancel
              </FloatingSecondaryPill>
            </div>
          </form>
        </FloatingPopupOverlay>
      )}

      {/* Rent Receipt Floating Popup */}
      {activeReceipt && (
        <FloatingPopupOverlay
          onClose={() => setReceiptRoomId(null)}
          ariaLabel={`Rent Receipt · ${activeReceipt.room.roomNo}`}
        >
          <FloatingHeaderRow
            onBack={() => setReceiptRoomId(null)}
            title={`Rent Receipt · ${activeReceipt.room.roomNo}`}
          />
          <pre className="w-full whitespace-pre-wrap rounded-3xl border border-white/90 bg-white/94 p-4 font-mono text-xs leading-relaxed text-slate-800 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
            {receiptText}
          </pre>
          <FloatingPrimaryCta
            onClick={async () => {
              try {
                if (navigator.share) {
                  await navigator.share({
                    title: `Rent Receipt - ${activeReceipt.room.roomNo}`,
                    text: receiptText,
                  });
                } else {
                  await navigator.clipboard.writeText(receiptText);
                  showToast('Rent receipt copied');
                }
              } catch {
                // ignore share cancel
              }
            }}
            label="Share / Copy Rent Receipt"
          />
          <FloatingSecondaryPill onClick={() => setReceiptRoomId(null)}>
            Close
          </FloatingSecondaryPill>
        </FloatingPopupOverlay>
      )}

      {canInspectStaff && inspectorState.open && (
        <DeveloperStaffInspectorModal
          isOpen={inspectorState.open}
          onClose={() => setInspectorState({ open: false })}
          businessName={data.propertyName}
          businessCategoryLabel={businessProfile?.businessSubType || data.propertyType || 'PG / Rental Lodge'}
          businessProfile={businessProfile}
          entries={inspectorEntries}
          initialStaffId={inspectorState.staffId}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onOpenCreateStaff={openAddRoom}
          onOpenSyncSandbox={onOpenSyncSandbox}
          onCommitAccountChange={(roomId, updatedAccount, options) => {
            setData((prev) => {
              const next = applyInspectorAccountToLandlord(
                prev,
                roomId,
                updatedAccount,
                options
              );
              saveLandlordWorkspace(next);
              return next;
            });
          }}
          cloudJoinCode={cloudProfileBridge?.activeJoinCode || ''}
          isCloudConnected={Boolean(cloudProfileBridge?.isConnected)}
        />
      )}
    </div>
  );
};
