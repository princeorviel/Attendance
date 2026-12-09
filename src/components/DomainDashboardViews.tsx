import React, { useMemo, useState } from 'react';
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  IndianRupee,
  Receipt,
  Share2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  Account,
  AttendanceStatus,
  MoneyEntry,
  SalaryRule,
} from '../types';
import {
  MONTH_NAMES,
  calculateMonthSummary,
  formatRs,
} from '../utils/hazri';
import { BusinessDomainConfig } from '../utils/businessDomain';
import { Avatar } from './Avatar';

interface CollectionAccountRow {
  account: Account;
  index: number;
  calc: ReturnType<typeof calculateMonthSummary>;
  monthlyFeeOrRent: number;
  extraCharges: number;
  collected: number;
  dueAmount: number;
  status: 'paid' | 'partial' | 'due' | 'unset';
  todayStatus: AttendanceStatus;
}

export function computeCollectionRows(
  accounts: Account[],
  staffAccounts: Account[],
  year: number,
  monthIndex: number,
  upToDate: string,
  todayKey: string,
  defaultSalaryRule?: SalaryRule
): CollectionAccountRow[] {
  return staffAccounts.map((acct) => {
    const originalIdx = Math.max(
      0,
      accounts.findIndex((a) => a.id === acct.id)
    );
    const calc = calculateMonthSummary(
      acct,
      year,
      monthIndex,
      upToDate,
      todayKey,
      defaultSalaryRule
    );
    const monthlyFeeOrRent = calc.salary || calc.lastKnownSalary || 0;
    const extraCharges = calc.totalAdvance + calc.totalLoanEmi;
    const totalExpected = monthlyFeeOrRent + extraCharges;
    const collected = calc.totalPayment;
    const dueAmount = Math.max(0, totalExpected - collected);

    let status: CollectionAccountRow['status'] = 'unset';
    if (totalExpected > 0) {
      if (dueAmount <= 0) status = 'paid';
      else if (collected > 0) status = 'partial';
      else status = 'due';
    } else if (collected > 0) {
      status = 'paid';
    }

    return {
      account: acct,
      index: originalIdx,
      calc,
      monthlyFeeOrRent,
      extraCharges,
      collected,
      dueAmount,
      status,
      todayStatus: acct.days?.[todayKey]?.s || '',
    };
  });
}

interface DomainViewSharedProps {
  domain: BusinessDomainConfig;
  accounts: Account[];
  staffAccounts: Account[];
  activeShopName?: string;
  year: number;
  monthIndex: number;
  todayKey: string;
  upToDate: string;
  defaultSalaryRule?: SalaryRule;
  readOnlyAttendance?: boolean;
  readOnlyFinance?: boolean;
  canCreateAccount?: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onOpenMonthPicker: () => void;
  onOpenCalendar?: () => void;
  onSelectStaff: (
    accountId: string,
    targetSlide?: 'duty' | 'calendar' | 'salary' | 'ledger'
  ) => void;
  onOpenCreateAccount: () => void;
  onOpenStaffSlip: (accountId: string) => void;
  onMarkStaffToday?: (accountId: string, status: AttendanceStatus) => void;
  onMarkAllPresent?: (dateKey?: string) => void;
  onAddStaffLedgerEntry?: (
    accountId: string,
    entry: Omit<MoneyEntry, 'id'>
  ) => { ok: boolean; error?: string };
  onToast: (msg: string) => void;
}

/* ========================================================================== */
/* 1. LANDLORD TAB 1: TENANTS & MONTHLY RENT STATUS DASHBOARD                 */
/* ========================================================================== */
export const LandlordTenantsDashboard: React.FC<DomainViewSharedProps> = ({
  domain,
  accounts,
  staffAccounts,
  activeShopName,
  year,
  monthIndex,
  todayKey,
  upToDate,
  defaultSalaryRule,
  readOnlyFinance,
  canCreateAccount,
  onPrevMonth,
  onNextMonth,
  onOpenMonthPicker,
  onSelectStaff,
  onOpenCreateAccount,
  onOpenStaffSlip,
  onAddStaffLedgerEntry,
  onToast,
}) => {
  const [filter, setFilter] = useState<'all' | 'due' | 'paid'>('all');
  const [quickCollectTarget, setQuickCollectTarget] = useState<string | null>(null);
  const [quickAmount, setQuickAmount] = useState<string>('');
  const [quickNote, setQuickNote] = useState<string>('');

  const rows = useMemo(
    () =>
      computeCollectionRows(
        accounts,
        staffAccounts,
        year,
        monthIndex,
        upToDate,
        todayKey,
        defaultSalaryRule
      ),
    [accounts, staffAccounts, year, monthIndex, upToDate, todayKey, defaultSalaryRule]
  );

  const stats = useMemo(() => {
    let paid = 0;
    let due = 0;
    let partial = 0;
    let totalExpected = 0;
    let totalCollected = 0;
    for (const r of rows) {
      if (r.status === 'paid') paid += 1;
      else if (r.status === 'partial') partial += 1;
      else due += 1;
      totalExpected += r.monthlyFeeOrRent + r.extraCharges;
      totalCollected += r.collected;
    }
    const pct =
      totalExpected > 0
        ? Math.min(100, Math.round((totalCollected / totalExpected) * 100))
        : 0;
    return { paid, due, partial, totalExpected, totalCollected, pct };
  }, [rows]);

  const filteredRows = useMemo(() => {
    if (filter === 'paid') return rows.filter((r) => r.status === 'paid');
    if (filter === 'due') return rows.filter((r) => r.status !== 'paid');
    return rows;
  }, [rows, filter]);

  const handleQuickCollect = (e: React.FormEvent, row: CollectionAccountRow) => {
    e.preventDefault();
    if (!onAddStaffLedgerEntry) return;
    const amt = Number(quickAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      onToast('Please enter a valid rent amount (₹)');
      return;
    }
    const res = onAddStaffLedgerEntry(row.account.id, {
      t: 'pay',
      a: amt,
      d: todayKey,
      n: quickNote.trim() || `${MONTH_NAMES[monthIndex]} Rent`,
    });
    if (!res.ok) {
      onToast(res.error || 'Could not record rent');
      return;
    }
    onToast(`Rent ${formatRs(amt)} collected from ${row.account.name}`);
    setQuickCollectTarget(null);
    setQuickAmount('');
    setQuickNote('');
  };

  return (
    <div className="space-y-3">
      {/* Property Occupancy & Rent Hero Card */}
      <section className="overflow-hidden rounded-2xl border border-amber-200/80 bg-white shadow-2xs dark:border-amber-900/50 dark:bg-slate-900">
        <div className={`bg-gradient-to-r ${domain.theme.heroGradient} px-4 py-3.5 text-white`}>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-100">
                <Building2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {activeShopName || 'My Property'} · {MONTH_NAMES[monthIndex]} {year}
                </span>
              </div>
              <h1 className="font-display mt-0.5 text-base font-bold text-white">
                {domain.copy.todayHeading}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={onPrevMonth}
                className="touch-manipulation flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onOpenMonthPicker}
                className="touch-manipulation whitespace-nowrap rounded-lg bg-white/20 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-white/30"
              >
                {MONTH_NAMES[monthIndex].slice(0, 3)}
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={onNextMonth}
                className="touch-manipulation flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Rent Collection Progress Bar */}
          <div className="mt-3">
            <div className="flex items-center justify-between text-[11px] font-semibold text-amber-50">
              <span>
                Collected: <strong className="font-mono-num">{formatRs(stats.totalCollected)}</strong>
              </span>
              <span className="font-mono-num">
                {stats.pct}% of {formatRs(stats.totalExpected)}
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-black/20">
              <div
                className="h-full rounded-full bg-white transition-all duration-300"
                style={{ width: `${stats.pct}%` }}
              />
            </div>
          </div>
        </div>

        {/* 4 Rent Status KPIs */}
        <div className="grid grid-cols-4 gap-2 p-3.5">
          <button
            type="button"
            onClick={() => setFilter(filter === 'paid' ? 'all' : 'paid')}
            className={`touch-manipulation rounded-xl border p-2 text-center transition-colors ${
              filter === 'paid'
                ? 'border-emerald-400 bg-emerald-50 dark:border-emerald-600 dark:bg-emerald-950/50'
                : 'border-emerald-100 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/25'
            }`}
          >
            <div className="font-mono-num text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
              {stats.paid}
            </div>
            <div className="text-[10.5px] font-semibold text-emerald-800/80 dark:text-emerald-300/80">
              Paid
            </div>
          </button>

          <button
            type="button"
            onClick={() => setFilter(filter === 'due' ? 'all' : 'due')}
            className={`touch-manipulation rounded-xl border p-2 text-center transition-colors ${
              filter === 'due'
                ? 'border-rose-400 bg-rose-50 dark:border-rose-600 dark:bg-rose-950/50'
                : 'border-rose-100 bg-rose-50/60 dark:border-rose-900/50 dark:bg-rose-950/25'
            }`}
          >
            <div className="font-mono-num text-lg font-extrabold text-rose-600 dark:text-rose-400">
              {stats.due}
            </div>
            <div className="text-[10.5px] font-semibold text-rose-800/80 dark:text-rose-300/80">
              Due
            </div>
          </button>

          <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-2 text-center dark:border-amber-900/50 dark:bg-amber-950/25">
            <div className="font-mono-num text-lg font-extrabold text-amber-700 dark:text-amber-400">
              {stats.partial}
            </div>
            <div className="text-[10.5px] font-semibold text-amber-800/80 dark:text-amber-300/80">
              Partial
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFilter('all')}
            className="touch-manipulation rounded-xl border border-slate-200/80 bg-slate-50 p-2 text-center dark:border-slate-800 dark:bg-slate-800/50"
          >
            <div className="font-mono-num text-lg font-extrabold text-slate-800 dark:text-slate-100">
              {rows.length}
            </div>
            <div className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
              Tenants
            </div>
          </button>
        </div>

        {canCreateAccount && (
          <div className="border-t border-slate-100 px-3.5 py-2.5 dark:border-slate-800">
            <button
              type="button"
              onClick={onOpenCreateAccount}
              className="touch-manipulation flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-amber-700 active:scale-[0.985]"
            >
              <UserPlus className="h-4 w-4" />
              <span>{domain.addEntityLabel} / Room</span>
            </button>
          </div>
        )}
      </section>

      {/* Tenant Directory & 1-Tap Rent Collect */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
            <Users className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            <span>
              {domain.allEntitiesLabel} ({rows.length})
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
            {(
              [
                ['all', 'All'],
                ['due', 'Due'],
                ['paid', 'Paid'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`touch-manipulation rounded-md px-2.5 py-1 text-[10.5px] font-semibold transition-colors ${
                  filter === k
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-950 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No tenants match this filter for {MONTH_NAMES[monthIndex]}.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredRows.map((row) => {
              const isOpen = quickCollectTarget === row.account.id;
              return (
                <div key={row.account.id} className="px-3.5 py-3">
                  <div className="flex items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectStaff(row.account.id, 'salary')}
                      className="touch-manipulation flex min-w-0 flex-1 items-center gap-2.5 text-left hover:opacity-80"
                    >
                      <Avatar account={row.account} index={row.index} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {row.account.name}
                          </span>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {row.monthlyFeeOrRent > 0
                            ? `${formatRs(row.monthlyFeeOrRent)}/mo`
                            : domain.copy.baseAmountNotSet}
                          {row.extraCharges > 0
                            ? ` + ${formatRs(row.extraCharges)} bill`
                            : ''}
                          {' · '}
                          {row.status === 'paid' ? (
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              Rent Paid
                            </span>
                          ) : row.dueAmount > 0 ? (
                            <span className="font-semibold text-rose-600 dark:text-rose-400">
                              Due {formatRs(row.dueAmount)}
                            </span>
                          ) : (
                            <span>Tap to set rent</span>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {!readOnlyFinance &&
                        onAddStaffLedgerEntry &&
                        row.status !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isOpen) {
                                setQuickCollectTarget(null);
                              } else {
                                setQuickCollectTarget(row.account.id);
                                setQuickAmount(
                                  row.dueAmount > 0 ? String(row.dueAmount) : ''
                                );
                                setQuickNote('');
                              }
                            }}
                            className="touch-manipulation inline-flex h-9 items-center gap-1 rounded-xl bg-amber-600 px-3 text-[11px] font-bold text-white shadow-2xs transition-colors hover:bg-amber-700 active:scale-95"
                          >
                            <IndianRupee className="h-3.5 w-3.5" />
                            <span>Collect</span>
                          </button>
                        )}
                      <button
                        type="button"
                        aria-label={`Rent receipt for ${row.account.name}`}
                        onClick={() => onOpenStaffSlip(row.account.id)}
                        className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Receipt className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Quick Inline Rent Collect Drawer */}
                  {isOpen && (
                    <form
                      onSubmit={(e) => handleQuickCollect(e, row)}
                      className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 p-2.5 dark:border-amber-900/50 dark:bg-amber-950/30"
                    >
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        required
                        value={quickAmount}
                        onChange={(e) => setQuickAmount(e.target.value)}
                        placeholder="Rent amount ₹"
                        className="h-9 w-28 rounded-lg border border-amber-200 bg-white px-2.5 font-mono-num text-xs font-bold text-slate-900 focus:border-amber-500 focus:outline-none dark:border-amber-800 dark:bg-slate-900 dark:text-white"
                      />
                      <input
                        type="text"
                        value={quickNote}
                        onChange={(e) => setQuickNote(e.target.value)}
                        placeholder="UPI / Cash note"
                        className="h-9 min-w-[110px] flex-1 rounded-lg border border-amber-200 bg-white px-2.5 text-xs text-slate-900 focus:border-amber-500 focus:outline-none dark:border-amber-800 dark:bg-slate-900 dark:text-white"
                      />
                      <button
                        type="submit"
                        className="touch-manipulation h-9 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuickCollectTarget(null)}
                        aria-label="Cancel"
                        className="flex h-9 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-white/60"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

/* ========================================================================== */
/* 2. COACHING TAB 1: STUDENT CLASS ROLL-CALL + LIVE FEE STATUS               */
/* ========================================================================== */
const STUDENT_STATUS_BUTTONS: Array<{
  code: Exclude<AttendanceStatus, '' | 'O' | 'H'>;
  label: string;
  activeClass: string;
}> = [
  {
    code: 'P',
    label: 'P',
    activeClass: 'border-emerald-600 bg-emerald-600 text-white shadow-2xs',
  },
  {
    code: 'A',
    label: 'A',
    activeClass: 'border-red-600 bg-red-600 text-white shadow-2xs',
  },
  {
    code: 'L',
    label: 'L',
    activeClass: 'border-amber-500 bg-amber-500 text-white shadow-2xs',
  },
];

export const CoachingStudentsDashboard: React.FC<DomainViewSharedProps> = ({
  domain,
  accounts,
  staffAccounts,
  activeShopName,
  year,
  monthIndex,
  todayKey,
  upToDate,
  defaultSalaryRule,
  readOnlyAttendance,
  canCreateAccount,
  onOpenCalendar,
  onSelectStaff,
  onOpenCreateAccount,
  onMarkStaffToday,
  onMarkAllPresent,
  onToast,
}) => {
  const [filter, setFilter] = useState<'all' | 'pending' | 'present' | 'absent'>('all');

  const rows = useMemo(
    () =>
      computeCollectionRows(
        accounts,
        staffAccounts,
        year,
        monthIndex,
        upToDate,
        todayKey,
        defaultSalaryRule
      ),
    [accounts, staffAccounts, year, monthIndex, upToDate, todayKey, defaultSalaryRule]
  );

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let leave = 0;
    let pending = 0;
    for (const r of rows) {
      if (r.todayStatus === 'P') present += 1;
      else if (r.todayStatus === 'A') absent += 1;
      else if (r.todayStatus === 'L' || r.todayStatus === 'H') leave += 1;
      else pending += 1;
    }
    return { present, absent, leave, pending };
  }, [rows]);

  const filteredRows = useMemo(() => {
    if (filter === 'pending') return rows.filter((r) => !r.todayStatus);
    if (filter === 'present') return rows.filter((r) => r.todayStatus === 'P');
    if (filter === 'absent')
      return rows.filter((r) => r.todayStatus === 'A' || r.todayStatus === 'L');
    return rows;
  }, [rows, filter]);

  const todayParts = todayKey.split('-').map(Number);
  const todayDateObj = new Date(
    todayParts[0] || year,
    (todayParts[1] || monthIndex + 1) - 1,
    todayParts[2] || 1
  );
  const todayLabel = todayDateObj.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  return (
    <div className="space-y-3">
      {/* Coaching Class Roll-Call Hero */}
      <section className="overflow-hidden rounded-2xl border border-violet-200/80 bg-white shadow-2xs dark:border-violet-900/50 dark:bg-slate-900">
        <div className={`bg-gradient-to-r ${domain.theme.heroGradient} px-4 py-3.5 text-white`}>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-violet-100">
                <GraduationCap className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {todayLabel} · {activeShopName || 'My Coaching'}
                </span>
              </div>
              <h1 className="font-display mt-0.5 text-base font-bold text-white">
                {domain.copy.todayHeading}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {onOpenCalendar && (
                <button
                  type="button"
                  onClick={onOpenCalendar}
                  className="touch-manipulation inline-flex items-center gap-1 rounded-xl bg-white/15 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-white/25"
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  <span>Calendar</span>
                </button>
              )}
              {canCreateAccount && (
                <button
                  type="button"
                  onClick={onOpenCreateAccount}
                  className="touch-manipulation inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-bold text-violet-700 hover:bg-violet-50"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="p-3.5">
          {/* 4 Class Attendance KPIs */}
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => setFilter(filter === 'present' ? 'all' : 'present')}
              className="touch-manipulation rounded-xl border border-emerald-100 bg-emerald-50/70 p-2 text-center dark:border-emerald-900/50 dark:bg-emerald-950/25"
            >
              <div className="font-mono-num text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
                {counts.present}
              </div>
              <div className="text-[10.5px] font-semibold text-emerald-800/80 dark:text-emerald-300/80">
                Present
              </div>
            </button>
            <button
              type="button"
              onClick={() => setFilter(filter === 'absent' ? 'all' : 'absent')}
              className="touch-manipulation rounded-xl border border-rose-100 bg-rose-50/70 p-2 text-center dark:border-rose-900/50 dark:bg-rose-950/25"
            >
              <div className="font-mono-num text-lg font-extrabold text-rose-600 dark:text-rose-400">
                {counts.absent}
              </div>
              <div className="text-[10.5px] font-semibold text-rose-800/80 dark:text-rose-300/80">
                Absent
              </div>
            </button>
            <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-2 text-center dark:border-amber-900/50 dark:bg-amber-950/25">
              <div className="font-mono-num text-lg font-extrabold text-amber-600 dark:text-amber-400">
                {counts.leave}
              </div>
              <div className="text-[10.5px] font-semibold text-amber-800/80 dark:text-amber-300/80">
                Leave
              </div>
            </div>
            <button
              type="button"
              onClick={() => setFilter(filter === 'pending' ? 'all' : 'pending')}
              className="touch-manipulation rounded-xl border border-slate-200/80 bg-slate-50 p-2 text-center dark:border-slate-800 dark:bg-slate-800/50"
            >
              <div className="font-mono-num text-lg font-extrabold text-slate-700 dark:text-slate-200">
                {counts.pending}
              </div>
              <div className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                Pending
              </div>
            </button>
          </div>

          {!readOnlyAttendance && onMarkAllPresent && rows.length > 0 && (
            <button
              type="button"
              disabled={counts.pending === 0}
              onClick={() => {
                onMarkAllPresent();
                onToast(`Marked ${counts.pending} pending students Present`);
              }}
              className={`touch-manipulation mt-3 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all active:scale-[0.985] ${
                counts.pending > 0
                  ? 'bg-violet-600 text-white shadow-xs hover:bg-violet-700'
                  : 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {counts.pending > 0
                  ? `Mark All Pending Students Present (${counts.pending})`
                  : 'All Students Marked for Today'}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* Student Roll-Call List (P / A / L — No Half-Day clutter) */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
            <Users className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
            <span>
              {domain.allEntitiesLabel} ({rows.length})
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
            {(
              [
                ['all', 'All'],
                ['pending', 'Pending'],
                ['present', 'Present'],
                ['absent', 'Absent'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`touch-manipulation rounded-md px-2 py-1 text-[10.5px] font-semibold transition-colors ${
                  filter === k
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-950 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No students match this filter for today.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredRows.map((row) => (
              <div
                key={row.account.id}
                className="flex items-center justify-between gap-2.5 px-3.5 py-3"
              >
                <button
                  type="button"
                  onClick={() => onSelectStaff(row.account.id, 'duty')}
                  className="touch-manipulation flex min-w-0 flex-1 items-center gap-2.5 text-left hover:opacity-80"
                >
                  <Avatar account={row.account} index={row.index} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {row.account.name}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {row.calc.counts.P}P
                      </span>
                      {' · '}
                      {row.status === 'paid' ? (
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          Fee Paid
                        </span>
                      ) : row.dueAmount > 0 ? (
                        <span className="font-semibold text-amber-700 dark:text-amber-400">
                          Fee Due {formatRs(row.dueAmount)}
                        </span>
                      ) : (
                        <span>{domain.copy.baseAmountNotSet}</span>
                      )}
                    </div>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1.5">
                  {STUDENT_STATUS_BUTTONS.map((btn) => {
                    const active = row.todayStatus === btn.code;
                    return (
                      <button
                        key={btn.code}
                        type="button"
                        disabled={readOnlyAttendance || !onMarkStaffToday}
                        onClick={() => {
                          onMarkStaffToday?.(row.account.id, btn.code);
                          onToast(`${row.account.name} · Marked ${btn.code}`);
                        }}
                        className={`touch-manipulation flex h-9 w-9 items-center justify-center rounded-lg border text-xs font-bold transition-all active:scale-95 disabled:opacity-45 ${
                          active
                            ? btn.activeClass
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {btn.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

/* ========================================================================== */
/* 3. COLLECTION TAB 2: RENT (LANDLORD) & FEES (COACHING) SUMMARY DASHBOARD   */
/* ========================================================================== */
export const DomainCollectionFinanceOverview: React.FC<DomainViewSharedProps> = ({
  domain,
  accounts,
  staffAccounts,
  activeShopName,
  year,
  monthIndex,
  todayKey,
  upToDate,
  defaultSalaryRule,
  readOnlyFinance,
  onPrevMonth,
  onNextMonth,
  onOpenMonthPicker,
  onSelectStaff,
  onOpenStaffSlip,
  onAddStaffLedgerEntry,
  onToast,
}) => {
  const rows = useMemo(
    () =>
      computeCollectionRows(
        accounts,
        staffAccounts,
        year,
        monthIndex,
        upToDate,
        todayKey,
        defaultSalaryRule
      ),
    [accounts, staffAccounts, year, monthIndex, upToDate, todayKey, defaultSalaryRule]
  );

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        base: acc.base + r.monthlyFeeOrRent,
        charges: acc.charges + r.extraCharges,
        collected: acc.collected + r.collected,
        due: acc.due + r.dueAmount,
      }),
      { base: 0, charges: 0, collected: 0, due: 0 }
    );
  }, [rows]);

  const totalExpected = totals.base + totals.charges;
  const collectedPct =
    totalExpected > 0
      ? Math.min(100, Math.round((totals.collected / totalExpected) * 100))
      : 0;

  return (
    <div className="space-y-3">
      {/* Collection Summary Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {activeShopName
                ? `${activeShopName} · ${domain.tabs.salary}`
                : domain.copy.financeTitle}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {rows.length} {domain.entityPlural.toLowerCase()} · {collectedPct}% collected
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label="Previous month"
              onClick={onPrevMonth}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenMonthPicker}
              className="whitespace-nowrap rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100"
            >
              {MONTH_NAMES[monthIndex].slice(0, 3)} {year}
            </button>
            <button
              type="button"
              aria-label="Next month"
              onClick={onNextMonth}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 text-center">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {domain.copy.netLabel}
          </div>
          <div
            className={`font-mono-num mt-0.5 text-3xl font-extrabold tracking-tight ${
              totals.due > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {formatRs(totals.due)}
          </div>
        </div>

        {/* Collection Progress Bar */}
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${domain.theme.heroGradient} transition-all duration-300`}
            style={{ width: `${collectedPct}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-3 divide-x divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/70 py-2.5 text-center dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/40">
          <div className="px-2">
            <div className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
              {formatRs(totals.base)}
            </div>
            <div className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
              {domain.copy.earnedLabel}
            </div>
          </div>
          <div className="px-2">
            <div className="font-mono-num text-sm font-bold text-amber-600 dark:text-amber-400">
              {formatRs(totals.charges)}
            </div>
            <div className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
              {domain.copy.chargeOrAdvanceLabel}
            </div>
          </div>
          <div className="px-2">
            <div className="font-mono-num text-sm font-bold text-emerald-600 dark:text-emerald-400">
              {formatRs(totals.collected)}
            </div>
            <div className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
              {domain.copy.paidOrCollectedLabel}
            </div>
          </div>
        </div>
      </section>

      {/* Tenant-Wise Rent / Student-Wise Fees Breakdown */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-4 py-3 text-xs font-bold text-slate-900 dark:border-slate-800 dark:text-white">
          {domain.copy.breakdownTitle} ({rows.length})
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((row) => (
            <div
              key={row.account.id}
              className="flex items-center justify-between gap-2.5 px-3.5 py-3"
            >
              <button
                type="button"
                onClick={() => onSelectStaff(row.account.id, 'salary')}
                className="touch-manipulation flex min-w-0 flex-1 items-center gap-2.5 text-left hover:opacity-80"
              >
                <Avatar account={row.account} index={row.index} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {row.account.name}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {row.monthlyFeeOrRent > 0
                      ? `${formatRs(row.monthlyFeeOrRent)}/mo`
                      : `Tap to set ${domain.tabs.salary.toLowerCase()}`}
                    {row.extraCharges > 0
                      ? ` + ${formatRs(row.extraCharges)}`
                      : ''}
                    {row.collected > 0
                      ? ` · Paid ${formatRs(row.collected)}`
                      : ''}
                  </div>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-2">
                {!readOnlyFinance &&
                onAddStaffLedgerEntry &&
                row.dueAmount > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      const res = onAddStaffLedgerEntry(row.account.id, {
                        t: 'pay',
                        a: row.dueAmount,
                        d: todayKey,
                        n: `${MONTH_NAMES[monthIndex]} ${domain.tabs.salary}`,
                      });
                      if (res.ok) {
                        onToast(
                          `${domain.copy.paymentEntryLabel} ${formatRs(row.dueAmount)} · ${row.account.name}`
                        );
                      } else if (res.error) {
                        onToast(res.error);
                      }
                    }}
                    className={`touch-manipulation rounded-xl px-2.5 py-1.5 text-right ${domain.theme.accentSoftBg} ${domain.theme.accentSoftText}`}
                    title={`Mark ${formatRs(row.dueAmount)} received`}
                  >
                    <div className="font-mono-num text-xs font-extrabold">
                      {formatRs(row.dueAmount)}
                    </div>
                    <div className="text-[9.5px] font-bold">Tap to Collect</div>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectStaff(row.account.id, 'salary')}
                    className="text-right"
                  >
                    <div className="font-mono-num text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                      {row.status === 'paid' ? 'Paid' : formatRs(row.dueAmount)}
                    </div>
                    <div className="text-[10px] font-medium text-slate-400">
                      {row.status === 'paid' ? 'Settled' : 'Balance'}
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  aria-label={`${domain.copy.receiptLabel} for ${row.account.name}`}
                  onClick={() => onOpenStaffSlip(row.account.id)}
                  className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                >
                  <Share2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
