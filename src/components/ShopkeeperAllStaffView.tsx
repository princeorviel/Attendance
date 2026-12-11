import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Share2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  Account,
  AttendanceStatus,
  BusinessSetupProfile,
  MoneyEntry,
  MoneyEntryType,
  SalaryRule,
} from '../types';
import {
  MONTH_NAMES,
  WEEKDAYS,
  calculateMonthSummary,
  formatDisplayDate,
  formatRs,
  getMoneyEntryNote,
  getMonthDailyTaSummary,
  hasMoneyOnDate,
  makeDateKey,
} from '../utils/hazri';
import { calculateStaffStatutoryPayroll } from '../utils/businessCompliance';
import { BusinessDomainConfig, getDomainConfigById } from '../utils/businessDomain';
import { Avatar } from './Avatar';
import {
  CoachingStudentsDashboard,
  DomainCollectionFinanceOverview,
  LandlordTenantsDashboard,
} from './DomainDashboardViews';

export function getShopStaffAccounts(accounts: Account[]): Account[] {
  const hasExplicitOwner = accounts.some((a) => a.roleLabel === 'owner');
  const staffOnly = accounts.filter((a) => a.roleLabel !== 'owner');
  if (hasExplicitOwner) return staffOnly;
  return staffOnly.length > 0 ? staffOnly : accounts;
}

interface ShopkeeperCommonProps {
  accounts: Account[];
  activeShopName?: string;
  year: number;
  monthIndex: number;
  todayKey: string;
  upToDate: string;
  defaultSalaryRule?: SalaryRule;
  businessProfile?: BusinessSetupProfile | null;
  domain?: BusinessDomainConfig;
  readOnlyAttendance?: boolean;
  readOnlyFinance?: boolean;
  canCreateAccount?: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onOpenMonthPicker: () => void;
  onOpenYearPicker?: () => void;
  onResetToCurrentMonth?: () => void;
  onOpenCalendar?: () => void;
  onOpenSummary?: () => void;
  onSelectStaff: (accountId: string, targetSlide?: 'duty' | 'calendar' | 'salary' | 'ledger') => void;
  onOpenCreateAccount: () => void;
  onOpenStaffSlip: (accountId: string) => void;
  onMarkStaffToday?: (accountId: string, status: AttendanceStatus) => void;
  onMarkStaffDate?: (accountId: string, dateKey: string, status: AttendanceStatus) => void;
  onMarkAllPresent?: (dateKey?: string) => void;
  onAddStaffLedgerEntry?: (
    accountId: string,
    entry: Omit<MoneyEntry, 'id'>
  ) => { ok: boolean; error?: string };
  onToast: (msg: string) => void;
}

interface StaffSummaryRow {
  account: Account;
  index: number;
  calc: ReturnType<typeof calculateMonthSummary>;
  todayStatus: AttendanceStatus;
  todayInTime?: string;
}

function useAllStaffSummaries(
  accounts: Account[],
  year: number,
  monthIndex: number,
  upToDate: string,
  todayKey: string,
  defaultSalaryRule?: SalaryRule
): StaffSummaryRow[] {
  const staffAccounts = useMemo(() => getShopStaffAccounts(accounts), [accounts]);
  return useMemo(
    () =>
      staffAccounts.map((acct) => {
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
        const rec = acct.days?.[todayKey];
        return {
          account: acct,
          index: originalIdx,
          calc,
          todayStatus: rec?.s || '',
          todayInTime: rec?.inTime,
        };
      }),
    [staffAccounts, accounts, year, monthIndex, upToDate, todayKey, defaultSalaryRule]
  );
}

const STATUS_BUTTONS: {
  code: Exclude<AttendanceStatus, '' | 'O'>;
  label: string;
  activeClass: string;
}[] = [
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
    code: 'H',
    label: 'H',
    activeClass: 'border-violet-600 bg-violet-600 text-white shadow-2xs',
  },
  {
    code: 'L',
    label: 'L',
    activeClass: 'border-amber-500 bg-amber-500 text-white shadow-2xs',
  },
];

export const ShopkeeperAttendanceOverview: React.FC<ShopkeeperCommonProps> = (props) => {
  const {
    accounts,
    activeShopName,
    year,
    monthIndex,
    todayKey,
    upToDate,
    defaultSalaryRule,
    businessProfile,
    domain: incomingDomain,
    readOnlyAttendance,
    canCreateAccount,
    onOpenCalendar,
    onSelectStaff,
    onOpenCreateAccount,
    onMarkStaffToday,
    onMarkAllPresent,
    onToast,
  } = props;
  const domain = useMemo(
    () => incomingDomain || getDomainConfigById(businessProfile?.businessTypeId),
    [incomingDomain, businessProfile?.businessTypeId]
  );
  const staffAccounts = useMemo(() => getShopStaffAccounts(accounts), [accounts]);
  const [filter, setFilter] = useState<'all' | 'pending' | 'present' | 'absent'>('all');
  const rows = useAllStaffSummaries(
    accounts,
    year,
    monthIndex,
    upToDate,
    todayKey,
    defaultSalaryRule
  );

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let halfOrLeave = 0;
    let pending = 0;
    for (const r of rows) {
      if (r.todayStatus === 'P') present += 1;
      else if (r.todayStatus === 'A') absent += 1;
      else if (r.todayStatus === 'H' || r.todayStatus === 'L') halfOrLeave += 1;
      else if (r.todayStatus === '') pending += 1;
    }
    return { present, absent, halfOrLeave, pending };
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

  // Delegate Landlord and Coaching to their completely tailored layouts
  if (domain.mode === 'landlord') {
    return (
      <LandlordTenantsDashboard
        domain={domain}
        accounts={accounts}
        staffAccounts={staffAccounts}
        activeShopName={activeShopName}
        year={year}
        monthIndex={monthIndex}
        todayKey={todayKey}
        upToDate={upToDate}
        defaultSalaryRule={defaultSalaryRule}
        readOnlyAttendance={readOnlyAttendance}
        readOnlyFinance={props.readOnlyFinance}
        canCreateAccount={canCreateAccount}
        onPrevMonth={props.onPrevMonth}
        onNextMonth={props.onNextMonth}
        onOpenMonthPicker={props.onOpenMonthPicker}
        onOpenCalendar={onOpenCalendar}
        onSelectStaff={onSelectStaff}
        onOpenCreateAccount={onOpenCreateAccount}
        onOpenStaffSlip={props.onOpenStaffSlip}
        onMarkStaffToday={onMarkStaffToday}
        onMarkAllPresent={onMarkAllPresent}
        onAddStaffLedgerEntry={props.onAddStaffLedgerEntry}
        onToast={onToast}
      />
    );
  }

  if (domain.mode === 'coaching') {
    return (
      <CoachingStudentsDashboard
        domain={domain}
        accounts={accounts}
        staffAccounts={staffAccounts}
        activeShopName={activeShopName}
        year={year}
        monthIndex={monthIndex}
        todayKey={todayKey}
        upToDate={upToDate}
        defaultSalaryRule={defaultSalaryRule}
        readOnlyAttendance={readOnlyAttendance}
        readOnlyFinance={props.readOnlyFinance}
        canCreateAccount={canCreateAccount}
        onPrevMonth={props.onPrevMonth}
        onNextMonth={props.onNextMonth}
        onOpenMonthPicker={props.onOpenMonthPicker}
        onOpenCalendar={onOpenCalendar}
        onSelectStaff={onSelectStaff}
        onOpenCreateAccount={onOpenCreateAccount}
        onOpenStaffSlip={props.onOpenStaffSlip}
        onMarkStaffToday={onMarkStaffToday}
        onMarkAllPresent={onMarkAllPresent}
        onAddStaffLedgerEntry={props.onAddStaffLedgerEntry}
        onToast={onToast}
      />
    );
  }

  return (
    <div className="space-y-3">
      {/* Today's All-Member Summary Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>{todayLabel}</span>
              {activeShopName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate font-bold text-slate-800 dark:text-slate-200">
                    {activeShopName}
                  </span>
                </>
              )}
            </div>
            <h1 className="font-display mt-0.5 text-base font-bold text-slate-900 dark:text-white">
              {domain.copy.todayHeading}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {onOpenCalendar && (
              <button
                type="button"
                onClick={onOpenCalendar}
                className="touch-manipulation inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <CalendarDays className="h-3.5 w-3.5" />
                <span>Calendar</span>
              </button>
            )}
            {canCreateAccount && (
              <button
                type="button"
                onClick={onOpenCreateAccount}
                className={`touch-manipulation inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${domain.theme.accentSoftBorder} ${domain.theme.accentSoftBg} ${domain.theme.accentSoftText}`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            )}
          </div>
        </div>

        {/* 4 Clean Numeric KPIs */}
        <div className="mt-3.5 grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => setFilter(filter === 'present' ? 'all' : 'present')}
            className={`touch-manipulation rounded-xl border p-2.5 text-center transition-colors ${
              filter === 'present'
                ? 'border-emerald-400 bg-emerald-50 dark:border-emerald-600 dark:bg-emerald-950/50'
                : 'border-emerald-100 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/25'
            }`}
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
            className={`touch-manipulation rounded-xl border p-2.5 text-center transition-colors ${
              filter === 'absent'
                ? 'border-rose-400 bg-rose-50 dark:border-rose-600 dark:bg-rose-950/50'
                : 'border-rose-100 bg-rose-50/60 dark:border-rose-900/50 dark:bg-rose-950/25'
            }`}
          >
            <div className="font-mono-num text-lg font-extrabold text-rose-600 dark:text-rose-400">
              {counts.absent}
            </div>
            <div className="text-[10.5px] font-semibold text-rose-800/80 dark:text-rose-300/80">
              Absent
            </div>
          </button>

          <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-2.5 text-center dark:border-amber-900/50 dark:bg-amber-950/25">
            <div className="font-mono-num text-lg font-extrabold text-amber-600 dark:text-amber-400">
              {counts.halfOrLeave}
            </div>
            <div className="text-[10.5px] font-semibold text-amber-800/80 dark:text-amber-300/80">
              Half/Leave
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFilter(filter === 'pending' ? 'all' : 'pending')}
            className={`touch-manipulation rounded-xl border p-2.5 text-center transition-colors ${
              filter === 'pending'
                ? 'border-slate-400 bg-slate-100 dark:border-slate-500 dark:bg-slate-800'
                : 'border-slate-200/80 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/50'
            }`}
          >
            <div className="font-mono-num text-lg font-extrabold text-slate-700 dark:text-slate-200">
              {counts.pending}
            </div>
            <div className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
              Pending
            </div>
          </button>
        </div>

        {/* 1-Tap Bulk Mark All Present */}
        {!readOnlyAttendance && onMarkAllPresent && rows.length > 0 && (
          <div className="mt-3">
            <button
              type="button"
              disabled={counts.pending === 0}
              onClick={() => {
                onMarkAllPresent();
                onToast(
                  `Marked ${counts.pending} pending ${domain.entityPlural.toLowerCase()} Present`
                );
              }}
              className={`touch-manipulation flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all active:scale-[0.985] ${
                counts.pending > 0
                  ? 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-700'
                  : 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {counts.pending > 0
                  ? `Mark All Pending Present (${counts.pending})`
                  : `All ${domain.entityPlural} Marked for Today`}
              </span>
            </button>
          </div>
        )}
      </section>

      {/* Member Roll-Call List */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
            <Users className="h-3.5 w-3.5 text-slate-500" />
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
            No staff match this filter for today.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredRows.map(({ account, index, calc, todayStatus, todayInTime }) => {
              const baseSal = calc.salary || calc.lastKnownSalary || 0;
              return (
                <div
                  key={account.id}
                  className="flex items-center justify-between gap-2.5 px-3.5 py-3"
                >
                  <button
                    type="button"
                    onClick={() => onSelectStaff(account.id, 'duty')}
                    className="touch-manipulation flex min-w-0 flex-1 items-center gap-2.5 text-left transition-opacity hover:opacity-80"
                  >
                    <Avatar account={account} index={index} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                          {account.name}
                        </span>
                        {account.post && (
                          <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                            {account.post}
                          </span>
                        )}
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {calc.salaryRule.customDailyRate &&
                        calc.salaryRule.customDailyRate > 0
                          ? `${formatRs(calc.salaryRule.customDailyRate)}/day`
                          : baseSal > 0
                            ? `${formatRs(baseSal)}/mo`
                            : domain.copy.baseAmountNotSet}
                        {' · '}
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {calc.counts.P}P
                        </span>
                        {todayInTime ? ` · In ${todayInTime}` : ''}
                      </div>
                    </div>
                  </button>

                  {/* 1-Tap P / A / H / L Quick Buttons */}
                  <div className="flex shrink-0 items-center gap-1">
                    {STATUS_BUTTONS.map((btn) => {
                      const active = todayStatus === btn.code;
                      return (
                        <button
                          key={btn.code}
                          type="button"
                          disabled={readOnlyAttendance || !onMarkStaffToday}
                          onClick={() => {
                            onMarkStaffToday?.(account.id, btn.code);
                            onToast(`${account.name} · Marked ${btn.code}`);
                          }}
                          className={`touch-manipulation flex h-9 w-8 items-center justify-center rounded-lg border text-xs font-bold transition-all active:scale-95 disabled:opacity-45 ${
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
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export const ShopkeeperSalaryOverview: React.FC<ShopkeeperCommonProps> = (props) => {
  const {
    accounts,
    activeShopName,
    year,
    monthIndex,
    todayKey,
    upToDate,
    defaultSalaryRule,
    businessProfile,
    domain: incomingDomain,
    onPrevMonth,
    onNextMonth,
    onOpenMonthPicker,
    onSelectStaff,
    onOpenStaffSlip,
  } = props;
  const domain = useMemo(
    () => incomingDomain || getDomainConfigById(businessProfile?.businessTypeId),
    [incomingDomain, businessProfile?.businessTypeId]
  );
  const staffAccounts = useMemo(() => getShopStaffAccounts(accounts), [accounts]);
  const rows = useAllStaffSummaries(
    accounts,
    year,
    monthIndex,
    upToDate,
    todayKey,
    defaultSalaryRule
  );

  const ymKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const enrichedRows = useMemo(
    () =>
      rows.map((r) => {
        const dailyTa = getMonthDailyTaSummary(r.account, ymKey, upToDate);
        const statutory = calculateStaffStatutoryPayroll(
          r.calc.salary,
          r.calc.grossEarned,
          businessProfile,
          r.account,
          dailyTa.total,
          dailyTa.daysCount
        );
        return {
          ...r,
          dailyTa,
          statutory,
          adjustedNetBalance: r.calc.netBalance + statutory.netAdjustment,
        };
      }),
    [rows, businessProfile, ymKey, upToDate]
  );

  const totals = useMemo(() => {
    return enrichedRows.reduce(
      (acc, r) => ({
        netPayable: acc.netPayable + r.adjustedNetBalance,
        earned: acc.earned + r.calc.grossEarned,
        advance: acc.advance + r.calc.totalAdvance + r.calc.totalLoanEmi,
        paid: acc.paid + r.calc.totalPayment,
        allowances: acc.allowances + r.statutory.totalAllowances,
        statutoryDeductions:
          acc.statutoryDeductions + r.statutory.totalStatutoryDeductions,
      }),
      {
        netPayable: 0,
        earned: 0,
        advance: 0,
        paid: 0,
        allowances: 0,
        statutoryDeductions: 0,
      }
    );
  }, [enrichedRows]);

  // Landlord (Rent) & Coaching (Fees) use dedicated Collection-Model Overview
  if (domain.mode === 'landlord' || domain.mode === 'coaching') {
    return (
      <DomainCollectionFinanceOverview
        domain={domain}
        accounts={accounts}
        staffAccounts={staffAccounts}
        activeShopName={activeShopName}
        year={year}
        monthIndex={monthIndex}
        todayKey={todayKey}
        upToDate={upToDate}
        defaultSalaryRule={defaultSalaryRule}
        readOnlyAttendance={props.readOnlyAttendance}
        readOnlyFinance={props.readOnlyFinance}
        canCreateAccount={props.canCreateAccount}
        onPrevMonth={onPrevMonth}
        onNextMonth={onNextMonth}
        onOpenMonthPicker={onOpenMonthPicker}
        onOpenCalendar={props.onOpenCalendar}
        onSelectStaff={onSelectStaff}
        onOpenCreateAccount={props.onOpenCreateAccount}
        onOpenStaffSlip={onOpenStaffSlip}
        onMarkStaffToday={props.onMarkStaffToday}
        onMarkAllPresent={props.onMarkAllPresent}
        onAddStaffLedgerEntry={props.onAddStaffLedgerEntry}
        onToast={props.onToast}
      />
    );
  }

  return (
    <div className="space-y-3">
      {/* Total Business Monthly Payroll Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              {activeShopName
                ? `${activeShopName} · ${domain.tabs.salary}`
                : domain.copy.financeTitle}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              All {rows.length} {domain.entityPlural.toLowerCase()} combined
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
          <div className="font-mono-num mt-0.5 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {formatRs(totals.netPayable)}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 divide-x divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/70 py-2.5 text-center dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/40">
          <div className="px-2">
            <div className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
              {formatRs(totals.earned)}
            </div>
            <div className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
              {domain.copy.earnedLabel}
            </div>
          </div>
          <div className="px-2">
            <div className="font-mono-num text-sm font-bold text-amber-600 dark:text-amber-400">
              {formatRs(totals.advance)}
            </div>
            <div className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
              {domain.copy.chargeOrAdvanceLabel}
            </div>
          </div>
          <div className="px-2">
            <div className="font-mono-num text-sm font-bold text-emerald-600 dark:text-emerald-400">
              {formatRs(totals.paid)}
            </div>
            <div className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
              {domain.copy.paidOrCollectedLabel}
            </div>
          </div>
        </div>
        {(totals.allowances > 0 || totals.statutoryDeductions > 0) && (
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-3 rounded-xl border border-indigo-100/80 bg-indigo-50/50 px-3 py-1.5 text-[11px] font-semibold dark:border-indigo-900/50 dark:bg-indigo-950/30">
            {totals.allowances > 0 && (
              <span className="text-emerald-700 dark:text-emerald-300">
                TA/DA: + {formatRs(totals.allowances)}
              </span>
            )}
            {totals.statutoryDeductions > 0 && (
              <span className="text-rose-700 dark:text-rose-300">
                PF/ESIC/Tax: − {formatRs(totals.statutoryDeductions)}
              </span>
            )}
          </div>
        )}
      </section>

      {/* Member-Wise Payroll Breakdown */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-4 py-3 text-xs font-bold text-slate-900 dark:border-slate-800 dark:text-white">
          {domain.copy.breakdownTitle} ({enrichedRows.length})
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {enrichedRows.map(({ account, index, calc, statutory, adjustedNetBalance }) => (
            <div
              key={account.id}
              className="flex items-center justify-between gap-2.5 px-3.5 py-3"
            >
              <button
                type="button"
                onClick={() => onSelectStaff(account.id, 'salary')}
                className="touch-manipulation flex min-w-0 flex-1 items-center gap-2.5 text-left transition-opacity hover:opacity-80"
              >
                <Avatar account={account} index={index} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {account.name}
                    </span>
                    {account.post && (
                      <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                        {account.post}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {calc.counts.P}P · {calc.counts.A}A
                    {calc.counts.H > 0 ? ` · ${calc.counts.H}H` : ''}
                    {calc.salaryRule.customDailyRate &&
                    calc.salaryRule.customDailyRate > 0
                      ? ` · ${formatRs(calc.salaryRule.customDailyRate)}/day`
                      : calc.salary > 0
                        ? ` · Base ${formatRs(calc.salary)}`
                        : ' · Tap to set salary'}
                    {statutory.taAmount > 0
                      ? ` · TA +${formatRs(statutory.taAmount)}`
                      : ''}
                    {statutory.totalStatutoryDeductions > 0
                      ? ` · Ded ${formatRs(statutory.totalStatutoryDeductions)}`
                      : ''}
                  </div>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectStaff(account.id, 'salary')}
                  className="text-right"
                >
                  <div
                    className={`font-mono-num text-sm font-extrabold ${
                      adjustedNetBalance < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {formatRs(adjustedNetBalance)}
                  </div>
                  <div className="text-[10px] font-medium text-slate-400">
                    Net Payable
                  </div>
                </button>

                <button
                  type="button"
                  aria-label={`Salary slip for ${account.name}`}
                  onClick={() => onOpenStaffSlip(account.id)}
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

export const ShopkeeperCalendarOverview: React.FC<ShopkeeperCommonProps> = ({
  accounts,
  activeShopName,
  year,
  monthIndex,
  todayKey,
  businessProfile,
  domain: incomingDomain,
  readOnlyAttendance,
  onPrevMonth,
  onNextMonth,
  onOpenMonthPicker,
  onOpenYearPicker,
  onResetToCurrentMonth,
  onOpenSummary,
  onSelectStaff,
  onMarkStaffDate,
  onMarkAllPresent,
  onToast,
}) => {
  const domain = useMemo(
    () => incomingDomain || getDomainConfigById(businessProfile?.businessTypeId),
    [incomingDomain, businessProfile?.businessTypeId]
  );
  const staffAccounts = useMemo(() => getShopStaffAccounts(accounts), [accounts]);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, monthIndex, 1).getDay();
  const ymPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const defaultDayKey = todayKey.startsWith(ymPrefix)
    ? todayKey
    : makeDateKey(year, monthIndex, 1);

  const [selectedDayKey, setSelectedDayKey] = useState<string>(defaultDayKey);

  useEffect(() => {
    setSelectedDayKey(
      todayKey.startsWith(ymPrefix) ? todayKey : makeDateKey(year, monthIndex, 1)
    );
  }, [year, monthIndex, ymPrefix, todayKey]);

  const calendarCells = useMemo(() => {
    const cells: Array<{ day: number; key: string } | null> = [];
    for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, key: makeDateKey(year, monthIndex, d) });
    }
    return cells;
  }, [year, monthIndex, daysInMonth, firstDayOfWeek]);

  const selectedDayStats = useMemo(() => {
    let present = 0;
    let absent = 0;
    let pending = 0;
    for (const acct of staffAccounts) {
      const s = acct.days?.[selectedDayKey]?.s || '';
      if (s === 'P') present += 1;
      else if (s === 'A' || s === 'L') absent += 1;
      else if (!s) pending += 1;
    }
    return { present, absent, pending };
  }, [staffAccounts, selectedDayKey]);

  const todayParts = todayKey.split('-').map(Number);
  const isCurrentMonth =
    year === (todayParts[0] || year) &&
    monthIndex === (todayParts[1] || 1) - 1;

  return (
    <div className="space-y-3">
      {/* Top Action Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
          <Users className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
          <span>
            {activeShopName ? `${activeShopName} Calendar` : domain.copy.calendarTitle}
          </span>
        </div>
        {onOpenSummary && (
          <button
            type="button"
            onClick={onOpenSummary}
            className="touch-manipulation inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 active:scale-[0.98] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <span>Today&apos;s Roll-Call</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0" />
          </button>
        )}
      </div>

      {/* Shop Monthly Calendar Grid */}
      <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label="Previous month"
            onClick={onPrevMonth}
            className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="text-center">
            <div className="flex items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={onOpenMonthPicker}
                className="font-display inline-flex items-center gap-0.5 text-[15px] font-bold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
              >
                <span>{MONTH_NAMES[monthIndex]}</span>
                <span className="text-[11px] opacity-60">▾</span>
              </button>
              <button
                type="button"
                onClick={onOpenYearPicker || onOpenMonthPicker}
                className="font-mono-num inline-flex items-center gap-0.5 text-[15px] font-bold text-slate-700 hover:text-indigo-600 dark:text-slate-200 dark:hover:text-indigo-400"
              >
                <span>{year}</span>
                <span className="text-[11px] opacity-60">▾</span>
              </button>
              {onResetToCurrentMonth && !isCurrentMonth && (
                <button
                  type="button"
                  onClick={onResetToCurrentMonth}
                  className="ml-1 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Today
                </button>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {staffAccounts.length} {domain.entityPlural.toLowerCase()} · Tap any date to view
            </p>
          </div>

          <button
            type="button"
            aria-label="Next month"
            onClick={onNextMonth}
            className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-7 gap-1 sm:gap-1.5">
          {WEEKDAYS.map((w, i) => (
            <div
              key={w}
              className={`py-0.5 text-center text-[11px] font-semibold ${
                i === 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {w}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1.5 sm:gap-2">
          {calendarCells.map((cell, idx) => {
            if (!cell) {
              return <div key={`e-${idx}`} className="h-[46px] sm:aspect-square" />;
            }
            const total = staffAccounts.length;
            let pCount = 0;
            let markedCount = 0;
            let anyMoney = false;
            for (const acct of staffAccounts) {
              const s = acct.days?.[cell.key]?.s || '';
              if (s) markedCount += 1;
              if (s === 'P' || s === 'H') pCount += 1;
              if (!anyMoney && hasMoneyOnDate(acct, cell.key)) anyMoney = true;
            }
            const isToday = cell.key === todayKey;
            const isSelected = cell.key === selectedDayKey;
            let tileClass =
              'border-slate-200/80 bg-slate-50/80 text-slate-800 hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-800/60 dark:text-slate-100';
            if (markedCount > 0 && total > 0) {
              if (pCount === total) {
                tileClass =
                  'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200';
              } else if (pCount > 0) {
                tileClass =
                  'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200';
              } else {
                tileClass =
                  'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200';
              }
            }

            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => setSelectedDayKey(cell.key)}
                className={`touch-manipulation relative flex h-[46px] flex-col items-center justify-center rounded-xl border p-0.5 transition-all active:scale-95 sm:h-auto sm:aspect-square ${tileClass} ${
                  isSelected
                    ? 'ring-2 ring-indigo-600 ring-offset-1 ring-offset-white dark:ring-indigo-400 dark:ring-offset-slate-900'
                    : isToday
                      ? 'ring-1 ring-sky-500'
                      : ''
                }`}
              >
                {anyMoney && (
                  <span className="absolute top-0.5 right-1 font-mono-num text-[9px] font-bold text-indigo-600 dark:text-indigo-400">
                    ₹
                  </span>
                )}
                <span className="font-mono-num text-xs font-bold leading-none sm:text-sm">
                  {cell.day}
                </span>
                <span className="mt-1 font-mono-num text-[9px] font-bold leading-none opacity-85">
                  {markedCount > 0 ? `${pCount}/${total}` : '·'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected Date All-Staff Roll-Call */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              {formatDisplayDate(selectedDayKey)}
              {selectedDayKey === todayKey ? ' (Today)' : ''}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {selectedDayStats.present}P
              </span>
              {' · '}
              <span className="font-semibold text-rose-600 dark:text-rose-400">
                {selectedDayStats.absent}A
              </span>
              {' · '}
              <span>{selectedDayStats.pending} Pending</span>
            </div>
          </div>

          {!readOnlyAttendance &&
            onMarkAllPresent &&
            selectedDayStats.pending > 0 && (
              <button
                type="button"
                onClick={() => {
                  onMarkAllPresent(selectedDayKey);
                  onToast(
                    `Marked ${selectedDayStats.pending} pending staff Present (${formatDisplayDate(selectedDayKey)})`
                  );
                }}
                className="touch-manipulation inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Mark All P</span>
              </button>
            )}
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {staffAccounts.map((acct) => {
            const origIdx = Math.max(
              0,
              accounts.findIndex((a) => a.id === acct.id)
            );
            const dayRec = acct.days?.[selectedDayKey];
            const dayStatus = dayRec?.s || '';
            return (
              <div
                key={acct.id}
                className="flex items-center justify-between gap-2.5 px-3.5 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => onSelectStaff(acct.id, 'calendar')}
                  className="touch-manipulation flex min-w-0 flex-1 items-center gap-2.5 text-left hover:opacity-80"
                >
                  <Avatar account={acct} index={origIdx} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {acct.name}
                      </span>
                      {acct.post && (
                        <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                          {acct.post}
                        </span>
                      )}
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </div>
                    <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {dayRec?.inTime ? `In ${dayRec.inTime}` : 'Tap for full calendar'}
                    </div>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1">
                  {STATUS_BUTTONS.map((btn) => {
                    const active = dayStatus === btn.code;
                    return (
                      <button
                        key={btn.code}
                        type="button"
                        disabled={readOnlyAttendance || !onMarkStaffDate}
                        onClick={() => {
                          onMarkStaffDate?.(acct.id, selectedDayKey, btn.code);
                          onToast(
                            `${acct.name} · ${formatDisplayDate(selectedDayKey)} → ${btn.code}`
                          );
                        }}
                        className={`touch-manipulation flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-bold transition-all active:scale-95 disabled:opacity-45 ${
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
            );
          })}
        </div>
      </section>
    </div>
  );
};

export const ShopkeeperTransactionsOverview: React.FC<ShopkeeperCommonProps> = ({
  accounts,
  activeShopName,
  year,
  monthIndex,
  todayKey,
  upToDate,
  defaultSalaryRule,
  businessProfile,
  domain: incomingDomain,
  readOnlyFinance,
  onPrevMonth,
  onNextMonth,
  onOpenMonthPicker,
  onSelectStaff,
  onAddStaffLedgerEntry,
  onToast,
}) => {
  const domain = useMemo(
    () => incomingDomain || getDomainConfigById(businessProfile?.businessTypeId),
    [incomingDomain, businessProfile?.businessTypeId]
  );
  const [filter, setFilter] = useState<'all' | 'adv' | 'pay'>('all');
  const [composerType, setComposerType] = useState<'adv' | 'pay' | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [amountInput, setAmountInput] = useState<string>('');
  const [dateInput, setDateInput] = useState<string>(todayKey);
  const [noteInput, setNoteInput] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  const rows = useAllStaffSummaries(
    accounts,
    year,
    monthIndex,
    upToDate,
    todayKey,
    defaultSalaryRule
  );

  useEffect(() => {
    if (rows.length > 0 && !rows.some((r) => r.account.id === selectedStaffId)) {
      setSelectedStaffId(rows[0].account.id);
    }
  }, [rows, selectedStaffId]);

  const combinedEntries = useMemo(() => {
    const list: Array<{
      key: string;
      account: Account;
      accountIndex: number;
      date: string;
      type: MoneyEntryType;
      amount: number;
      note: string;
      id: number;
    }> = [];

    rows.forEach(({ account, index, calc }) => {
      calc.monthMoney.forEach((m) => {
        list.push({
          key: `${account.id}-${m.id}`,
          account,
          accountIndex: index,
          date: m.d,
          type: m.t,
          amount: m.a,
          note: getMoneyEntryNote(account, m),
          id: m.id,
        });
      });
    });

    list.sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.id - a.id));
    return list;
  }, [rows]);

  const totals = useMemo(() => {
    let adv = 0;
    let pay = 0;
    for (const item of combinedEntries) {
      if (item.type === 'adv' || item.type === 'loan_emi') adv += item.amount;
      else if (item.type === 'pay') pay += item.amount;
    }
    return { adv, pay };
  }, [combinedEntries]);

  const visibleEntries = useMemo(() => {
    if (filter === 'adv')
      return combinedEntries.filter((e) => e.type === 'adv' || e.type === 'loan_emi');
    if (filter === 'pay') return combinedEntries.filter((e) => e.type === 'pay');
    return combinedEntries;
  }, [combinedEntries, filter]);

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composerType || !onAddStaffLedgerEntry) return;
    const targetId = selectedStaffId || rows[0]?.account.id;
    if (!targetId) {
      setFormError('Please select a staff member');
      return;
    }
    const amt = Number(amountInput);
    if (!Number.isFinite(amt) || amt <= 0) {
      setFormError('Please enter a valid amount (₹)');
      return;
    }
    const res = onAddStaffLedgerEntry(targetId, {
      t: composerType,
      a: amt,
      d: dateInput || todayKey,
      n: noteInput.trim(),
    });
    if (!res.ok) {
      setFormError(res.error || 'Could not save entry');
      return;
    }
    const memberName =
      rows.find((r) => r.account.id === targetId)?.account.name ||
      domain.entitySingular;
    onToast(
      `${composerType === 'adv' ? domain.copy.chargeEntryLabel : domain.copy.paymentEntryLabel} ${formatRs(amt)} saved for ${memberName}`
    );
    setAmountInput('');
    setNoteInput('');
    setFormError('');
    setComposerType(null);
  };

  return (
    <div className="space-y-3">
      {/* Domain Ledger Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              {activeShopName
                ? `${activeShopName} ${domain.tabs.ledger}`
                : `${domain.placeSingular} ${domain.tabs.ledger}`}
            </div>
            <h1 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {domain.copy.ledgerTitle}
            </h1>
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

        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-3 dark:border-amber-900/50 dark:bg-amber-950/25">
            <div className="text-[11px] font-semibold text-amber-800/80 dark:text-amber-300/80">
              Total {domain.copy.chargeOrAdvanceLabel}
            </div>
            <div className="font-mono-num mt-0.5 text-lg font-extrabold text-amber-700 dark:text-amber-400">
              {formatRs(totals.adv)}
            </div>
          </div>

          <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/25">
            <div className="text-[11px] font-semibold text-emerald-800/80 dark:text-emerald-300/80">
              Total {domain.copy.paidOrCollectedLabel}
            </div>
            <div className="font-mono-num mt-0.5 text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
              {formatRs(totals.pay)}
            </div>
          </div>
        </div>

        {/* 1-Tap Domain Action Buttons */}
        {!readOnlyFinance && onAddStaffLedgerEntry && rows.length > 0 && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setFormError('');
                setDateInput(todayKey);
                setComposerType((prev) => (prev === 'adv' ? null : 'adv'));
              }}
              className={`touch-manipulation flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors ${
                composerType === 'adv'
                  ? 'border-amber-600 bg-amber-600 text-white'
                  : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{domain.copy.addChargeBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFormError('');
                setDateInput(todayKey);
                setComposerType((prev) => (prev === 'pay' ? null : 'pay'));
              }}
              className={`touch-manipulation flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors ${
                composerType === 'pay'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{domain.copy.addPaymentBtn}</span>
            </button>
          </div>
        )}

        {/* Inline Quick Entry Form */}
        {composerType && (
          <form
            onSubmit={handleSaveEntry}
            className="mt-3 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/90 p-3 dark:border-slate-700 dark:bg-slate-800/70"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                {composerType === 'adv'
                  ? domain.copy.chargeFormTitle
                  : domain.copy.paymentFormTitle}
              </span>
              <button
                type="button"
                onClick={() => setComposerType(null)}
                aria-label="Close form"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Member Picker Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {rows.map(({ account }) => {
                const selected = account.id === selectedStaffId;
                return (
                  <button
                    key={account.id}
                    type="button"
                    onClick={() => setSelectedStaffId(account.id)}
                    className={`touch-manipulation shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                      selected
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {account.name}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                inputMode="numeric"
                min={1}
                placeholder="Amount (₹)"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setFormError('');
                }}
                required
                className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono-num text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <input
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono-num text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <input
              type="text"
              placeholder={
                composerType === 'adv'
                  ? domain.copy.chargeNotePlaceholder
                  : domain.copy.paymentNotePlaceholder
              }
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              className="min-h-[40px] w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />

            {formError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className={`touch-manipulation flex min-h-[40px] w-full items-center justify-center rounded-xl text-xs font-bold text-white ${
                composerType === 'adv'
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {composerType === 'adv'
                ? `Save ${domain.copy.filterChargeLabel}`
                : `Save ${domain.copy.paymentEntryLabel}`}
            </button>
          </form>
        )}

        {/* Filter Strip */}
        <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              ['all', `All (${combinedEntries.length})`],
              ['adv', domain.copy.filterChargeLabel],
              ['pay', domain.copy.filterPaymentLabel],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`touch-manipulation rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                filter === k
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-950 dark:text-white'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Combined All-Member Feed */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        {visibleEntries.length === 0 ? (
          <div className="space-y-3 px-4 py-8 text-center">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No transactions recorded for {MONTH_NAMES[monthIndex]} {year} yet.
            </p>
            {rows.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {rows.map(({ account }) => (
                  <button
                    key={account.id}
                    type="button"
                    onClick={() => onSelectStaff(account.id, 'ledger')}
                    className="touch-manipulation rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Open {account.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleEntries.map((item) => {
              const isPayment = item.type === 'pay';
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelectStaff(item.account.id, 'ledger')}
                  className="touch-manipulation flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        isPayment
                          ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                          : 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400'
                      }`}
                    >
                      {isPayment ? (
                        <ArrowDownRight className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                        {item.account.name}
                        <span className="font-normal text-slate-400"> · </span>
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          {isPayment
                            ? domain.copy.paymentEntryLabel
                            : item.type === 'loan_emi'
                              ? 'Big Advance EMI'
                              : item.type === 'loan_add'
                                ? 'Big Advance'
                                : domain.copy.chargeEntryLabel}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {formatDisplayDate(item.date)}
                        {item.note ? ` · ${item.note}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <span
                      className={`font-mono-num text-sm font-extrabold ${
                        isPayment
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {formatRs(item.amount)}
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
