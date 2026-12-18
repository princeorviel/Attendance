import React, { useEffect, useMemo, useState } from 'react';
import {
  UtensilsCrossed,
  BedDouble,
  Users,
  Wallet,
  UserCircle2,
  Plus,
  Check,
  X,
  Sun,
  Moon,
  ArrowLeftRight,
  LogOut,
  Trash2,
  Edit3,
  IndianRupee,
  Sparkles,
  Clock,
  Receipt,
  CheckCircle2,
  ChevronRight,
  ChefHat,
  Coffee,
  ConciergeBell,
  MonitorSmartphone,
} from 'lucide-react';
import { DeveloperStaffInspectorModal } from '../DeveloperStaffInspectorModal';
import {
  applyInspectorAccountToHospitality,
  hospitalityTeamToInspectorEntries,
} from '../../utils/staffInspectorAdapter';
import { BusinessSetupProfile } from '../../types';
import {
  HospitalityWorkspaceData,
  HospitalityUnit,
  HospitalityStaffMember,
  HospitalityCashEntry,
  loadHospitalityWorkspace,
  saveHospitalityWorkspace,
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

interface HospitalityWorkspaceProps {
  businessProfile: BusinessSetupProfile | null;
  leakedShopNames?: string[];
  initialTab?: HospitalityTab;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSwitchBusiness: () => void;
  onSignOut: () => void;
  onUpdateBusinessProfile?: (next: BusinessSetupProfile) => void;
  cloudProfileBridge?: UnifiedCloudProfileBridge | null;
  canInspectStaff?: boolean;
  onOpenSyncSandbox?: () => void;
}

type HospitalityTab = 'floor' | 'team' | 'cashbook' | 'profile';

const DEPARTMENTS: HospitalityStaffMember['department'][] = [
  'Kitchen',
  'Service',
  'Front Desk',
  'Housekeeping',
];

const SHIFTS: HospitalityStaffMember['shift'][] = ['Morning', 'Evening', 'Night'];

const VENUE_TYPES = [
  'Restaurant / Cafe',
  'Hotel / Lodge',
  'Dhaba / Sweet Shop',
  'Banquet / Catering',
];

function formatInr(n: number): string {
  return `₹${Math.round(n || 0).toLocaleString('en-IN')}`;
}

function nowTimeStr(): string {
  const d = new Date();
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export const HospitalityWorkspace: React.FC<HospitalityWorkspaceProps> = ({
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
  const [data, setData] = useState<HospitalityWorkspaceData>(() =>
    loadHospitalityWorkspace(businessProfile, leakedShopNames)
  );
  const [inspectorState, setInspectorState] = useState<{
    open: boolean;
    staffId?: string;
  }>({ open: false });
  const inspectorEntries = useMemo(
    () => hospitalityTeamToInspectorEntries(data, businessProfile),
    [data, businessProfile]
  );
  const [activeTab, setActiveTab] = useState<HospitalityTab>(initialTab || 'floor');
  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);
  const [floorFilter, setFloorFilter] = useState<'all' | 'occupied' | 'available' | 'cleaning'>('all');
  const [deptFilter, setDeptFilter] = useState<'All' | HospitalityStaffMember['department']>('All');
  const [selectedDate, setSelectedDate] = useState<string>(todayIso());
  const [toast, setToast] = useState<string | null>(null);

  // Unit action modal
  const [activeUnit, setActiveUnit] = useState<HospitalityUnit | null>(null);
  const [unitGuestInput, setUnitGuestInput] = useState('');
  const [unitAddBillInput, setUnitAddBillInput] = useState('');
  const [checkoutMode, setCheckoutMode] = useState<'UPI' | 'Cash' | 'Card'>('UPI');

  // Add Unit modal
  const [showAddUnitModal, setShowAddUnitModal] = useState(false);
  const [newUnitCode, setNewUnitCode] = useState('');
  const [newUnitKind, setNewUnitKind] = useState<'Table' | 'Room'>('Table');
  const [newUnitCap, setNewUnitCap] = useState('4');

  // Staff Add/Edit modal
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [stName, setStName] = useState('');
  const [stPost, setStPost] = useState('');
  const [stPhone, setStPhone] = useState('');
  const [stDept, setStDept] = useState<HospitalityStaffMember['department']>('Kitchen');
  const [stShift, setStShift] = useState<HospitalityStaffMember['shift']>('Morning');
  const [stSalaryType, setStSalaryType] = useState<'monthly' | 'daily'>('monthly');
  const [stSalary, setStSalary] = useState('14000');

  // Staff Advance / Tip quick modal
  const [payoutStaff, setPayoutStaff] = useState<HospitalityStaffMember | null>(null);
  const [payoutType, setPayoutType] = useState<'advance' | 'tip'>('advance');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutMode, setPayoutMode] = useState<'Cash' | 'UPI' | 'Card'>('Cash');

  // Cashbook modal
  const [showCashModal, setShowCashModal] = useState(false);
  const [cashType, setCashType] = useState<HospitalityCashEntry['type']>('sale');
  const [cashCategory, setCashCategory] = useState('Counter Sale');
  const [cashAmount, setCashAmount] = useState('');
  const [cashMode, setCashMode] = useState<'Cash' | 'UPI' | 'Card'>('UPI');
  const [cashNote, setCashNote] = useState('');

  // Profile Edit Popup
  const [profileEditOpen, setProfileEditOpen] = useState(false);

  useEffect(() => {
    saveHospitalityWorkspace(data);
  }, [data]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
  };

  const today = todayIso();

  const stats = useMemo(() => {
    const occupiedUnits = data.units.filter((u) => u.status === 'occupied');
    const availableUnits = data.units.filter((u) => u.status === 'available');
    const cleaningUnits = data.units.filter((u) => u.status === 'cleaning');
    const runningBillTotal = occupiedUnits.reduce((s, u) => s + (u.runningBill || 0), 0);

    const todayEntries = data.cashbook.filter((e) => e.date === today);
    const todaySales = todayEntries
      .filter((e) => e.type === 'sale')
      .reduce((s, e) => s + e.amount, 0);
    const todayExpenses = todayEntries
      .filter((e) => e.type === 'expense')
      .reduce((s, e) => s + e.amount, 0);

    const totalSales = data.cashbook
      .filter((e) => e.type === 'sale')
      .reduce((s, e) => s + e.amount, 0);
    const totalExpenses = data.cashbook
      .filter((e) => e.type === 'expense')
      .reduce((s, e) => s + e.amount, 0);
    const totalAdvances = data.cashbook
      .filter((e) => e.type === 'advance')
      .reduce((s, e) => s + e.amount, 0);

    const presentOnDate = data.team.filter((m) => {
      const st = m.attendance[selectedDate];
      return st === 'P' || st === 'H';
    }).length;

    return {
      occupiedCount: occupiedUnits.length,
      availableCount: availableUnits.length,
      cleaningCount: cleaningUnits.length,
      runningBillTotal,
      todaySales,
      todayExpenses,
      totalSales,
      totalExpenses,
      totalAdvances,
      netProfit: totalSales - totalExpenses - totalAdvances,
      presentOnDate,
    };
  }, [data, today, selectedDate]);

  const filteredUnits = useMemo(() => {
    if (floorFilter === 'all') return data.units;
    return data.units.filter((u) => u.status === floorFilter);
  }, [data.units, floorFilter]);

  const filteredTeam = useMemo(() => {
    if (deptFilter === 'All') return data.team;
    return data.team.filter((m) => m.department === deptFilter);
  }, [data.team, deptFilter]);

  const complianceSummary = useMemo(() => {
    if (!businessProfile) return null;
    const evalRes = evaluateBusinessCompliance({
      businessTypeId: 'service',
      businessSubType: businessProfile.businessSubType || data.venueType,
      maxStaffCount: Math.max(businessProfile.maxStaffCount || 1, data.team.length),
      maxStaffSalary: Math.max(
        businessProfile.maxStaffSalary || 0,
        ...data.team.map((t) => t.monthlySalary || 0)
      ),
      stateCode: businessProfile.stateCode,
    });
    const labels: string[] = [];
    if (businessProfile.enableEsic || evalRes.esicApplies) labels.push('ESIC 0.75%');
    if (businessProfile.enablePf || evalRes.pfApplies) labels.push('EPF 12%');
    if (businessProfile.enablePt || evalRes.ptApplies)
      labels.push(`${businessProfile.stateCode} Prof. Tax`);
    if (businessProfile.enableTds || evalRes.tdsApplies) labels.push('TDS Auto');
    if (businessProfile.enableTa || evalRes.taApplies)
      labels.push(`TA ₹${businessProfile.defaultTaAmount || evalRes.defaultTaAmount}/mo`);
    if (businessProfile.enableDa || evalRes.daApplies)
      labels.push(`DA ${businessProfile.defaultDaPercent || evalRes.defaultDaPercent}%`);
    return {
      stateName: businessProfile.stateName,
      labels,
    };
  }, [businessProfile, data.team, data.venueType]);

  const openUnitModal = (unit: HospitalityUnit) => {
    if (unit.status === 'cleaning') {
      setData((prev) => ({
        ...prev,
        units: prev.units.map((u) =>
          u.id === unit.id ? { ...u, status: 'available', guestOrOrderLabel: '', runningBill: 0 } : u
        ),
      }));
      showToast(`${unit.code} marked Available`);
      return;
    }
    setActiveUnit(unit);
    setUnitGuestInput(unit.guestOrOrderLabel || '');
    setUnitAddBillInput(unit.status === 'available' ? (unit.kind === 'Room' ? '1500' : '') : '');
    setCheckoutMode('UPI');
  };

  const handleOpenOrUpdateUnit = () => {
    if (!activeUnit) return;
    const addAmt = Math.max(0, Number(unitAddBillInput) || 0);
    setData((prev) => ({
      ...prev,
      units: prev.units.map((u) => {
        if (u.id !== activeUnit.id) return u;
        if (u.status === 'available') {
          return {
            ...u,
            status: 'occupied',
            guestOrOrderLabel:
              unitGuestInput.trim() || (u.kind === 'Room' ? 'Walk-in Guest' : 'Dine-in Order'),
            runningBill: addAmt,
            checkInTime: nowTimeStr(),
          };
        }
        return {
          ...u,
          guestOrOrderLabel: unitGuestInput.trim() || u.guestOrOrderLabel,
          runningBill: (u.runningBill || 0) + addAmt,
        };
      }),
    }));
    showToast(
      activeUnit.status === 'available'
        ? `${activeUnit.code} opened`
        : addAmt > 0
          ? `Added ${formatInr(addAmt)} to ${activeUnit.code}`
          : `${activeUnit.code} updated`
    );
    setActiveUnit(null);
  };

  const handleCheckoutUnit = () => {
    if (!activeUnit) return;
    const extraAmt = Math.max(0, Number(unitAddBillInput) || 0);
    const finalBill = (activeUnit.runningBill || 0) + extraAmt;
    const newEntry: HospitalityCashEntry | null =
      finalBill > 0
        ? {
            id: `hc_${Date.now()}`,
            type: 'sale',
            category: activeUnit.kind === 'Room' ? 'Room Checkout' : 'Table Bill',
            amount: finalBill,
            mode: checkoutMode,
            date: today,
            note: `${activeUnit.code}${activeUnit.guestOrOrderLabel ? ` · ${activeUnit.guestOrOrderLabel}` : ''}`,
          }
        : null;

    setData((prev) => ({
      ...prev,
      units: prev.units.map((u) =>
        u.id === activeUnit.id
          ? {
              ...u,
              status: 'cleaning',
              guestOrOrderLabel: '',
              runningBill: 0,
              checkInTime: undefined,
            }
          : u
      ),
      cashbook: newEntry ? [newEntry, ...prev.cashbook] : prev.cashbook,
    }));
    showToast(
      finalBill > 0
        ? `Bill ${formatInr(finalBill)} settled (${checkoutMode})`
        : `${activeUnit.code} cleared for cleaning`
    );
    setActiveUnit(null);
  };

  const handleAddUnit = () => {
    const code = newUnitCode.trim() || `${newUnitKind} ${data.units.length + 1}`;
    const created: HospitalityUnit = {
      id: `unit_${Date.now()}`,
      code,
      kind: newUnitKind,
      capacity: Math.max(1, Number(newUnitCap) || 4),
      status: 'available',
      guestOrOrderLabel: '',
      runningBill: 0,
    };
    setData((prev) => ({ ...prev, units: [...prev.units, created] }));
    setShowAddUnitModal(false);
    setNewUnitCode('');
    showToast(`${code} added`);
  };

  const handleDeleteUnit = (id: string) => {
    setData((prev) => ({ ...prev, units: prev.units.filter((u) => u.id !== id) }));
    setActiveUnit(null);
    showToast('Unit removed');
  };

  const openStaffAdd = () => {
    setEditingStaffId(null);
    setStName('');
    setStPost('');
    setStPhone('');
    setStDept('Kitchen');
    setStShift('Morning');
    setStSalaryType('monthly');
    setStSalary('');
    setShowStaffModal(true);
  };

  const openStaffEdit = (m: HospitalityStaffMember) => {
    setEditingStaffId(m.id);
    setStName(m.name);
    setStPost(m.post || '');
    setStPhone(m.phone);
    setStDept(m.department);
    setStShift(m.shift);
    const mode = m.salaryType || 'monthly';
    setStSalaryType(mode);
    setStSalary(
      mode === 'daily'
        ? String(m.dailyRate || Math.round((m.monthlySalary || 0) / 26) || '')
        : String(m.monthlySalary || '')
    );
    setShowStaffModal(true);
  };

  const handleSaveStaff = () => {
    if (!stName.trim()) {
      showToast('Enter staff name');
      return;
    }
    const amtNum = Math.max(0, Number(stSalary) || 0);
    const monthlySalary =
      stSalaryType === 'daily' ? Math.round(amtNum * 26) : amtNum;
    const dailyRate =
      stSalaryType === 'daily' ? amtNum : Math.round(amtNum / 26);
    if (editingStaffId) {
      setData((prev) => ({
        ...prev,
        team: prev.team.map((m) =>
          m.id === editingStaffId
            ? {
                ...m,
                name: stName.trim(),
                post: stPost.trim(),
                phone: stPhone.trim(),
                department: stDept,
                shift: stShift,
                salaryType: stSalaryType,
                monthlySalary,
                dailyRate,
              }
            : m
        ),
      }));
      showToast('Staff updated');
    } else {
      const created: HospitalityStaffMember = {
        id: `ht_${Date.now()}`,
        name: stName.trim(),
        post: stPost.trim(),
        phone: stPhone.trim(),
        department: stDept,
        shift: stShift,
        salaryType: stSalaryType,
        monthlySalary,
        dailyRate,
        attendance: {},
        advanceTotal: 0,
        tipsEarned: 0,
      };
      setData((prev) => ({ ...prev, team: [created, ...prev.team] }));
      showToast(`${created.name} added to ${stDept}`);
    }
    setShowStaffModal(false);
  };

  const markTeamAttendance = (staffId: string, status: 'P' | 'A' | 'H' | 'L') => {
    setData((prev) => ({
      ...prev,
      team: prev.team.map((m) =>
        m.id === staffId
          ? { ...m, attendance: { ...m.attendance, [selectedDate]: status } }
          : m
      ),
    }));
  };

  const handleDeleteStaff = (staffId: string) => {
    setData((prev) => ({ ...prev, team: prev.team.filter((m) => m.id !== staffId) }));
    showToast('Staff removed');
  };

  const handleSavePayout = () => {
    if (!payoutStaff) return;
    const amt = Math.max(0, Number(payoutAmount) || 0);
    if (amt <= 0) {
      showToast('Enter valid amount');
      return;
    }
    setData((prev) => ({
      ...prev,
      team: prev.team.map((m) =>
        m.id === payoutStaff.id
          ? {
              ...m,
              advanceTotal: payoutType === 'advance' ? m.advanceTotal + amt : m.advanceTotal,
              tipsEarned: payoutType === 'tip' ? m.tipsEarned + amt : m.tipsEarned,
            }
          : m
      ),
      cashbook:
        payoutType === 'advance'
          ? [
              {
                id: `hc_${Date.now()}`,
                type: 'advance',
                category: 'Staff Advance',
                amount: amt,
                mode: payoutMode,
                date: today,
                note: `${payoutStaff.name} (${payoutStaff.department})`,
              },
              ...prev.cashbook,
            ]
          : prev.cashbook,
    }));
    showToast(
      payoutType === 'advance'
        ? `Advance ${formatInr(amt)} given to ${payoutStaff.name}`
        : `Tip ${formatInr(amt)} logged for ${payoutStaff.name}`
    );
    setPayoutStaff(null);
    setPayoutAmount('');
  };

  const handleSaveCashEntry = () => {
    const amt = Math.max(0, Number(cashAmount) || 0);
    if (amt <= 0) {
      showToast('Enter valid amount');
      return;
    }
    const entry: HospitalityCashEntry = {
      id: `hc_${Date.now()}`,
      type: cashType,
      category: cashCategory.trim() || (cashType === 'sale' ? 'Counter Sale' : 'Kitchen Expense'),
      amount: amt,
      mode: cashMode,
      date: today,
      note: cashNote.trim(),
    };
    setData((prev) => ({ ...prev, cashbook: [entry, ...prev.cashbook] }));
    setShowCashModal(false);
    setCashAmount('');
    setCashNote('');
    showToast('Cashbook entry added');
  };

  const handleDeleteCashEntry = (id: string) => {
    setData((prev) => ({ ...prev, cashbook: prev.cashbook.filter((e) => e.id !== id) }));
    showToast('Entry removed');
  };

  const isDark = theme === 'dark';

  return (
    <div
      className={`min-h-screen pb-24 transition-colors ${
        isDark ? 'bg-stone-950 text-stone-100' : 'bg-[#FAF6F4] text-stone-900'
      }`}
    >
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-stone-900 text-white dark:bg-white dark:text-stone-900 text-xs font-semibold shadow-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-rose-400 dark:text-rose-600" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Header */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          isDark
            ? 'bg-stone-950/90 border-stone-800'
            : 'bg-[#FAF6F4]/90 border-rose-200/70'
        }`}
      >
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-rose-600 to-orange-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              {data.venueType.toLowerCase().includes('hotel') ? (
                <BedDouble className="w-5 h-5" />
              ) : (
                <UtensilsCrossed className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                Hospitality OS · {businessProfile?.businessSubType || data.venueType}
              </div>
              <h1 className="text-base font-extrabold truncate">{data.venueName}</h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canInspectStaff && (
              <button
                type="button"
                onClick={() => setInspectorState({ open: true })}
                title="Staff Live View (Mobile & Desktop)"
                aria-label="Staff Live View (Mobile & Desktop)"
                className="w-10 h-10 rounded-xl flex items-center justify-center border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <MonitorSmartphone className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onSwitchBusiness}
              className={`h-10 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors ${
                isDark
                  ? 'border-stone-800 bg-stone-900 text-stone-200 hover:bg-stone-800'
                  : 'border-rose-200 bg-white text-stone-700 hover:bg-rose-50'
              }`}
              title="Switch Business"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-rose-500" />
              <span>Switch</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-colors ${
                isDark
                  ? 'border-stone-800 bg-stone-900 text-amber-300'
                  : 'border-rose-200 bg-white text-stone-700'
              }`}
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        {/* ======================== FLOOR TAB ======================== */}
        {activeTab === 'floor' && (
          <>
            {/* Live Hospitality Hero */}
            <section className="rounded-3xl p-5 bg-gradient-to-br from-rose-600 via-rose-700 to-stone-900 text-white shadow-lg">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-rose-100/90">Today&apos;s Counter Sales</p>
                  <p className="text-3xl font-black tracking-tight tabular-nums mt-0.5">
                    {formatInr(stats.todaySales)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-semibold text-rose-200">Running Bills</p>
                  <p className="text-lg font-extrabold tabular-nums">{formatInr(stats.runningBillTotal)}</p>
                </div>
              </div>

              <div className="mt-4 pt-3.5 border-t border-white/15 grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-lg font-black tabular-nums">
                    {stats.occupiedCount}/{data.units.length}
                  </div>
                  <div className="text-[11px] text-rose-100/80">Occupied</div>
                </div>
                <div>
                  <div className="text-lg font-black tabular-nums">{stats.availableCount}</div>
                  <div className="text-[11px] text-rose-100/80">Available</div>
                </div>
                <div>
                  <div className="text-lg font-black tabular-nums">
                    {stats.presentOnDate}/{data.team.length}
                  </div>
                  <div className="text-[11px] text-rose-100/80">Staff On Duty</div>
                </div>
              </div>
            </section>

            {/* Filter + Add Bar */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(
                  [
                    ['all', `All (${data.units.length})`],
                    ['occupied', `Active (${stats.occupiedCount})`],
                    ['available', `Free (${stats.availableCount})`],
                    ['cleaning', `Clean (${stats.cleaningCount})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFloorFilter(key)}
                    className={`h-9 px-3 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                      floorFilter === key
                        ? 'bg-rose-600 text-white'
                        : isDark
                          ? 'bg-stone-900 text-stone-300 border border-stone-800'
                          : 'bg-white text-stone-700 border border-stone-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewUnitKind(
                    data.venueType.toLowerCase().includes('hotel') ? 'Room' : 'Table'
                  );
                  setShowAddUnitModal(true);
                }}
                className="h-9 px-3 rounded-xl bg-stone-900 text-white dark:bg-white dark:text-stone-900 text-xs font-bold flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            {/* Live Floor Grid */}
            <div className="grid grid-cols-2 gap-3">
              {filteredUnits.map((unit) => {
                const isOccupied = unit.status === 'occupied';
                const isCleaning = unit.status === 'cleaning';
                return (
                  <button
                    key={unit.id}
                    type="button"
                    onClick={() => openUnitModal(unit)}
                    className={`text-left p-4 rounded-2xl border transition-all active:scale-[0.98] ${
                      isOccupied
                        ? isDark
                          ? 'bg-rose-950/40 border-rose-700/60'
                          : 'bg-rose-50/90 border-rose-300'
                        : isCleaning
                          ? isDark
                            ? 'bg-amber-950/30 border-amber-700/50'
                            : 'bg-amber-50 border-amber-300'
                          : isDark
                            ? 'bg-stone-900 border-stone-800'
                            : 'bg-white border-stone-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold truncate">{unit.code}</span>
                      <span
                        className={`text-[11px] font-bold ${
                          isOccupied
                            ? 'text-rose-600 dark:text-rose-400'
                            : isCleaning
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {isOccupied ? 'Occupied' : isCleaning ? 'Cleaning' : 'Free'}
                      </span>
                    </div>

                    <div className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                      {unit.kind} · {unit.capacity} {unit.kind === 'Room' ? 'Guests' : 'Seats'}
                    </div>

                    {isOccupied ? (
                      <div className="mt-3 pt-2.5 border-t border-rose-200/70 dark:border-rose-800/40">
                        <div className="text-xs font-semibold truncate">
                          {unit.guestOrOrderLabel || 'Active Order'}
                        </div>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-base font-black tabular-nums text-rose-700 dark:text-rose-300">
                            {formatInr(unit.runningBill)}
                          </span>
                          {unit.checkInTime && (
                            <span className="text-[10px] text-stone-500 dark:text-stone-400 flex items-center gap-0.5">
                              <Clock className="w-3 h-3" />
                              {unit.checkInTime}
                            </span>
                          )}
                        </div>
                      </div>
                    ) : isCleaning ? (
                      <div className="mt-3 text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Tap to mark Ready</span>
                      </div>
                    ) : (
                      <div className="mt-3 text-xs font-semibold text-stone-500 dark:text-stone-400 flex items-center justify-between">
                        <span>{unit.kind === 'Room' ? 'Tap to Check-in' : 'Tap to Open Bill'}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* ======================== TEAM & SHIFTS TAB ======================== */}
        {activeTab === 'team' && (
          <>
            <div
              className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                isDark ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
              }`}
            >
              <div>
                <div className="text-xs font-bold text-stone-500 dark:text-stone-400">
                  Shift Attendance Date
                </div>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="mt-0.5 text-sm font-extrabold bg-transparent outline-none"
                />
              </div>
              <button
                type="button"
                onClick={openStaffAdd}
                className="h-11 px-4 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                <span>Add Staff</span>
              </button>
            </div>

            {complianceSummary && (
              <div
                className={`px-3.5 py-2.5 rounded-2xl border text-xs ${
                  isDark
                    ? 'bg-stone-900/90 border-stone-800 text-stone-300'
                    : 'bg-rose-50/70 border-rose-200/80 text-stone-700'
                }`}
              >
                <div className="font-extrabold text-stone-900 dark:text-white">
                  Auto-Applied Payroll Rules · {complianceSummary.stateName}
                </div>
                <div className="mt-0.5 text-[11.5px] font-semibold text-rose-700 dark:text-rose-300">
                  {complianceSummary.labels.length > 0
                    ? complianceSummary.labels.join(' · ')
                    : 'Clean Salary Register · No PF / ESIC / Tax deduction required'}
                </div>
              </div>
            )}

            {/* Department Filters */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(['All', ...DEPARTMENTS] as const).map((dept) => (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setDeptFilter(dept)}
                  className={`h-9 px-3 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                    deptFilter === dept
                      ? 'bg-rose-600 text-white'
                      : isDark
                        ? 'bg-stone-900 text-stone-300 border border-stone-800'
                        : 'bg-white text-stone-700 border border-stone-200'
                  }`}
                >
                  {dept}
                </button>
              ))}
            </div>

            {/* Staff Roster */}
            <div className="space-y-3">
              {filteredTeam.length === 0 ? (
                <div
                  className={`p-8 rounded-2xl border text-center ${
                    isDark ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
                  }`}
                >
                  <ChefHat className="w-8 h-8 mx-auto text-rose-500 mb-2" />
                  <p className="text-sm font-bold">No staff in this department yet</p>
                  <p className="text-xs text-stone-500 mt-1">
                    Add Kitchen, Waiter, Front Desk, or Housekeeping staff.
                  </p>
                </div>
              ) : (
                filteredTeam.map((member) => {
                  const statusToday = member.attendance[selectedDate];
                  return (
                    <div
                      key={member.id}
                      className={`p-4 rounded-2xl border space-y-3 ${
                        isDark ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-extrabold truncate">{member.name}</span>
                            {member.post && (
                              <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                                {member.post}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                            {member.department} · {member.shift} Shift ·{' '}
                            {member.salaryType === 'daily'
                              ? `${formatInr(member.dailyRate || Math.round(member.monthlySalary / 26))}/day`
                              : `${formatInr(member.monthlySalary)}/mo`}
                          </div>
                          {(member.advanceTotal > 0 || member.tipsEarned > 0) && (
                            <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
                              Advance {formatInr(member.advanceTotal)} · Tips {formatInr(member.tipsEarned)}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {canInspectStaff && (
                            <button
                              type="button"
                              onClick={() =>
                                setInspectorState({ open: true, staffId: member.id })
                              }
                              title={`Live View: ${member.name} (Mobile & Desktop)`}
                              aria-label={`Live View ${member.name}`}
                              className="w-9 h-9 rounded-xl flex items-center justify-center border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            >
                              <MonitorSmartphone className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openStaffEdit(member)}
                            className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-stone-100 dark:hover:bg-stone-800"
                            aria-label="Edit staff"
                          >
                            <Edit3 className="w-4 h-4 text-stone-500" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteStaff(member.id)}
                            className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            aria-label="Delete staff"
                          >
                            <Trash2 className="w-4 h-4 text-rose-500" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        {(
                          [
                            ['P', 'Present', 'bg-emerald-600 text-white'],
                            ['H', 'Half', 'bg-amber-500 text-white'],
                            ['A', 'Absent', 'bg-rose-600 text-white'],
                            ['L', 'Off/Leave', 'bg-indigo-600 text-white'],
                          ] as const
                        ).map(([code, label, activeCls]) => (
                          <button
                            key={code}
                            type="button"
                            onClick={() => markTeamAttendance(member.id, code)}
                            className={`h-10 rounded-xl text-xs font-bold transition-colors ${
                              statusToday === code
                                ? activeCls
                                : isDark
                                  ? 'bg-stone-800 text-stone-300'
                                  : 'bg-stone-100 text-stone-700'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setPayoutStaff(member);
                            setPayoutType('advance');
                            setPayoutAmount('');
                          }}
                          className={`flex-1 h-9 rounded-xl text-xs font-bold border ${
                            isDark
                              ? 'border-stone-700 text-stone-200 hover:bg-stone-800'
                              : 'border-stone-200 text-stone-700 hover:bg-stone-50'
                          }`}
                        >
                          Give Advance
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPayoutStaff(member);
                            setPayoutType('tip');
                            setPayoutAmount('');
                          }}
                          className={`flex-1 h-9 rounded-xl text-xs font-bold border ${
                            isDark
                              ? 'border-stone-700 text-stone-200 hover:bg-stone-800'
                              : 'border-stone-200 text-stone-700 hover:bg-stone-50'
                          }`}
                        >
                          Log Tip
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* ======================== CASHBOOK TAB ======================== */}
        {activeTab === 'cashbook' && (
          <>
            <section
              className={`p-4 rounded-3xl border space-y-3 ${
                isDark ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-stone-500 dark:text-stone-400">
                    Net Venue Cashflow
                  </div>
                  <div className="text-2xl font-black tabular-nums mt-0.5">
                    {formatInr(stats.netProfit)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCashType('sale');
                    setCashCategory('Counter Sale');
                    setShowCashModal(true);
                  }}
                  className="h-11 px-4 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Entry</span>
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-stone-200 dark:border-stone-800 text-center">
                <div>
                  <div className="text-xs text-stone-500">Total Sales</div>
                  <div className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatInr(stats.totalSales)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-stone-500">Kitchen/Exp</div>
                  <div className="text-sm font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                    {formatInr(stats.totalExpenses)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-stone-500">Advances</div>
                  <div className="text-sm font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                    {formatInr(stats.totalAdvances)}
                  </div>
                </div>
              </div>
            </section>

            <div className="space-y-2.5">
              {data.cashbook.length === 0 ? (
                <div
                  className={`p-8 rounded-2xl border text-center ${
                    isDark ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
                  }`}
                >
                  <Receipt className="w-8 h-8 mx-auto text-rose-500 mb-2" />
                  <p className="text-sm font-bold">Cashbook is empty</p>
                  <p className="text-xs text-stone-500 mt-1">
                    Checkout a table/room or add daily kitchen & raw material expenses.
                  </p>
                </div>
              ) : (
                data.cashbook.map((entry) => (
                  <div
                    key={entry.id}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                      isDark ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{entry.category}</div>
                      <div className="text-xs text-stone-500 dark:text-stone-400 truncate">
                        {entry.date} · {entry.mode}
                        {entry.note ? ` · ${entry.note}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-sm font-black tabular-nums ${
                          entry.type === 'sale'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {entry.type === 'sale' ? '+' : '-'}
                        {formatInr(entry.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCashEntry(entry.id)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-stone-100 dark:hover:bg-stone-800"
                        aria-label="Delete entry"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-stone-400" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {/* ======================== PROFILE TAB ======================== */}
        {activeTab === 'profile' && (
          <div className="space-y-3.5">
            <section
              className={`rounded-[28px] border p-5 shadow-[0_14px_38px_-24px_rgba(15,23,42,0.18)] ${
                isDark ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200/90'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white ring-4 ring-rose-500/15">
                  <ConciergeBell className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display truncate text-[20px] font-bold tracking-tight">
                    {data.venueName}
                  </h2>
                  <p className="mt-0.5 truncate text-xs font-medium text-stone-500 dark:text-stone-400">
                    {data.venueType} · {data.ownerName || 'Owner'}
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
                  className={`touch-manipulation inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-all active:scale-95 ${
                    isDark
                      ? 'border-stone-700 bg-stone-800 text-stone-100'
                      : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100'
                  }`}
                >
                  <Edit3 className="h-3.5 w-3.5 text-[#ff2b7a]" />
                  <span>Edit</span>
                </button>
              </div>

              <div className="mt-4 border-t border-stone-100 pt-3.5 text-xs dark:border-stone-800">
                <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                      Venue Type
                    </div>
                    <div className="mt-0.5 truncate text-[13.5px] font-bold">
                      {data.venueType || 'Hotel / Restaurant'}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                      Location
                    </div>
                    <div className="mt-0.5 truncate text-[13.5px] font-bold">
                      {data.city || 'Tap Edit to add city'}
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-stone-100 pt-2.5 dark:border-stone-800/80">
                  <div className="min-w-0 truncate text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {complianceSummary && complianceSummary.labels.length > 0
                      ? `Applied: ${complianceSummary.labels.join(' · ')}`
                      : 'Rooms, Tables, Shifts & Cashbook'}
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

              <div className="mt-4 grid grid-cols-3 divide-x divide-stone-100 border-t border-stone-100 pt-3.5 text-center dark:divide-stone-800 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setActiveTab('floor')}
                  className="touch-manipulation px-1.5"
                >
                  <span className="font-mono-num block text-[15px] font-bold tabular-nums">
                    {data.units.length}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-stone-500">Tables / Rooms</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('team')}
                  className="touch-manipulation px-1.5"
                >
                  <span className="font-mono-num block text-[15px] font-bold text-rose-600 tabular-nums dark:text-rose-400">
                    {data.team.length}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-stone-500">Staff</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('cashbook')}
                  className="touch-manipulation px-1.5"
                >
                  <span className="font-mono-num block text-[15px] font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                    {formatInr(stats.todaySales)}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-stone-500">Today Sales</span>
                </button>
              </div>
            </section>

            <FloatingProfileEditPopup
              open={profileEditOpen}
              onClose={() => setProfileEditOpen(false)}
              mode="business"
              businessTypeId="service"
              quickSubtypes={VENUE_TYPES}
              primaryLabel="Hotel / Restaurant Name"
              primaryPlaceholder="जैसे: Royal Inn Hotel / Annapurna Dhaba"
              typeLabel="Venue Type / Format"
              typePlaceholder="जैसे: Hotel / Lodge, Restaurant, Dhaba"
              cityLabel="City / District"
              ownerLabel="Owner / Manager Name"
              initialValues={{
                primaryName: data.venueName,
                businessType: data.venueType || '',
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
              saveButtonLabel="Save Venue Profile"
              onSave={(vals) => {
                setData((prev) => ({
                  ...prev,
                  venueName: vals.primaryName || prev.venueName,
                  venueType: vals.businessType || prev.venueType,
                  city: vals.city || '',
                  ownerName: vals.ownerName || prev.ownerName,
                }));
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
                showToast('Hotel / Restaurant profile saved');
              }}
            />

            <section
              className={`p-4 rounded-3xl border space-y-2.5 ${
                isDark ? 'bg-stone-900 border-stone-800' : 'bg-white border-stone-200'
              }`}
            >
              <button
                type="button"
                onClick={onSwitchBusiness}
                className={`w-full h-12 px-4 rounded-2xl flex items-center justify-between font-bold text-sm ${
                  isDark
                    ? 'bg-stone-800 text-stone-100 hover:bg-stone-700'
                    : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <ArrowLeftRight className="w-4 h-4 text-rose-500" />
                  Switch Business System
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className={`w-full h-12 px-4 rounded-2xl flex items-center justify-between font-bold text-sm ${
                  isDark
                    ? 'bg-stone-950 text-rose-400 border border-stone-800'
                    : 'bg-stone-50 text-rose-600 border border-stone-200'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </section>
          </div>
        )}
      </main>

      {/* Bottom Navigation */}
      <nav
        className={`fixed bottom-0 inset-x-0 z-30 border-t backdrop-blur-lg ${
          isDark ? 'bg-stone-950/95 border-stone-800' : 'bg-white/95 border-stone-200'
        }`}
      >
        <div className="max-w-lg mx-auto grid grid-cols-4 h-16">
          {(
            [
              ['floor', 'Floor', Coffee],
              ['team', 'Team', Users],
              ['cashbook', 'Cashbook', Wallet],
              ['profile', 'Profile', UserCircle2],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center justify-center gap-1 transition-colors ${
                  active
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-stone-500 dark:text-stone-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-bold">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ======================== MODAL: UNIT CHECK-IN / CHECKOUT ======================== */}
      {activeUnit && (
        <FloatingPopupOverlay
          onClose={() => setActiveUnit(null)}
          ariaLabel={activeUnit.code}
        >
          <FloatingHeaderRow
            onBack={() => setActiveUnit(null)}
            title={activeUnit.code}
            subtitle={
              activeUnit.status === 'available'
                ? activeUnit.kind === 'Room'
                  ? 'Check-in Guest'
                  : 'Open New Table Bill'
                : `Running Bill: ${formatInr(activeUnit.runningBill)}`
            }
          />

          <FloatingFieldPill
            label={activeUnit.kind === 'Room' ? 'Guest Name / Booking' : 'Guest / Order Note'}
          >
            <input
              type="text"
              value={unitGuestInput}
              onChange={(e) => setUnitGuestInput(e.target.value)}
              placeholder={
                activeUnit.kind === 'Room'
                  ? 'e.g. Rajesh Verma (2 Nights)'
                  : 'e.g. Family of 4'
              }
              className={FLOATING_INPUT_CLASS}
            />
          </FloatingFieldPill>

          <FloatingFieldPill
            label={
              activeUnit.status === 'available'
                ? activeUnit.kind === 'Room'
                  ? 'Room Tariff / Opening Charge (₹)'
                  : 'Opening Order Amount (₹)'
                : 'Add Order / Extra Charge (₹)'
            }
            icon={<IndianRupee className="h-4 w-4" />}
          >
            <input
              type="number"
              inputMode="numeric"
              value={unitAddBillInput}
              onChange={(e) => setUnitAddBillInput(e.target.value)}
              placeholder="0"
              className={`${FLOATING_INPUT_CLASS} font-mono-num`}
            />
          </FloatingFieldPill>

          {activeUnit.status === 'occupied' && (
            <div className="grid w-full grid-cols-3 gap-2">
              {(['UPI', 'Cash', 'Card'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCheckoutMode(m)}
                  className={floatingPillToggleClass(checkoutMode === m)}
                >
                  {m}
                </button>
              ))}
            </div>
          )}

          <FloatingPrimaryCta
            onClick={handleOpenOrUpdateUnit}
            label={
              activeUnit.status === 'available'
                ? 'Confirm Check-in / Open'
                : 'Add to Running Bill'
            }
          />

          {activeUnit.status === 'occupied' && (
            <button
              type="button"
              onClick={handleCheckoutUnit}
              className="touch-manipulation flex h-[48px] w-full items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-5 text-sm font-bold text-white shadow-[0_14px_30px_-10px_rgba(5,150,105,0.55)] transition-transform active:scale-[0.98]"
            >
              <Check className="h-4 w-4" />
              <span>
                Checkout & Collect{' '}
                {formatInr(
                  (activeUnit.runningBill || 0) +
                    Math.max(0, Number(unitAddBillInput) || 0)
                )}
              </span>
            </button>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2">
            <FloatingSecondaryPill
              danger
              onClick={() => handleDeleteUnit(activeUnit.id)}
            >
              Remove {activeUnit.code}
            </FloatingSecondaryPill>
            <FloatingSecondaryPill onClick={() => setActiveUnit(null)}>
              Cancel
            </FloatingSecondaryPill>
          </div>
        </FloatingPopupOverlay>
      )}

      {/* ======================== MODAL: ADD TABLE / ROOM ======================== */}
      {showAddUnitModal && (
        <FloatingPopupOverlay
          onClose={() => setShowAddUnitModal(false)}
          ariaLabel="Add Table or Room"
        >
          <FloatingHeaderRow
            onBack={() => setShowAddUnitModal(false)}
            title="Add Table or Room"
          />

          <div className="grid w-full grid-cols-2 gap-2">
            {(['Table', 'Room'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setNewUnitKind(k)}
                className={floatingPillToggleClass(newUnitKind === k)}
              >
                {k}
              </button>
            ))}
          </div>

          <div className="grid w-full grid-cols-2 gap-2">
            <FloatingFieldPill label="Label / No." compact>
              <input
                type="text"
                value={newUnitCode}
                onChange={(e) => setNewUnitCode(e.target.value)}
                placeholder={newUnitKind === 'Room' ? 'Room 201' : 'Table 07'}
                className={FLOATING_INPUT_CLASS}
              />
            </FloatingFieldPill>
            <FloatingFieldPill
              label={newUnitKind === 'Room' ? 'Max Guests' : 'Seats'}
              compact
            >
              <input
                type="number"
                inputMode="numeric"
                value={newUnitCap}
                onChange={(e) => setNewUnitCap(e.target.value)}
                className={`${FLOATING_INPUT_CLASS} font-mono-num`}
              />
            </FloatingFieldPill>
          </div>

          <FloatingPrimaryCta
            onClick={handleAddUnit}
            label={`Add ${newUnitKind}`}
          />

          <FloatingSecondaryPill onClick={() => setShowAddUnitModal(false)}>
            Cancel
          </FloatingSecondaryPill>
        </FloatingPopupOverlay>
      )}

      {/* ======================== MODAL: ADD / EDIT STAFF ======================== */}
      {showStaffModal && (
        <FloatingPopupOverlay
          onClose={() => setShowStaffModal(false)}
          ariaLabel={
            editingStaffId ? 'Edit Hospitality Staff' : 'Add Hospitality Staff'
          }
        >
          <FloatingHeaderRow
            onBack={() => setShowStaffModal(false)}
            title={
              editingStaffId ? 'Edit Hospitality Staff' : 'Add Hospitality Staff'
            }
          />

          <FloatingFieldPill label="Full Name *">
            <input
              type="text"
              value={stName}
              onChange={(e) => setStName(e.target.value)}
              placeholder="e.g. Ramesh Kumar"
              className={FLOATING_INPUT_CLASS}
            />
          </FloatingFieldPill>

          <FloatingFieldPill label="Post / Designation (Optional)">
            <input
              type="text"
              value={stPost}
              onChange={(e) => setStPost(e.target.value)}
              placeholder="e.g. Chef, Waiter, Receptionist, Cashier"
              className={FLOATING_INPUT_CLASS}
            />
          </FloatingFieldPill>

          <div className="flex w-full items-center gap-1.5 overflow-x-auto px-0.5 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {['Chef', 'Waiter', 'Receptionist', 'Cashier', 'Housekeeping', 'Helper', 'Manager'].map(
              (p) => {
                const active = stPost.trim().toLowerCase() === p.toLowerCase();
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setStPost(active ? '' : p)}
                    className={`touch-manipulation shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition-all active:scale-95 ${
                      active
                        ? 'border-transparent bg-[#ff2b7a] text-white shadow-[0_8px_18px_-6px_rgba(255,43,122,0.55)]'
                        : 'border-white/90 bg-white/88 text-slate-700 shadow-sm backdrop-blur-xl hover:bg-white'
                    }`}
                  >
                    {p}
                  </button>
                );
              }
            )}
          </div>

          <div className="flex min-h-[56px] w-full items-center gap-2.5 rounded-full border border-white/90 bg-white/94 px-3.5 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <IndianRupee className="h-4 w-4" />
            </span>
            <label className="min-w-0 flex-1">
              <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                {stSalaryType === 'monthly'
                  ? 'Monthly Salary (₹)'
                  : 'Daily Rate (₹ / Day)'}
              </span>
              <input
                type="number"
                inputMode="numeric"
                value={stSalary}
                onChange={(e) => setStSalary(e.target.value)}
                placeholder={stSalaryType === 'monthly' ? 'e.g. 14000' : 'e.g. 500'}
                className={`${FLOATING_INPUT_CLASS} font-mono-num`}
              />
            </label>
            <div className="flex shrink-0 items-center rounded-full bg-slate-100/95 p-0.5">
              <button
                type="button"
                onClick={() => setStSalaryType('monthly')}
                className={`touch-manipulation rounded-full px-2.5 py-1.5 text-[11px] font-bold transition-all ${
                  stSalaryType === 'monthly'
                    ? 'bg-[#ff2b7a] text-white shadow-[0_6px_14px_-4px_rgba(255,43,122,0.55)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setStSalaryType('daily')}
                className={`touch-manipulation rounded-full px-2.5 py-1.5 text-[11px] font-bold transition-all ${
                  stSalaryType === 'daily'
                    ? 'bg-[#ff2b7a] text-white shadow-[0_6px_14px_-4px_rgba(255,43,122,0.55)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Daily
              </button>
            </div>
          </div>

          <FloatingFieldPill label="Mobile (Optional)">
            <input
              type="tel"
              inputMode="numeric"
              value={stPhone}
              onChange={(e) => setStPhone(e.target.value)}
              placeholder="10-digit mobile"
              className={`${FLOATING_INPUT_CLASS} font-mono-num`}
            />
          </FloatingFieldPill>

          <div className="flex w-full flex-wrap items-center justify-center gap-1.5">
            {DEPARTMENTS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setStDept(d)}
                className={floatingPillToggleClass(stDept === d)}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="grid w-full grid-cols-3 gap-2">
            {SHIFTS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStShift(s)}
                className={floatingPillToggleClass(stShift === s)}
              >
                {s}
              </button>
            ))}
          </div>

          <FloatingPrimaryCta
            onClick={handleSaveStaff}
            label={editingStaffId ? 'Update Staff' : 'Save Staff'}
          />

          <FloatingSecondaryPill onClick={() => setShowStaffModal(false)}>
            Cancel
          </FloatingSecondaryPill>
        </FloatingPopupOverlay>
      )}

      {/* ======================== MODAL: STAFF ADVANCE / TIP ======================== */}
      {payoutStaff && (
        <FloatingPopupOverlay
          onClose={() => setPayoutStaff(null)}
          ariaLabel={
            payoutType === 'advance' ? 'Give Staff Advance' : 'Log Staff Tip'
          }
        >
          <FloatingHeaderRow
            onBack={() => setPayoutStaff(null)}
            title={
              payoutType === 'advance' ? 'Give Staff Advance' : 'Log Staff Tip'
            }
            subtitle={`${payoutStaff.name} · ${payoutStaff.department}`}
          />

          <FloatingFieldPill
            label="Amount (₹)"
            icon={<IndianRupee className="h-4 w-4" />}
          >
            <input
              type="number"
              inputMode="numeric"
              value={payoutAmount}
              onChange={(e) => setPayoutAmount(e.target.value)}
              placeholder="500"
              className={`${FLOATING_INPUT_CLASS} font-mono-num`}
            />
          </FloatingFieldPill>

          {payoutType === 'advance' && (
            <div className="grid w-full grid-cols-3 gap-2">
              {(['Cash', 'UPI', 'Card'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPayoutMode(m)}
                  className={floatingPillToggleClass(payoutMode === m)}
                >
                  {m}
                </button>
              ))}
            </div>
          )}

          <FloatingPrimaryCta onClick={handleSavePayout} label="Confirm" />

          <FloatingSecondaryPill onClick={() => setPayoutStaff(null)}>
            Cancel
          </FloatingSecondaryPill>
        </FloatingPopupOverlay>
      )}

      {/* ======================== MODAL: ADD CASHBOOK ENTRY ======================== */}
      {showCashModal && (
        <FloatingPopupOverlay
          onClose={() => setShowCashModal(false)}
          ariaLabel="New Cashbook Entry"
        >
          <FloatingHeaderRow
            onBack={() => setShowCashModal(false)}
            title="New Cashbook Entry"
          />

          <div className="grid w-full grid-cols-3 gap-2">
            {(
              [
                ['sale', 'Sale', 'Counter Sale'],
                ['expense', 'Expense', 'Kitchen / Raw Material'],
                ['advance', 'Advance', 'Staff Advance'],
              ] as const
            ).map(([t, label, defCat]) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setCashType(t);
                  setCashCategory(defCat);
                }}
                className={floatingPillToggleClass(cashType === t)}
              >
                {label}
              </button>
            ))}
          </div>

          <FloatingFieldPill label="Category">
            <input
              type="text"
              value={cashCategory}
              onChange={(e) => setCashCategory(e.target.value)}
              className={FLOATING_INPUT_CLASS}
            />
          </FloatingFieldPill>

          <div className="grid w-full grid-cols-2 gap-2">
            <FloatingFieldPill label="Amount (₹)" compact>
              <input
                type="number"
                inputMode="numeric"
                value={cashAmount}
                onChange={(e) => setCashAmount(e.target.value)}
                placeholder="1200"
                className={`${FLOATING_INPUT_CLASS} font-mono-num`}
              />
            </FloatingFieldPill>
            <FloatingFieldPill label="Mode" compact>
              <select
                value={cashMode}
                onChange={(e) =>
                  setCashMode(e.target.value as 'Cash' | 'UPI' | 'Card')
                }
                className={FLOATING_SELECT_CLASS}
              >
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
              </select>
            </FloatingFieldPill>
          </div>

          <FloatingFieldPill label="Note (Optional)">
            <input
              type="text"
              value={cashNote}
              onChange={(e) => setCashNote(e.target.value)}
              placeholder="e.g. Vegetables, Gas cylinder, Banquet"
              className={FLOATING_INPUT_CLASS}
            />
          </FloatingFieldPill>

          <FloatingPrimaryCta onClick={handleSaveCashEntry} label="Save Entry" />

          <FloatingSecondaryPill onClick={() => setShowCashModal(false)}>
            Cancel
          </FloatingSecondaryPill>
        </FloatingPopupOverlay>
      )}

      {canInspectStaff && inspectorState.open && (
        <DeveloperStaffInspectorModal
          isOpen={inspectorState.open}
          onClose={() => setInspectorState({ open: false })}
          businessName={data.venueName}
          businessCategoryLabel={businessProfile?.businessSubType || data.venueType || 'Hotel / Lodge'}
          businessProfile={businessProfile}
          entries={inspectorEntries}
          initialStaffId={inspectorState.staffId}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onOpenCreateStaff={() => setActiveTab('team')}
          onOpenSyncSandbox={onOpenSyncSandbox}
          onCommitAccountChange={(staffId, updatedAccount, options) => {
            setData((prev) =>
              applyInspectorAccountToHospitality(prev, staffId, updatedAccount, options)
            );
          }}
          cloudJoinCode={cloudProfileBridge?.activeJoinCode || ''}
          isCloudConnected={Boolean(cloudProfileBridge?.isConnected)}
        />
      )}
    </div>
  );
};
