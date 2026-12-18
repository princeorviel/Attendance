import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Eye,
  FileText,
  IndianRupee,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { Account, BusinessSetupProfile } from '../../types';
import {
  TransportLedgerEntry,
  TransportStaffMember,
  TransportWorkspaceData,
  currentYm,
  todayIso,
} from '../../utils/workspaceStore';
import {
  applyInspectorAccountToTransport,
  transportStaffToInspectorEntries,
} from '../../utils/staffInspectorAdapter';
import { DeveloperStaffInspectorModal } from '../DeveloperStaffInspectorModal';

interface TransportStaffSectionProps {
  data: TransportWorkspaceData;
  setData: React.Dispatch<React.SetStateAction<TransportWorkspaceData>>;
  businessProfile: BusinessSetupProfile | null;
  isDark: boolean;
  showToast: (msg: string) => void;
  viewerRole?: 'center_admin' | 'staff';
  loggedInStaffId?: string;
  canInspectStaff?: boolean;
  onOpenSyncSandbox?: () => void;
  onToggleTheme: () => void;
  cloudJoinCode?: string;
  isCloudConnected?: boolean;
  ownerPhone?: string;
}

type AttendanceCode = 'P' | 'H' | 'A' | 'L';

const STAFF_POSTS = [
  'Delivery Rider',
  'Truck / Van Driver',
  'Booking Clerk',
  'Loader / Helper',
  'Hub Supervisor',
  'Dispatcher',
];

const ATTENDANCE_META: Record<
  AttendanceCode,
  { label: string; short: string; activeCls: string; cellCls: string }
> = {
  P: {
    label: 'Present',
    short: 'P',
    activeCls: 'bg-emerald-600 text-white border-emerald-600',
    cellCls: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  H: {
    label: 'Half Day',
    short: 'H',
    activeCls: 'bg-amber-500 text-white border-amber-500',
    cellCls: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  },
  A: {
    label: 'Absent',
    short: 'A',
    activeCls: 'bg-rose-600 text-white border-rose-600',
    cellCls: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  },
  L: {
    label: 'Leave',
    short: 'L',
    activeCls: 'bg-sky-600 text-white border-sky-600',
    cellCls: 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  },
};

function formatInr(n: number): string {
  return `₹${Math.round(n || 0).toLocaleString('en-IN')}`;
}

function shiftMonthKey(ym: string, delta: number): string {
  const [yStr, mStr] = ym.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(ym: string): string {
  const [yStr, mStr] = ym.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1, 1);
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

function getDaysInMonth(ym: string): number {
  const [yStr, mStr] = ym.split('-');
  return new Date(Number(yStr), Number(mStr), 0).getDate();
}

export const TransportStaffSection: React.FC<TransportStaffSectionProps> = ({
  data,
  setData,
  businessProfile,
  isDark,
  showToast,
  viewerRole = 'center_admin',
  loggedInStaffId,
  canInspectStaff = false,
  onOpenSyncSandbox,
  onToggleTheme,
  cloudJoinCode = '',
  isCloudConnected = false,
  ownerPhone = '',
}) => {
  const isStaffSelfOnly = viewerRole === 'staff';
  const today = todayIso();
  const [selectedYm, setSelectedYm] = useState<string>(() => currentYm());
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [todayFilter, setTodayFilter] = useState<'all' | 'unmarked' | AttendanceCode>('all');

  // Add / Edit Staff Modal
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [stName, setStName] = useState('');
  const [stPhone, setStPhone] = useState('');
  const [stPost, setStPost] = useState(STAFF_POSTS[0]);
  const [stRoute, setStRoute] = useState('');
  const [stSalaryType, setStSalaryType] = useState<'monthly' | 'daily'>('monthly');
  const [stRate, setStRate] = useState('15000');
  const [stAccessPin, setStAccessPin] = useState('');

  // Attendance Calendar Modal
  const [calendarStaffId, setCalendarStaffId] = useState<string | null>(null);
  const [calendarActiveCode, setCalendarActiveCode] = useState<AttendanceCode | 'clear'>('P');

  // Payout / Bhatta / Advance Modal
  const [payoutStaffId, setPayoutStaffId] = useState<string | null>(null);
  const [payType, setPayType] = useState<'trip_bhatta' | 'advance' | 'salary_paid'>('trip_bhatta');
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<'Cash' | 'UPI' | 'Bank'>('Cash');
  const [payDate, setPayDate] = useState(today);
  const [payNote, setPayNote] = useState('');

  // Salary Slip Modal
  const [slipStaffId, setSlipStaffId] = useState<string | null>(null);

  // Developer Live Inspector Modal
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorInitialId, setInspectorInitialId] = useState<string | undefined>(undefined);

  const daysInSelectedMonth = useMemo(() => getDaysInMonth(selectedYm), [selectedYm]);

  // Compute per-staff payroll stats for selectedYm
  const staffMetricsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        pCount: number;
        hCount: number;
        aCount: number;
        lCount: number;
        payableDays: number;
        earnedBase: number;
        tripTa: number;
        advances: number;
        salaryPaid: number;
        netBalance: number;
      }
    >();

    for (const member of data.staff) {
      let pCount = 0;
      let hCount = 0;
      let aCount = 0;
      let lCount = 0;

      for (const [dateKey, status] of Object.entries(member.attendance || {})) {
        if (!dateKey.startsWith(selectedYm)) continue;
        if (status === 'P') pCount += 1;
        else if (status === 'H') hCount += 1;
        else if (status === 'A') aCount += 1;
        else if (status === 'L') lCount += 1;
      }

      const memberEntries = data.ledger.filter(
        (e) => e.staffId === member.id && e.date.startsWith(selectedYm)
      );
      const tripTa = memberEntries
        .filter((e) => e.type === 'trip_bhatta')
        .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
      const advances = memberEntries
        .filter((e) => e.type === 'advance')
        .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
      const salaryPaid = memberEntries
        .filter((e) => e.type === 'salary_paid')
        .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

      const payableDays = pCount + hCount * 0.5;
      const effectiveDaily =
        member.salaryType === 'daily'
          ? member.dailyRate || 0
          : Math.round((member.monthlySalary || 0) / Math.max(1, daysInSelectedMonth));
      const earnedBase = Math.round(payableDays * effectiveDaily);
      const netBalance = earnedBase + tripTa - advances - salaryPaid;

      map.set(member.id, {
        pCount,
        hCount,
        aCount,
        lCount,
        payableDays,
        earnedBase,
        tripTa,
        advances,
        salaryPaid,
        netBalance,
      });
    }
    return map;
  }, [data.staff, data.ledger, selectedYm, daysInSelectedMonth]);

  const visibleStaffList = useMemo(() => {
    if (!isStaffSelfOnly) return data.staff;
    if (!loggedInStaffId) return [];
    return data.staff.filter((m) => m.id === loggedInStaffId);
  }, [data.staff, isStaffSelfOnly, loggedInStaffId]);

  const totals = useMemo(() => {
    let presentToday = 0;
    let totalEarned = 0;
    let totalTripTa = 0;
    let totalPaidOrAdv = 0;
    let totalNet = 0;

    for (const member of visibleStaffList) {
      const todaySt = member.attendance?.[today];
      if (todaySt === 'P' || todaySt === 'H') presentToday += 1;
      const m = staffMetricsMap.get(member.id);
      if (m) {
        totalEarned += m.earnedBase;
        totalTripTa += m.tripTa;
        totalPaidOrAdv += m.advances + m.salaryPaid;
        totalNet += m.netBalance;
      }
    }
    return {
      totalStaff: visibleStaffList.length,
      presentToday,
      totalEarned,
      totalTripTa,
      totalPaidOrAdv,
      totalNet,
    };
  }, [visibleStaffList, staffMetricsMap, today]);

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleStaffList.filter((m) => {
      if (roleFilter !== 'All' && m.post !== roleFilter) return false;
      const stToday = m.attendance?.[today];
      if (todayFilter === 'unmarked' && stToday) return false;
      if (
        todayFilter !== 'all' &&
        todayFilter !== 'unmarked' &&
        stToday !== todayFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.post.toLowerCase().includes(q) ||
        (m.vehicleOrRoute || '').toLowerCase().includes(q) ||
        (m.phone || '').includes(q)
      );
    });
  }, [visibleStaffList, roleFilter, todayFilter, searchQuery, today]);

  const monthStaffLedger = useMemo(() => {
    return data.ledger.filter(
      (e) =>
        e.staffId &&
        (!isStaffSelfOnly || e.staffId === loggedInStaffId) &&
        e.date.startsWith(selectedYm) &&
        (e.type === 'trip_bhatta' || e.type === 'advance' || e.type === 'salary_paid')
    );
  }, [data.ledger, selectedYm, isStaffSelfOnly, loggedInStaffId]);

  const inspectorEntries = useMemo(() => {
    const all = transportStaffToInspectorEntries(data, businessProfile);
    if (!isStaffSelfOnly) return all;
    return all.filter((e) => e.account.id === loggedInStaffId);
  }, [data, businessProfile, isStaffSelfOnly, loggedInStaffId]);

  // ---------------- ACTIONS ----------------
  const openAddStaff = () => {
    if (isStaffSelfOnly) return;
    setEditingStaffId(null);
    setStName('');
    setStPhone('');
    setStPost(STAFF_POSTS[0]);
    setStRoute('');
    setStSalaryType('monthly');
    setStRate('15000');
    setStAccessPin('');
    setStaffModalOpen(true);
  };

  const openEditStaff = (m: TransportStaffMember) => {
    if (isStaffSelfOnly) return;
    setEditingStaffId(m.id);
    setStName(m.name);
    setStPhone(m.phone || '');
    setStPost(m.post || STAFF_POSTS[0]);
    setStRoute(m.vehicleOrRoute || '');
    setStSalaryType(m.salaryType || 'monthly');
    setStRate(
      String(m.salaryType === 'daily' ? m.dailyRate || 500 : m.monthlySalary || 15000)
    );
    setStAccessPin(m.accessPin || '');
    setStaffModalOpen(true);
  };

  const handleSaveStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (isStaffSelfOnly) return;
    if (!stName.trim()) {
      showToast('Enter Staff Name');
      return;
    }
    const rateVal = Math.max(0, Math.round(Number(stRate) || 0));
    const monthlySalary =
      stSalaryType === 'daily' ? Math.round(rateVal * 26) : rateVal;
    const dailyRate =
      stSalaryType === 'daily' ? rateVal : Math.max(1, Math.round(rateVal / 26));
    const cleanPhoneDigits = stPhone.replace(/\D/g, '');
    const resolvedPin =
      stAccessPin.trim() ||
      (cleanPhoneDigits.length >= 4 ? cleanPhoneDigits.slice(-4) : '1234');

    if (editingStaffId) {
      setData((prev) => ({
        ...prev,
        staff: prev.staff.map((m) =>
          m.id === editingStaffId
            ? {
                ...m,
                name: stName.trim(),
                phone: stPhone.trim(),
                post: stPost,
                vehicleOrRoute: stRoute.trim(),
                salaryType: stSalaryType,
                monthlySalary,
                dailyRate,
                accessPin: resolvedPin,
              }
            : m
        ),
      }));
      showToast('Staff profile updated');
    } else {
      const nextMember: TransportStaffMember = {
        id: `tr_staff_${Date.now()}`,
        name: stName.trim(),
        phone: stPhone.trim(),
        post: stPost,
        vehicleOrRoute: stRoute.trim(),
        salaryType: stSalaryType,
        monthlySalary,
        dailyRate,
        attendance: {},
        tripTaTotal: 0,
        advanceTotal: 0,
        paidTotal: 0,
        accessPin: resolvedPin,
      };
      setData((prev) => ({
        ...prev,
        staff: [...prev.staff, nextMember],
      }));
      showToast(`${nextMember.name} added (Staff PIN: ${resolvedPin})`);
    }
    setStaffModalOpen(false);
  };

  const handleDeleteStaff = (id: string) => {
    if (isStaffSelfOnly) return;
    setData((prev) => ({
      ...prev,
      staff: prev.staff.filter((m) => m.id !== id),
      ledger: prev.ledger.filter((e) => e.staffId !== id),
    }));
    showToast('Staff removed');
  };

  const handleMarkAttendance = (
    staffId: string,
    dateKey: string,
    code: AttendanceCode | 'clear'
  ) => {
    if (isStaffSelfOnly) {
      showToast('View-only: Official attendance is marked by Service Centre');
      return;
    }
    setData((prev) => ({
      ...prev,
      staff: prev.staff.map((m) => {
        if (m.id !== staffId) return m;
        const nextAtt = { ...(m.attendance || {}) };
        if (code === 'clear') {
          delete nextAtt[dateKey];
        } else if (nextAtt[dateKey] === code && dateKey === today) {
          delete nextAtt[dateKey];
        } else {
          nextAtt[dateKey] = code;
        }
        return { ...m, attendance: nextAtt };
      }),
    }));
  };

  const handleMarkAllPresentToday = () => {
    if (isStaffSelfOnly || data.staff.length === 0) return;
    setData((prev) => ({
      ...prev,
      staff: prev.staff.map((m) => ({
        ...m,
        attendance: {
          ...(m.attendance || {}),
          [today]: m.attendance?.[today] || 'P',
        },
      })),
    }));
    showToast(`Marked unmarked staff Present for ${today}`);
  };

  const openPayoutModal = (
    staffId: string,
    defaultType: 'trip_bhatta' | 'advance' | 'salary_paid' = 'trip_bhatta'
  ) => {
    setPayoutStaffId(staffId);
    setPayType(defaultType);
    setPayAmount('');
    setPayMode('Cash');
    setPayDate(today);
    setPayNote('');
  };

  const handleSavePayout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutStaffId) return;
    const amt = Math.round(Number(payAmount) || 0);
    if (amt <= 0) {
      showToast('Enter valid amount (₹)');
      return;
    }
    const staffMember = data.staff.find((m) => m.id === payoutStaffId);
    const defaultNote =
      payType === 'trip_bhatta'
        ? `Trip TA / Bhatta · ${staffMember?.name || ''}`
        : payType === 'advance'
          ? `Advance · ${staffMember?.name || ''}`
          : `Salary Paid · ${staffMember?.name || ''}`;

    const entry: TransportLedgerEntry = {
      id: `st_led_${Date.now()}`,
      type: payType,
      amount: amt,
      mode: payMode,
      date: payDate || today,
      staffId: payoutStaffId,
      note: payNote.trim() || defaultNote,
    };

    setData((prev) => ({
      ...prev,
      ledger: [entry, ...prev.ledger],
      staff: prev.staff.map((m) => {
        if (m.id !== payoutStaffId) return m;
        return {
          ...m,
          tripTaTotal:
            payType === 'trip_bhatta' ? (m.tripTaTotal || 0) + amt : m.tripTaTotal || 0,
          advanceTotal:
            payType === 'advance' ? (m.advanceTotal || 0) + amt : m.advanceTotal || 0,
          paidTotal:
            payType === 'salary_paid' ? (m.paidTotal || 0) + amt : m.paidTotal || 0,
        };
      }),
    }));
    setPayoutStaffId(null);
    showToast(`Saved ${formatInr(amt)}`);
  };

  const handleDeleteLedgerEntry = (entry: TransportLedgerEntry) => {
    setData((prev) => ({
      ...prev,
      ledger: prev.ledger.filter((e) => e.id !== entry.id),
      staff: prev.staff.map((m) => {
        if (m.id !== entry.staffId) return m;
        return {
          ...m,
          tripTaTotal:
            entry.type === 'trip_bhatta'
              ? Math.max(0, (m.tripTaTotal || 0) - entry.amount)
              : m.tripTaTotal,
          advanceTotal:
            entry.type === 'advance'
              ? Math.max(0, (m.advanceTotal || 0) - entry.amount)
              : m.advanceTotal,
          paidTotal:
            entry.type === 'salary_paid'
              ? Math.max(0, (m.paidTotal || 0) - entry.amount)
              : m.paidTotal,
        };
      }),
    }));
    showToast('Entry deleted');
  };

  const calendarMember = calendarStaffId
    ? data.staff.find((m) => m.id === calendarStaffId) || null
    : null;
  const payoutMember = payoutStaffId
    ? data.staff.find((m) => m.id === payoutStaffId) || null
    : null;
  const slipMember = slipStaffId
    ? data.staff.find((m) => m.id === slipStaffId) || null
    : null;
  const slipMetrics = slipMember ? staffMetricsMap.get(slipMember.id) : undefined;

  return (
    <div className="space-y-6">
      {/* ==================== TOP BAR: MONTH SWITCHER & PRIMARY ACTIONS ==================== */}
      <div
        className={`border rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded overflow-hidden">
            <button
              type="button"
              onClick={() => setSelectedYm((prev) => shiftMonthKey(prev, -1))}
              aria-label="Previous month"
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1.5 text-xs sm:text-sm font-extrabold min-w-[140px] text-center">
              {formatMonthLabel(selectedYm)}
            </span>
            <button
              type="button"
              onClick={() => setSelectedYm((prev) => shiftMonthKey(prev, 1))}
              aria-label="Next month"
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isStaffSelfOnly
              ? 'Personal Staff Portal — Only your own attendance, Trip TA, and salary are visible'
              : 'Drivers, Delivery Riders, Booking Clerks & Hub Staff Attendance + Payroll'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isStaffSelfOnly && visibleStaffList.length > 0 && (
            <button
              type="button"
              onClick={handleMarkAllPresentToday}
              className={`px-3.5 py-2 rounded border text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                isDark
                  ? 'border-emerald-800 text-emerald-300 hover:bg-emerald-950/50'
                  : 'border-emerald-300 text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Mark All Present Today</span>
            </button>
          )}
          {!isStaffSelfOnly && canInspectStaff && visibleStaffList.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setInspectorInitialId(visibleStaffList[0]?.id);
                setInspectorOpen(true);
              }}
              className={`px-3.5 py-2 rounded border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                isDark
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Staff Live View</span>
            </button>
          )}
          {!isStaffSelfOnly && (
            <button
              type="button"
              onClick={openAddStaff}
              className="px-4 py-2 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Staff</span>
            </button>
          )}
        </div>
      </div>

      {/* ==================== PAYROLL SUMMARY STRIP ==================== */}
      <div
        className={`border rounded-lg grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x ${
          isDark
            ? 'bg-slate-900 border-slate-800 divide-slate-800'
            : 'bg-white border-slate-200 divide-slate-200'
        }`}
      >
        <div className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Total Staff
          </div>
          <div className="text-lg font-extrabold tabular-nums mt-0.5">
            {totals.totalStaff}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Present Today
          </div>
          <div className="text-lg font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
            {totals.presentToday} / {totals.totalStaff}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Earned Base ({selectedYm})
          </div>
          <div className="text-lg font-extrabold tabular-nums mt-0.5">
            {formatInr(totals.totalEarned)}
          </div>
        </div>
        <div className="p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Trip TA / Advance & Paid
          </div>
          <div className="text-sm font-bold tabular-nums mt-1">
            <span className="text-sky-600 dark:text-sky-400">
              +{formatInr(totals.totalTripTa)}
            </span>{' '}
            <span className="text-slate-400">·</span>{' '}
            <span className="text-rose-600 dark:text-rose-400">
              -{formatInr(totals.totalPaidOrAdv)}
            </span>
          </div>
        </div>
        <div className="p-3.5 col-span-2 sm:col-span-1">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Net Payable Balance
          </div>
          <div className="text-lg font-extrabold tabular-nums text-[#e6680c] dark:text-amber-400 mt-0.5">
            {formatInr(totals.totalNet)}
          </div>
        </div>
      </div>

      {/* ==================== SEARCH & FILTERS (HIDDEN FOR STAFF SELF-ONLY) ==================== */}
      {!isStaffSelfOnly && (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search staff name, route, vehicle, mobile..."
            className={`w-full pl-9 pr-3 py-2 rounded border text-xs ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className={`px-3 py-2 rounded border text-xs font-semibold ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          >
            <option value="All">All Roles</option>
            {STAFF_POSTS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <div
            className={`inline-flex rounded border overflow-hidden text-xs ${
              isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'
            }`}
          >
            {(
              [
                ['all', 'All'],
                ['P', 'P'],
                ['H', 'H'],
                ['A', 'A'],
                ['unmarked', 'Pending'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTodayFilter(id)}
                className={`px-2.5 py-2 font-bold transition-colors ${
                  todayFilter === id
                    ? 'bg-[#e6680c] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
      )}

      {/* ==================== STAFF ROSTER LIST ==================== */}
      {filteredStaff.length === 0 ? (
        <div
          className={`border rounded-lg p-8 sm:p-12 text-center space-y-3 ${
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <Users className="w-10 h-10 mx-auto text-slate-400" />
          <h3 className="text-base font-extrabold">
            {isStaffSelfOnly
              ? 'Your Staff Record Not Found'
              : visibleStaffList.length === 0
                ? 'No Staff Added Yet'
                : 'No matching staff found'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {isStaffSelfOnly
              ? 'Ask your Courier Service Centre Admin to add your Mobile Number & Staff PIN in Staff Management.'
              : 'Add Delivery Riders, Truck / Van Drivers, Booking Clerks, Loaders, and Supervisors to manage daily attendance (Hazri), Trip TA / Bhatta, Advances, Monthly Calendar, and Salary Slips.'}
          </p>
          {!isStaffSelfOnly && (
            <button
              type="button"
              onClick={openAddStaff}
              className="px-4 py-2.5 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Staff Member</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredStaff.map((member) => {
            const m = staffMetricsMap.get(member.id);
            const todayStatus = member.attendance?.[today];
            const cleanDigits = (member.phone || '').replace(/\D/g, '');
            const displayPin =
              member.accessPin ||
              (cleanDigits.length >= 4 ? cleanDigits.slice(-4) : '1234');

            return (
              <article
                key={member.id}
                className={`border rounded-lg p-4 space-y-3 ${
                  isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  {/* Identity & Metadata (Zero-pill clean text with separators) */}
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm sm:text-base font-extrabold">
                        {member.name}
                      </h4>
                      {!isStaffSelfOnly && (
                        <button
                          type="button"
                          onClick={() => openEditStaff(member)}
                          aria-label="Edit staff"
                          className="p-1 text-slate-400 hover:text-[#e6680c] rounded"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {member.post}
                      </span>
                      {member.vehicleOrRoute && (
                        <>
                          <span>·</span>
                          <span>{member.vehicleOrRoute}</span>
                        </>
                      )}
                      {member.phone && (
                        <>
                          <span>·</span>
                          <span className="font-mono tabular-nums">{member.phone}</span>
                        </>
                      )}
                      <span>·</span>
                      <span className="font-mono tabular-nums font-semibold">
                        {member.salaryType === 'daily'
                          ? `${formatInr(member.dailyRate)}/day`
                          : `${formatInr(member.monthlySalary)}/mo`}
                      </span>
                      {!isStaffSelfOnly && (
                        <>
                          <span>·</span>
                          <span className="font-mono tabular-nums text-sky-700 dark:text-sky-400 font-semibold">
                            Login PIN: {displayPin}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Today's Attendance: Interactive for Centre Admin, Status Badge for Staff Self */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mr-1">
                      Today:
                    </span>
                    {isStaffSelfOnly ? (
                      <span
                        className={`px-3 py-1.5 rounded border text-xs font-extrabold ${
                          todayStatus
                            ? ATTENDANCE_META[todayStatus].activeCls
                            : isDark
                              ? 'border-slate-700 bg-slate-950 text-slate-400'
                              : 'border-slate-300 bg-slate-50 text-slate-500'
                        }`}
                      >
                        {todayStatus ? ATTENDANCE_META[todayStatus].label : 'Not Marked Yet'}
                      </span>
                    ) : (
                      (['P', 'H', 'A', 'L'] as const).map((code) => {
                        const active = todayStatus === code;
                        return (
                          <button
                            key={code}
                            type="button"
                            onClick={() => handleMarkAttendance(member.id, today, code)}
                            title={ATTENDANCE_META[code].label}
                            className={`w-9 h-9 rounded border text-xs font-extrabold transition-colors ${
                              active
                                ? ATTENDANCE_META[code].activeCls
                                : isDark
                                  ? 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                                  : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {code}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Monthly Attendance & Salary Breakdown Strip */}
                {m && (
                  <div
                    className={`grid grid-cols-2 sm:grid-cols-5 gap-2 px-3 py-2.5 rounded border text-xs ${
                      isDark
                        ? 'bg-slate-950 border-slate-800'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div>
                      <span className="text-slate-500 block text-[11px]">
                        Days ({selectedYm})
                      </span>
                      <span className="font-mono font-bold tabular-nums">
                        P:{m.pCount} · H:{m.hCount} · A:{m.aCount}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">
                        Base Earned
                      </span>
                      <span className="font-mono font-bold tabular-nums">
                        {formatInr(m.earnedBase)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">
                        Trip TA / Bhatta
                      </span>
                      <span className="font-mono font-bold tabular-nums text-sky-600 dark:text-sky-400">
                        +{formatInr(m.tripTa)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">
                        Advance & Paid
                      </span>
                      <span className="font-mono font-bold tabular-nums text-rose-600 dark:text-rose-400">
                        -{formatInr(m.advances + m.salaryPaid)}
                      </span>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <span className="text-slate-500 block text-[11px]">
                        Net Payable
                      </span>
                      <span className="font-mono font-extrabold tabular-nums text-[#e6680c] dark:text-amber-400">
                        {formatInr(m.netBalance)}
                      </span>
                    </div>
                  </div>
                )}

                {/* Per-Staff Action Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCalendarStaffId(member.id)}
                      className={`px-3 py-1.5 rounded border text-xs font-bold inline-flex items-center gap-1.5 ${
                        isDark
                          ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                          : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <CalendarDays className="w-3.5 h-3.5 text-[#e6680c]" />
                      <span>Calendar</span>
                    </button>
                    {!isStaffSelfOnly && (
                      <button
                        type="button"
                        onClick={() => openPayoutModal(member.id, 'trip_bhatta')}
                        className={`px-3 py-1.5 rounded border text-xs font-bold inline-flex items-center gap-1.5 ${
                          isDark
                            ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                            : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Bhatta / Advance / Pay</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSlipStaffId(member.id)}
                      className={`px-3 py-1.5 rounded border text-xs font-bold inline-flex items-center gap-1.5 ${
                        isDark
                          ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                          : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5 text-sky-600" />
                      <span>Salary Slip</span>
                    </button>
                    {!isStaffSelfOnly && canInspectStaff && (
                      <button
                        type="button"
                        onClick={() => {
                          setInspectorInitialId(member.id);
                          setInspectorOpen(true);
                        }}
                        className={`px-3 py-1.5 rounded border text-xs font-bold inline-flex items-center gap-1.5 ${
                          isDark
                            ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                            : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Live View</span>
                      </button>
                    )}
                  </div>

                  {!isStaffSelfOnly && (
                    <button
                      type="button"
                      onClick={() => handleDeleteStaff(member.id)}
                      aria-label="Delete staff member"
                      className="p-2 rounded border border-rose-200 dark:border-rose-900/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ==================== MONTHLY STAFF PAYROLL & BHATTA REGISTER ==================== */}
      <section
        className={`border rounded-lg overflow-hidden ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}
      >
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-extrabold">
            {isStaffSelfOnly ? 'My ' : 'Staff '}Trip TA, Advance & Salary Register ({formatMonthLabel(selectedYm)})
          </h3>
          <span className="text-xs font-bold tabular-nums text-slate-500">
            {monthStaffLedger.length} entries
          </span>
        </div>

        {monthStaffLedger.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No Trip TA, Advance, or Salary payment entries recorded in{' '}
            {formatMonthLabel(selectedYm)}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead
                className={`border-b ${
                  isDark
                    ? 'bg-slate-950 border-slate-800 text-slate-400'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <tr>
                  <th className="py-2.5 px-4 font-bold">Date</th>
                  <th className="py-2.5 px-4 font-bold">Staff</th>
                  <th className="py-2.5 px-4 font-bold">Type</th>
                  <th className="py-2.5 px-4 font-bold">Note</th>
                  <th className="py-2.5 px-4 font-bold">Mode</th>
                  <th className="py-2.5 px-4 font-bold text-right">Amount</th>
                  {!isStaffSelfOnly && (
                    <th className="py-2.5 px-4 font-bold text-right">Del</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {monthStaffLedger.map((entry) => {
                  const member = visibleStaffList.find((s) => s.id === entry.staffId);
                  const typeLabel =
                    entry.type === 'trip_bhatta'
                      ? 'Trip TA / Bhatta (+)'
                      : entry.type === 'advance'
                        ? 'Advance (-)'
                        : 'Salary Paid (-)';
                  return (
                    <tr key={entry.id}>
                      <td className="py-2.5 px-4 font-mono tabular-nums">{entry.date}</td>
                      <td className="py-2.5 px-4 font-bold">
                        {member?.name || 'Staff'}
                      </td>
                      <td className="py-2.5 px-4">{typeLabel}</td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                        {entry.note}
                      </td>
                      <td className="py-2.5 px-4">{entry.mode}</td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono font-bold tabular-nums ${
                          entry.type === 'trip_bhatta'
                            ? 'text-sky-600 dark:text-sky-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {entry.type === 'trip_bhatta' ? '+' : '-'}
                        {formatInr(entry.amount)}
                      </td>
                      {!isStaffSelfOnly && (
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteLedgerEntry(entry)}
                            aria-label="Delete staff ledger entry"
                            className="p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ==================== MODAL: ADD / EDIT STAFF ==================== */}
      {staffModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Staff Profile Form"
        >
          <div
            className={`w-full max-w-md rounded-lg border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="bg-[#e6680c] text-white px-4 py-3 flex items-center justify-between">
              <span className="text-sm font-extrabold">
                {editingStaffId ? 'Edit Staff Member' : 'Add Transport / Courier Staff'}
              </span>
              <button
                type="button"
                onClick={() => setStaffModalOpen(false)}
                aria-label="Close staff modal"
                className="p-1 hover:bg-white/15 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveStaff} className="p-5 space-y-3.5 text-xs">
              <label className="block space-y-1">
                <span className="font-bold">Full Name*</span>
                <input
                  type="text"
                  value={stName}
                  onChange={(e) => setStName(e.target.value)}
                  placeholder="e.g. Ramesh Kumar"
                  required
                  className={`w-full px-3 py-2 rounded border text-sm ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-bold">Role / Post</span>
                  <select
                    value={stPost}
                    onChange={(e) => setStPost(e.target.value)}
                    className={`w-full px-3 py-2 rounded border text-xs ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  >
                    {STAFF_POSTS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-bold">Mobile Number</span>
                  <input
                    type="tel"
                    value={stPhone}
                    onChange={(e) => setStPhone(e.target.value)}
                    placeholder="98XXXXXXXX"
                    className={`w-full px-3 py-2 rounded border text-xs font-mono ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-bold">Assigned Vehicle / Beat / Route</span>
                <input
                  type="text"
                  value={stRoute}
                  onChange={(e) => setStRoute(e.target.value)}
                  placeholder="e.g. City East Beat · Bike, or MP-09 Truck"
                  className={`w-full px-3 py-2 rounded border text-xs ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-bold">Salary Basis</span>
                  <select
                    value={stSalaryType}
                    onChange={(e) =>
                      setStSalaryType(e.target.value as 'monthly' | 'daily')
                    }
                    className={`w-full px-3 py-2 rounded border text-xs ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  >
                    <option value="monthly">Monthly Salary</option>
                    <option value="daily">Daily Dihadi Rate</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-bold">
                    {stSalaryType === 'daily' ? 'Daily Rate (₹)' : 'Monthly Salary (₹)'}
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={stRate}
                    onChange={(e) => setStRate(e.target.value)}
                    className={`w-full px-3 py-2 rounded border text-sm font-mono tabular-nums ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-bold">
                  Staff Self-Login PIN (4 digits · default: last 4 of mobile)
                </span>
                <input
                  type="text"
                  maxLength={8}
                  value={stAccessPin}
                  onChange={(e) => setStAccessPin(e.target.value)}
                  placeholder="Auto (last 4 digits of mobile) or custom PIN"
                  className={`w-full px-3 py-2 rounded border text-xs font-mono ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStaffModalOpen(false)}
                  className={`px-4 py-2 rounded border font-bold ${
                    isDark ? 'border-slate-700' : 'border-slate-300'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white font-extrabold"
                >
                  Save Staff
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: MONTHLY ATTENDANCE CALENDAR ==================== */}
      {calendarMember && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Monthly Attendance Calendar"
        >
          <div
            className={`w-full max-w-md rounded-lg border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="bg-[#e6680c] text-white px-4 py-3 flex items-center justify-between">
              <div>
                <div className="text-sm font-extrabold">{calendarMember.name}</div>
                <div className="text-[11px] text-amber-100">
                  {formatMonthLabel(selectedYm)} · {isStaffSelfOnly ? 'Attendance Record (View Only)' : 'Tap any date to mark'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCalendarStaffId(null)}
                aria-label="Close calendar"
                className="p-1 hover:bg-white/15 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Brush Selector (Centre Admin only) */}
              {!isStaffSelfOnly && (
                <div className="flex items-center justify-between gap-1.5">
                  {(['P', 'H', 'A', 'L', 'clear'] as const).map((code) => {
                    const active = calendarActiveCode === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setCalendarActiveCode(code)}
                        className={`flex-1 py-2 rounded border text-xs font-extrabold transition-colors ${
                          active
                            ? code === 'clear'
                              ? 'bg-slate-800 text-white border-slate-800'
                              : ATTENDANCE_META[code].activeCls
                            : isDark
                              ? 'border-slate-700 bg-slate-950 text-slate-300'
                              : 'border-slate-300 bg-slate-50 text-slate-700'
                        }`}
                      >
                        {code === 'clear' ? 'Clear' : ATTENDANCE_META[code].label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {Array.from({ length: daysInSelectedMonth }, (_, i) => {
                  const dayNum = i + 1;
                  const dateKey = `${selectedYm}-${String(dayNum).padStart(2, '0')}`;
                  const status = calendarMember.attendance?.[dateKey];
                  const isToday = dateKey === today;
                  return (
                    <button
                      key={dateKey}
                      type="button"
                      disabled={isStaffSelfOnly}
                      onClick={() =>
                        handleMarkAttendance(
                          calendarMember.id,
                          dateKey,
                          calendarActiveCode
                        )
                      }
                      className={`h-11 rounded border flex flex-col items-center justify-center text-xs transition-colors ${
                        status
                          ? ATTENDANCE_META[status].cellCls
                          : isDark
                            ? 'border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      } ${isToday ? 'ring-2 ring-[#e6680c]' : ''} ${isStaffSelfOnly ? 'cursor-default' : ''}`}
                    >
                      <span className="font-mono text-[11px] font-bold leading-none">
                        {dayNum}
                      </span>
                      <span className="text-[10px] font-extrabold mt-0.5 leading-none">
                        {status || '·'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: TRIP BHATTA / ADVANCE / SALARY PAY ==================== */}
      {payoutMember && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Staff Payout and Bhatta"
        >
          <div
            className={`w-full max-w-md rounded-lg border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="bg-[#e6680c] text-white px-4 py-3 flex items-center justify-between">
              <span className="text-sm font-extrabold">
                {payoutMember.name} · Bhatta / Payment
              </span>
              <button
                type="button"
                onClick={() => setPayoutStaffId(null)}
                aria-label="Close payout modal"
                className="p-1 hover:bg-white/15 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePayout} className="p-5 space-y-3.5 text-xs">
              <label className="block space-y-1">
                <span className="font-bold">Entry Type</span>
                <select
                  value={payType}
                  onChange={(e) =>
                    setPayType(
                      e.target.value as 'trip_bhatta' | 'advance' | 'salary_paid'
                    )
                  }
                  className={`w-full px-3 py-2 rounded border text-xs ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                >
                  <option value="trip_bhatta">Trip TA / Route Bhatta (+)</option>
                  <option value="advance">Staff Advance (-)</option>
                  <option value="salary_paid">Salary Payment (-)</option>
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-bold">Amount (₹)*</span>
                  <input
                    type="number"
                    min="1"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="500"
                    required
                    className={`w-full px-3 py-2 rounded border text-sm font-mono tabular-nums ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-bold">Mode</span>
                  <select
                    value={payMode}
                    onChange={(e) =>
                      setPayMode(e.target.value as 'Cash' | 'UPI' | 'Bank')
                    }
                    className={`w-full px-3 py-2 rounded border text-xs ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank">Bank</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-bold">Date</span>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className={`w-full px-3 py-2 rounded border text-xs font-mono ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-bold">Note / Trip Detail</span>
                  <input
                    type="text"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    placeholder="e.g. Indore trip TA"
                    className={`w-full px-3 py-2 rounded border text-xs ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPayoutStaffId(null)}
                  className={`px-4 py-2 rounded border font-bold ${
                    isDark ? 'border-slate-700' : 'border-slate-300'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold"
                >
                  Save Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: SALARY SLIP ==================== */}
      {slipMember && slipMetrics && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Staff Salary Slip"
        >
          <div
            className={`w-full max-w-md rounded-lg border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="bg-[#eab286] dark:bg-amber-900/80 text-slate-950 dark:text-amber-50 px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span className="text-sm font-extrabold">
                  Salary Slip · {formatMonthLabel(selectedYm)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSlipStaffId(null)}
                aria-label="Close salary slip"
                className="p-1 hover:bg-black/10 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="font-extrabold text-sm">{data.companyName}</div>
                <div className="text-slate-500 mt-0.5">
                  Staff: <strong className="text-slate-900 dark:text-white">{slipMember.name}</strong> ({slipMember.post})
                  {slipMember.vehicleOrRoute ? ` · ${slipMember.vehicleOrRoute}` : ''}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Attendance Summary</span>
                  <span className="font-mono font-bold tabular-nums">
                    P: {slipMetrics.pCount} · H: {slipMetrics.hCount} · A: {slipMetrics.aCount} · L: {slipMetrics.lCount}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payable Days</span>
                  <span className="font-mono font-bold tabular-nums">
                    {slipMetrics.payableDays} days
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Base Salary Earned</span>
                  <span className="font-mono font-bold tabular-nums">
                    {formatInr(slipMetrics.earnedBase)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Trip TA / Bhatta (+)</span>
                  <span className="font-mono font-bold tabular-nums text-sky-600 dark:text-sky-400">
                    +{formatInr(slipMetrics.tripTa)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Advance Taken (-)</span>
                  <span className="font-mono font-bold tabular-nums text-rose-600 dark:text-rose-400">
                    -{formatInr(slipMetrics.advances)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Salary Already Paid (-)</span>
                  <span className="font-mono font-bold tabular-nums text-rose-600 dark:text-rose-400">
                    -{formatInr(slipMetrics.salaryPaid)}
                  </span>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-slate-200 dark:border-slate-800 text-sm font-extrabold">
                  <span>Net Payable Balance</span>
                  <span className="font-mono tabular-nums text-[#e6680c] dark:text-amber-400">
                    {formatInr(slipMetrics.netBalance)}
                  </span>
                </div>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const text = `${data.companyName}\nSalary Slip (${formatMonthLabel(selectedYm)})\nStaff: ${slipMember.name} (${slipMember.post})\nPresent: ${slipMetrics.pCount}, Half: ${slipMetrics.hCount}, Absent: ${slipMetrics.aCount}\nEarned: ${formatInr(slipMetrics.earnedBase)}\nTrip TA: +${formatInr(slipMetrics.tripTa)}\nAdvance: -${formatInr(slipMetrics.advances)}\nPaid: -${formatInr(slipMetrics.salaryPaid)}\nNet Payable: ${formatInr(slipMetrics.netBalance)}`;
                    navigator.clipboard?.writeText(text);
                    showToast('Salary slip copied to clipboard');
                  }}
                  className={`flex-1 py-2.5 px-3 rounded border font-bold inline-flex items-center justify-center gap-1.5 ${
                    isDark ? 'border-slate-700' : 'border-slate-300'
                  }`}
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Summary</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex-1 py-2.5 px-3 rounded bg-slate-900 dark:bg-slate-800 text-white font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Slip</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: DEVELOPER STAFF LIVE INSPECTOR ==================== */}
      {canInspectStaff && (
        <DeveloperStaffInspectorModal
          isOpen={inspectorOpen}
          onClose={() => setInspectorOpen(false)}
          businessName={data.companyName}
          businessCategoryLabel={data.serviceType}
          businessProfile={businessProfile}
          entries={inspectorEntries}
          initialStaffId={inspectorInitialId}
          theme={isDark ? 'dark' : 'light'}
          onToggleTheme={onToggleTheme}
          onOpenCreateStaff={() => {
            setInspectorOpen(false);
            openAddStaff();
          }}
          onOpenSyncSandbox={onOpenSyncSandbox}
          cloudJoinCode={cloudJoinCode}
          isCloudConnected={isCloudConnected}
          ownerPhone={ownerPhone}
          defaultSalaryRule={{
            basis: 'calendar_days',
            sundayPaid: false,
            deductAbsentOnly: false,
          }}
          onCommitAccountChange={(staffId: string, updated: Account, opts) => {
            setData((prev) =>
              applyInspectorAccountToTransport(prev, staffId, updated, {
                salaryRule: opts?.salaryRule,
                monthKey: opts?.monthKey,
              })
            );
            showToast('Staff record synced');
          }}
        />
      )}
    </div>
  );
};
