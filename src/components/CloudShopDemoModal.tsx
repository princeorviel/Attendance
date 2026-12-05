import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  IndianRupee,
  Lock,
  LogIn,
  Moon,
  Phone,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Store,
  Unlock,
  UserCheck,
  X,
} from 'lucide-react';
import { formatRs } from '../utils/hazri';

interface CloudShopDemoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartRealGoogleLogin?: () => void;
}

type DemoDayMark = 'P' | 'A' | 'H' | 'L' | 'O' | '';

interface DemoMismatch {
  id: string;
  kind: 'attendance' | 'advance' | 'salary';
  dayNum?: number;
  title: string;
  staffLabel: string;
  ownerLabel: string;
}

const DEMO_SHOP_NAME = 'Sharma Electronics';
const DEMO_SHOP_CODE = 'SHOP-7K4M92';
const DEMO_OWNER_NAME = 'Rajesh Sharma';
const DEMO_OWNER_GMAIL = 'rajesh.sharma@gmail.com';
const DEMO_OWNER_PHONE = '9876543210';
const DEMO_STAFF_NAME = 'Rahul Kumar';
const DEMO_STAFF_GMAIL = 'rahul.staff@gmail.com';
const DEMO_STAFF_PHONE = '9811223344';
const DEMO_MONTH_LABEL = 'December 2026';
const DEMO_TODAY = 14;
const DEMO_DAYS_LIST = Array.from({ length: 14 }, (_, i) => i + 1);
const DEMO_SUNDAY_DAYS = new Set([6, 13]);
const MARK_CYCLE: DemoDayMark[] = ['P', 'A', 'H', 'L', 'O'];

const MARK_LABELS: Record<DemoDayMark, string> = {
  P: 'Present (P)',
  A: 'Absent (A)',
  H: 'Half Day (H)',
  L: 'Leave (L)',
  O: 'Holiday (O)',
  '': 'Unmarked',
};

function createBaseCalendar(): Record<number, DemoDayMark> {
  return {
    1: 'P',
    2: 'P',
    3: 'P',
    4: 'P',
    5: 'H',
    6: 'O',
    7: 'P',
    8: 'A',
    9: 'P',
    10: 'P',
    11: 'P',
    12: 'L',
    13: 'O',
  };
}

function createInitialOwnerCal(): Record<number, DemoDayMark> {
  return {
    ...createBaseCalendar(),
    [DEMO_TODAY]: 'A', // Owner marked Absent on 14 Dec
  };
}

function createInitialStaffCal(): Record<number, DemoDayMark> {
  return {
    ...createBaseCalendar(),
    [DEMO_TODAY]: 'P', // Staff marked Present on 14 Dec
  };
}

function createInitialLockedDays(): Record<number, boolean> {
  const locked: Record<number, boolean> = {};
  for (let d = 1; d < DEMO_TODAY; d++) {
    locked[d] = true;
  }
  locked[DEMO_TODAY] = false;
  return locked;
}

function getMarkTileClass(
  mark: DemoDayMark,
  isToday: boolean,
  hasMismatch: boolean
): string {
  if (hasMismatch) {
    return 'border-red-500 bg-red-50 text-red-800 ring-2 ring-red-400/70 dark:border-red-500 dark:bg-red-950/70 dark:text-red-200';
  }
  const ring = isToday
    ? 'ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-900'
    : '';
  switch (mark) {
    case 'P':
      return `bg-emerald-600 text-white border-emerald-600 ${ring}`;
    case 'A':
      return `bg-red-600 text-white border-red-600 ${ring}`;
    case 'H':
      return `bg-violet-600 text-white border-violet-600 ${ring}`;
    case 'L':
      return `bg-amber-500 text-white border-amber-500 ${ring}`;
    case 'O':
      return `bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600 ${ring}`;
    default:
      return `bg-white text-slate-500 border-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-700 ${ring}`;
  }
}

function getMarkShort(mark: DemoDayMark): string {
  if (mark === 'O') return 'OFF';
  return mark || '·';
}

function summarizeCalendar(
  cal: Record<number, DemoDayMark>,
  salary: number,
  advance: number
) {
  let p = 0;
  let a = 0;
  let h = 0;
  let l = 0;
  let o = 0;
  for (const d of DEMO_DAYS_LIST) {
    const m = cal[d] || '';
    if (m === 'P') p++;
    else if (m === 'A') a++;
    else if (m === 'H') h++;
    else if (m === 'L') l++;
    else if (m === 'O') o++;
  }
  const payableDays = Math.max(0, p + o + h * 0.5);
  const earned = Math.round((salary / 31) * payableDays);
  const balance = earned - advance;
  return { p, a, h, l, o, payableDays, earned, balance };
}

export const CloudShopDemoModal: React.FC<CloudShopDemoModalProps> = ({
  isOpen,
  onClose,
  onStartRealGoogleLogin,
}) => {
  const [mobileView, setMobileView] = useState<'owner' | 'staff'>('owner');
  const [staffJoined, setStaffJoined] = useState(true);

  // Independent Owner & Staff Data
  const [ownerCal, setOwnerCal] = useState<Record<number, DemoDayMark>>(
    createInitialOwnerCal
  );
  const [staffCal, setStaffCal] = useState<Record<number, DemoDayMark>>(
    createInitialStaffCal
  );
  const [ownerTodayAdvance, setOwnerTodayAdvance] = useState<number>(1000);
  const [staffTodayAdvance, setStaffTodayAdvance] = useState<number>(500);
  const [ownerSalary, setOwnerSalary] = useState<number>(15000);
  const [staffSalary, setStaffSalary] = useState<number>(15000);

  // Per-day Data Lock + Shop Close Auto-Lock (when Owner forgets to lock)
  const [lockedDays, setLockedDays] = useState<Record<number, boolean>>(
    createInitialLockedDays
  );
  const [shopClosedAutoLock, setShopClosedAutoLock] = useState(false);

  // Review requests sent by Staff to Owner
  const [sentReviewIds, setSentReviewIds] = useState<Record<string, boolean>>(
    {}
  );
  const [syncLog, setSyncLog] = useState<string>(
    'Dec 14 is currently Open: until the Owner triggers Data Lock (or auto-lock runs at 9:00 PM), no mismatch alert is raised and Rahul’s account stays unlocked — try both buttons below.'
  );
  const [ownerBadge, setOwnerBadge] = useState(false);
  const [staffBadge, setStaffBadge] = useState(false);

  const isDayLocked = (dayNum: number): boolean => {
    if (lockedDays[dayNum]) return true;
    if (dayNum === DEMO_TODAY && shopClosedAutoLock) return true;
    return false;
  };

  const isTodayLocked = isDayLocked(DEMO_TODAY);

  // Compute all active mismatches across locked days + Advance + Salary
  const mismatches = useMemo<DemoMismatch[]>(() => {
    const list: DemoMismatch[] = [];
    for (const day of DEMO_DAYS_LIST) {
      if (!isDayLocked(day)) continue;
      const oMark = ownerCal[day] || '';
      const sMark = staffCal[day] || '';
      if (oMark !== sMark) {
        list.push({
          id: `att-${day}`,
          kind: 'attendance',
          dayNum: day,
          title: `Dec ${day} Attendance`,
          staffLabel: MARK_LABELS[sMark],
          ownerLabel: MARK_LABELS[oMark],
        });
      }
    }

    if (isTodayLocked && ownerTodayAdvance !== staffTodayAdvance) {
      list.push({
        id: 'adv-14',
        kind: 'advance',
        dayNum: DEMO_TODAY,
        title: `Dec ${DEMO_TODAY} Advance`,
        staffLabel: formatRs(staffTodayAdvance),
        ownerLabel: formatRs(ownerTodayAdvance),
      });
    }

    if (isTodayLocked && ownerSalary !== staffSalary) {
      list.push({
        id: 'sal-month',
        kind: 'salary',
        title: 'Monthly Salary',
        staffLabel: formatRs(staffSalary),
        ownerLabel: formatRs(ownerSalary),
      });
    }
    return list;
  }, [
    lockedDays,
    shopClosedAutoLock,
    ownerCal,
    staffCal,
    isTodayLocked,
    ownerTodayAdvance,
    staffTodayAdvance,
    ownerSalary,
    staffSalary,
  ]);

  const isStaffSystemLocked = mismatches.length > 0;
  const mismatchedDays = useMemo(
    () =>
      new Set(
        mismatches
          .filter((m) => m.kind === 'attendance' && m.dayNum)
          .map((m) => m.dayNum as number)
      ),
    [mismatches]
  );
  const advanceMismatch = mismatches.find((m) => m.kind === 'advance') || null;
  const salaryMismatch = mismatches.find((m) => m.kind === 'salary') || null;

  // On locked days, Staff sees Owner's authoritative calendar; on unlocked days, Staff sees their own
  const staffEffectiveCal = useMemo(() => {
    const merged: Record<number, DemoDayMark> = {};
    for (const day of DEMO_DAYS_LIST) {
      merged[day] = isDayLocked(day) ? ownerCal[day] || '' : staffCal[day] || '';
    }
    return merged;
  }, [lockedDays, shopClosedAutoLock, ownerCal, staffCal]);

  const ownerEffectiveAdvance = 1500 + ownerTodayAdvance;
  const staffEffectiveAdvance =
    1500 + (isTodayLocked ? ownerTodayAdvance : staffTodayAdvance);
  const staffEffectiveSalary = isTodayLocked ? ownerSalary : staffSalary;

  const ownerSummary = summarizeCalendar(
    ownerCal,
    ownerSalary,
    ownerEffectiveAdvance
  );
  const staffSummary = summarizeCalendar(
    staffEffectiveCal,
    staffEffectiveSalary,
    staffEffectiveAdvance
  );

  if (!isOpen) return null;

  const handleResetDemo = () => {
    setStaffJoined(true);
    setOwnerCal(createInitialOwnerCal());
    setStaffCal(createInitialStaffCal());
    setOwnerTodayAdvance(1000);
    setStaffTodayAdvance(500);
    setOwnerSalary(15000);
    setStaffSalary(15000);
    setLockedDays(createInitialLockedDays());
    setShopClosedAutoLock(false);
    setSentReviewIds({});
    setOwnerBadge(false);
    setStaffBadge(false);
    setSyncLog(
      'Demo reset — Dec 14 is Open again. Before Data Lock or 9:00 PM Shop Close Auto-Lock, no mismatch alert is raised and Rahul’s account stays unlocked.'
    );
  };

  const handleOwnerLockToday = () => {
    setLockedDays((prev) => ({ ...prev, [DEMO_TODAY]: true }));
    setStaffBadge(true);
    const willHaveMismatch =
      ownerCal[DEMO_TODAY] !== staffCal[DEMO_TODAY] ||
      ownerTodayAdvance !== staffTodayAdvance ||
      ownerSalary !== staffSalary;
    setSyncLog(
      willHaveMismatch
        ? '🔒 Owner locked Dec 14 — because entries differ, a red mismatch alert immediately appeared on Rahul’s screen and locked further edits!'
        : '🔒 Owner locked Dec 14 — both records match 100% with zero mismatches.'
    );
  };

  const handleToggleShopCloseAutoLock = () => {
    const next = !shopClosedAutoLock;
    setShopClosedAutoLock(next);
    if (next) {
      setStaffBadge(true);
      setSyncLog(
        '🌙 Owner forgot to lock manually → At 9:00 PM shop closing time, Auto-Lock triggered and immediately flagged mismatches on Rahul’s device!'
      );
    } else {
      setLockedDays((prev) => ({ ...prev, [DEMO_TODAY]: false }));
      setSyncLog(
        '☀️ Shop is open (before Data Lock) — no mismatch alerts and Rahul’s account is unlocked.'
      );
    }
  };

  const handleOwnerCycleDay = (dayNum: number) => {
    const current = ownerCal[dayNum] || '';
    const idx = MARK_CYCLE.indexOf(current);
    const nextMark = MARK_CYCLE[(idx + 1) % MARK_CYCLE.length];
    setOwnerCal((prev) => ({ ...prev, [dayNum]: nextMark }));
    const locked = isDayLocked(dayNum);
    if (locked) {
      setStaffBadge(true);
      const isDiff = nextMark !== (staffCal[dayNum] || '');
      setSyncLog(
        isDiff
          ? `⚠️ After Data Lock, Owner updated Dec ${dayNum} to "${MARK_LABELS[nextMark]}" — Rahul’s device immediately flagged a mismatch and locked edits.`
          : `✓ Owner updated Dec ${dayNum} to "${MARK_LABELS[nextMark]}" — now matches Rahul’s entry, mismatch cleared!`
      );
    } else {
      setSyncLog(
        `📅 Owner marked Dec ${dayNum} as "${MARK_LABELS[nextMark]}" (will be compared with Staff once locked).`
      );
    }
  };

  const handleOwnerChangeAdvance = (delta: number) => {
    const next = Math.max(0, ownerTodayAdvance + delta);
    setOwnerTodayAdvance(next);
    if (isTodayLocked) {
      setStaffBadge(true);
      setSyncLog(
        next !== staffTodayAdvance
          ? `⚠️ After lock, Owner updated Advance to ${formatRs(next)} — red mismatch alert flagged in Rahul’s Advance section!`
          : `✓ Owner’s Advance (${formatRs(next)}) now matches Rahul’s record!`
      );
    } else {
      setSyncLog(`💰 Owner recorded today’s Advance as ${formatRs(next)}.`);
    }
  };

  const handleOwnerChangeSalary = (delta: number) => {
    const next = Math.max(5000, ownerSalary + delta);
    setOwnerSalary(next);
    if (isTodayLocked) {
      setStaffBadge(true);
      setSyncLog(
        next !== staffSalary
          ? `⚠️ After Data Lock, Owner changed Monthly Salary to ${formatRs(next)} (Rahul has ${formatRs(staffSalary)}) — mismatch alert triggered!`
          : `✓ Owner’s Monthly Salary (${formatRs(next)}) matches Rahul’s record!`
      );
    } else {
      setSyncLog(
        `💰 Owner updated Monthly Salary to ${formatRs(next)} — Data Lock is not active yet, so no alert is triggered.`
      );
    }
  };

  const handleOwnerResolveMismatch = (
    item: DemoMismatch,
    strategy: 'accept_staff' | 'keep_owner'
  ) => {
    if (item.kind === 'attendance' && item.dayNum) {
      if (strategy === 'accept_staff') {
        setOwnerCal((prev) => ({
          ...prev,
          [item.dayNum as number]: staffCal[item.dayNum as number] || '',
        }));
      } else {
        setStaffCal((prev) => ({
          ...prev,
          [item.dayNum as number]: ownerCal[item.dayNum as number] || '',
        }));
      }
    } else if (item.kind === 'advance') {
      if (strategy === 'accept_staff') {
        setOwnerTodayAdvance(staffTodayAdvance);
      } else {
        setStaffTodayAdvance(ownerTodayAdvance);
      }
    } else if (item.kind === 'salary') {
      if (strategy === 'accept_staff') {
        setOwnerSalary(staffSalary);
      } else {
        setStaffSalary(ownerSalary);
      }
    }

    setSentReviewIds((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    setStaffBadge(true);
    setOwnerBadge(false);

    const remaining = mismatches.length - 1;
    setSyncLog(
      remaining <= 0
        ? `✅ Owner resolved "${item.title}" — all mismatches cleared and Rahul’s account is unlocked immediately!`
        : `✓ Owner resolved "${item.title}" (${remaining} mismatch${remaining > 1 ? 'es' : ''} remaining).`
    );
  };

  // Staff independent actions (blocked if locked!)
  const handleStaffSetTodayMark = (mark: DemoDayMark) => {
    if (isStaffSystemLocked || isTodayLocked) return;
    setStaffCal((prev) => ({ ...prev, [DEMO_TODAY]: mark }));
    setSyncLog(
      `✓ Rahul marked Dec 14 as "${MARK_LABELS[mark]}" on his own phone — saved instantly without waiting for approval.`
    );
  };

  const handleStaffChangeAdvance = (delta: number) => {
    if (isStaffSystemLocked || isTodayLocked) return;
    const next = Math.max(0, staffTodayAdvance + delta);
    setStaffTodayAdvance(next);
    setSyncLog(
      `✓ Rahul logged today’s Advance as ${formatRs(next)} on his device.`
    );
  };

  const handleStaffSendReview = (item: DemoMismatch) => {
    setSentReviewIds((prev) => ({ ...prev, [item.id]: true }));
    setOwnerBadge(true);
    setSyncLog(
      `📩 Rahul sent a correction review for "${item.title}" (Staff: ${item.staffLabel} vs Owner: ${item.ownerLabel}) — resolve it from the Owner’s phone.`
    );
  };

  const handleStaffCallOwner = () => {
    setSyncLog(
      `📞 Rahul called the Owner (${DEMO_OWNER_NAME} · ${DEMO_OWNER_PHONE}) to resolve the locked record.`
    );
  };

  const ownerPhonePanel = (
    <div className="flex flex-col rounded-2xl border-2 border-indigo-200 bg-white shadow-sm dark:border-indigo-900/80 dark:bg-slate-900">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 rounded-t-[14px] bg-indigo-600 px-3.5 py-2.5 text-white">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15">
            <Crown className="h-4 w-4 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-bold">
              Owner&apos;s Phone · {DEMO_OWNER_NAME}
            </div>
            <div className="truncate text-[10px] text-indigo-100">
              {DEMO_OWNER_GMAIL}
            </div>
          </div>
        </div>
        <span className="shrink-0 rounded-md bg-white/20 px-2 py-0.5 text-[10px] font-bold">
          OWNER
        </span>
      </div>

      {/* Shop Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-indigo-50/60 px-3.5 py-2 text-[11px] dark:border-slate-800 dark:bg-indigo-950/30">
        <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
          <Store className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>{DEMO_SHOP_NAME}</span>
        </div>
        <span className="rounded-md border border-indigo-200 bg-white px-2 py-0.5 font-mono-num text-[10px] font-bold text-indigo-700 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300">
          {isTodayLocked
            ? shopClosedAutoLock && !lockedDays[DEMO_TODAY]
              ? '🌙 Auto-Locked (9 PM)'
              : '🔒 Data Locked'
            : '🔓 Open (Auto-Lock: 9 PM)'}
        </span>
      </div>

      <div className="space-y-3 p-3.5">
        {/* Per-Day Data Lock Action Bar */}
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-2.5 dark:border-indigo-900/70 dark:bg-indigo-950/30">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-xs font-bold text-indigo-950 dark:text-indigo-100">
              {isTodayLocked ? (
                <Lock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Unlock className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              )}
              <span>
                Dec 14 (Today):{' '}
                {isTodayLocked
                  ? shopClosedAutoLock && !lockedDays[DEMO_TODAY]
                    ? 'Shop Close Auto-Lock ✓'
                    : 'Locked by Owner ✓'
                  : 'Open (No mismatch alerts)'}
              </span>
            </span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={handleOwnerLockToday}
              disabled={isTodayLocked}
              className="flex min-h-[36px] items-center justify-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:bg-emerald-600 disabled:opacity-90"
            >
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span>
                {isTodayLocked ? 'Locked Today ✓' : 'Lock Today’s Data'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleToggleShopCloseAutoLock}
              className={`flex min-h-[36px] items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-bold transition-colors ${
                shopClosedAutoLock
                  ? 'border-slate-700 bg-slate-800 text-amber-300'
                  : 'border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300'
              }`}
            >
              <Moon className="h-3.5 w-3.5 shrink-0" />
              <span>
                {shopClosedAutoLock
                  ? '9:00 PM Auto-Lock ✓'
                  : 'Test 9 PM Auto-Lock'}
              </span>
            </button>
          </div>
        </div>

        {/* Mismatch Resolution Panel (appears when locked data differs) */}
        {mismatches.length > 0 && (
          <div className="rounded-xl border-2 border-red-300 bg-red-50/90 p-2.5 dark:border-red-800 dark:bg-red-950/40">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-xs font-extrabold text-red-700 dark:text-red-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>
                  Rahul&apos;s Mismatches ({mismatches.length}) — Resolve
                </span>
              </span>
              {Object.keys(sentReviewIds).length > 0 && (
                <span className="rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                  Review Received
                </span>
              )}
            </div>

            <div className="mt-2 space-y-2">
              {mismatches.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-red-200 bg-white p-2 dark:border-red-900/70 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-slate-900 dark:text-white">
                    <span>❌ {item.title}</span>
                    {sentReviewIds[item.id] && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        Review Requested
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-600 dark:text-slate-300">
                    Staff:{' '}
                    <strong className="text-red-600 dark:text-red-400">
                      {item.staffLabel}
                    </strong>{' '}
                    · Owner:{' '}
                    <strong className="text-indigo-700 dark:text-indigo-300">
                      {item.ownerLabel}
                    </strong>
                  </div>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleOwnerResolveMismatch(item, 'accept_staff')
                      }
                      className="flex min-h-[30px] items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-700"
                    >
                      <Check className="h-3 w-3" />
                      <span>Accept Staff</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleOwnerResolveMismatch(item, 'keep_owner')
                      }
                      className="flex min-h-[30px] items-center justify-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[10px] font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                    >
                      <Lock className="h-3 w-3" />
                      <span>Keep Mine</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Owner Attendance Calendar for Rahul */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <CalendarDays className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>
                {DEMO_STAFF_NAME}&apos;s Calendar ({DEMO_MONTH_LABEL})
              </span>
            </span>
            <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              Tap date to cycle
            </span>
          </div>

          <div className="mt-2 grid grid-cols-7 gap-1">
            {DEMO_DAYS_LIST.map((day) => {
              const mark = ownerCal[day] || '';
              const isSunday = DEMO_SUNDAY_DAYS.has(day);
              const isToday = day === DEMO_TODAY;
              const hasMismatch = mismatchedDays.has(day);
              const locked = isDayLocked(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => handleOwnerCycleDay(day)}
                  title={`Dec ${day} — Tap to switch P / A / H / L`}
                  className={`relative flex flex-col items-center justify-center rounded-lg border py-1 transition-transform active:scale-95 ${getMarkTileClass(
                    mark,
                    isToday,
                    hasMismatch
                  )}`}
                >
                  {hasMismatch && (
                    <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-600 text-[8px] font-black text-white shadow-xs">
                      ✕
                    </span>
                  )}
                  <span
                    className={`font-mono-num text-[10px] font-bold leading-none ${
                      isSunday && !mark ? 'text-red-500' : ''
                    }`}
                  >
                    {day}
                  </span>
                  <span className="mt-0.5 text-[9px] font-bold leading-none">
                    {getMarkShort(mark)}
                  </span>
                  {locked && !hasMismatch && (
                    <span className="mt-0.5 text-[7px] opacity-75">🔒</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
            <span>
              P:{ownerSummary.p} · A:{ownerSummary.a} · H:{ownerSummary.h} · L:
              {ownerSummary.l}
            </span>
            <span className="font-mono-num text-indigo-700 dark:text-indigo-300">
              Balance: {formatRs(ownerSummary.balance)}
            </span>
          </div>
        </div>

        {/* Owner Advance & Salary Controls (works before & after lock!) */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-2 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="text-[10px] font-bold text-slate-700 dark:text-slate-200">
              Dec 14 Advance (Owner)
            </div>
            <div className="mt-0.5 font-mono-num text-sm font-extrabold text-red-600 dark:text-red-400">
              {formatRs(ownerTodayAdvance)}
            </div>
            <div className="mt-1.5 flex gap-1">
              <button
                type="button"
                onClick={() => handleOwnerChangeAdvance(-500)}
                className="flex-1 rounded-md border border-slate-200 bg-white py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                -₹500
              </button>
              <button
                type="button"
                onClick={() => handleOwnerChangeAdvance(500)}
                className="flex-1 rounded-md border border-red-200 bg-white py-1 text-[10px] font-bold text-red-600 hover:bg-red-50 dark:border-red-900/70 dark:bg-slate-900 dark:text-red-400"
              >
                +₹500
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-2 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="text-[10px] font-bold text-slate-700 dark:text-slate-200">
              Monthly Salary (Owner)
            </div>
            <div className="mt-0.5 font-mono-num text-sm font-extrabold text-indigo-700 dark:text-indigo-300">
              {formatRs(ownerSalary)}
            </div>
            <div className="mt-1.5 flex gap-1">
              <button
                type="button"
                onClick={() => handleOwnerChangeSalary(-500)}
                className="flex-1 rounded-md border border-slate-200 bg-white py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                -₹500
              </button>
              <button
                type="button"
                onClick={() => handleOwnerChangeSalary(500)}
                className="flex-1 rounded-md border border-indigo-200 bg-white py-1 text-[10px] font-bold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-900/70 dark:bg-slate-900 dark:text-indigo-300"
              >
                +₹500
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const staffPhonePanel = (
    <div
      className={`flex flex-col rounded-2xl border-2 bg-white shadow-sm dark:bg-slate-900 ${
        isStaffSystemLocked
          ? 'border-red-500 dark:border-red-600'
          : 'border-emerald-200 dark:border-emerald-900/80'
      }`}
    >
      {/* Header */}
      <div
        className={`flex items-center justify-between gap-2 rounded-t-[14px] px-3.5 py-2.5 text-white ${
          isStaffSystemLocked ? 'bg-red-600' : 'bg-emerald-600'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15">
            {isStaffSystemLocked ? (
              <ShieldAlert className="h-4 w-4 text-white" />
            ) : (
              <UserCheck className="h-4 w-4 text-white" />
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-bold">
              Staff&apos;s Phone · {DEMO_STAFF_NAME}
            </div>
            <div className="truncate text-[10px] text-white/85">
              {isStaffSystemLocked
                ? '❌ Data Mismatch — Account Locked'
                : DEMO_STAFF_GMAIL}
            </div>
          </div>
        </div>
        <span className="shrink-0 rounded-md bg-white/20 px-2 py-0.5 text-[10px] font-bold">
          {isStaffSystemLocked ? 'LOCKED' : 'STAFF'}
        </span>
      </div>

      {!staffJoined ? (
        <div className="space-y-3 p-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
            <div className="font-bold">How does Staff join a Shop?</div>
            <p className="mt-1 text-[11px] opacity-90">
              Rahul signed in with Google and entered the Owner&apos;s Shop Code + his mobile number to connect instantly:
            </p>
          </div>
          <div className="space-y-2 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono-num font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white">
              Shop Code: {DEMO_SHOP_CODE}
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono-num font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white">
              <Phone className="h-3.5 w-3.5 text-emerald-600" />
              <span>{DEMO_STAFF_PHONE}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStaffJoined(true)}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Verify & Join Shop (Demo)</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3 p-3.5">
          {/* Home Screen Red Mismatch Alert OR Green Matched Strip */}
          {isStaffSystemLocked ? (
            <div className="rounded-xl border-2 border-red-400 bg-red-50 p-2.5 dark:border-red-700 dark:bg-red-950/50">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-600 text-[11px] font-black text-white">
                  ✕
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-red-700 dark:text-red-300">
                    Data Mismatch Alert — Edits Locked
                  </div>
                  <p className="mt-0.5 text-[10px] leading-snug text-red-700/90 dark:text-red-300/90">
                    Your record differs from the Owner&apos;s locked entry. New attendance and advance entries stay locked until resolved.
                  </p>
                </div>
              </div>

              <div className="mt-2 space-y-1.5">
                {mismatches.map((item) => {
                  const sent = Boolean(sentReviewIds[item.id]);
                  return (
                    <div
                      key={item.id}
                      className="rounded-lg border border-red-200 bg-white p-2 dark:border-red-900/70 dark:bg-slate-900"
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-red-700 dark:text-red-300">
                        <span>❌ {item.title}</span>
                        <span className="font-mono-num text-[10px] text-slate-500">
                          You: {item.staffLabel} ≠ Owner: {item.ownerLabel}
                        </span>
                      </div>
                      <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          disabled={sent}
                          onClick={() => handleStaffSendReview(item)}
                          className="flex min-h-[28px] items-center justify-center gap-1 rounded-md bg-red-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-red-700 disabled:bg-emerald-600"
                        >
                          <Send className="h-3 w-3" />
                          <span>
                            {sent ? 'Review Sent ✓' : 'Send Review'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={handleStaffCallOwner}
                          className="flex min-h-[28px] items-center justify-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Phone className="h-3 w-3 text-emerald-600" />
                          <span>Call Owner</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-200">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                {isTodayLocked
                  ? '✓ All records match the Owner 100% and are locked — no mismatches!'
                  : '✓ Today is Open: Rahul can mark his own attendance and advance entries without waiting for approval.'}
              </span>
            </div>
          )}

          {/* Staff Calendar */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <CalendarDays className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Rahul&apos;s Calendar ({DEMO_MONTH_LABEL})</span>
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                  isStaffSystemLocked
                    ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                    : isTodayLocked
                      ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                }`}
              >
                {isStaffSystemLocked
                  ? '❌ Locked'
                  : isTodayLocked
                    ? '🔒 Locked (Matched)'
                    : 'Self-Mark Open'}
              </span>
            </div>

            <div className="mt-2 grid grid-cols-7 gap-1">
              {DEMO_DAYS_LIST.map((day) => {
                const mark = staffEffectiveCal[day] || '';
                const isToday = day === DEMO_TODAY;
                const hasMismatch = mismatchedDays.has(day);
                return (
                  <div
                    key={day}
                    className={`relative flex flex-col items-center justify-center rounded-lg border py-1 ${getMarkTileClass(
                      mark,
                      isToday,
                      hasMismatch
                    )}`}
                  >
                    {hasMismatch && (
                      <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-600 text-[8px] font-black text-white shadow-xs">
                        ✕
                      </span>
                    )}
                    <span className="font-mono-num text-[10px] font-bold leading-none">
                      {day}
                    </span>
                    <span className="mt-0.5 text-[9px] font-bold leading-none">
                      {hasMismatch ? '❌' : getMarkShort(mark)}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Staff Independent Today Buttons (Disabled when System/Day Locked!) */}
            <div className="mt-2.5">
              <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                <span>Today&apos;s Self Attendance (Dec 14):</span>
                {(isStaffSystemLocked || isTodayLocked) && (
                  <span className="inline-flex items-center gap-0.5 text-red-600 dark:text-red-400">
                    <Lock className="h-2.5 w-2.5" />
                    <span>
                      {isStaffSystemLocked
                        ? 'System Locked'
                        : 'Locked Today (Owner only)'}
                    </span>
                  </span>
                )}
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(['P', 'A', 'H', 'L'] as DemoDayMark[]).map((code) => {
                  const active = staffCal[DEMO_TODAY] === code;
                  const disabled = isStaffSystemLocked || isTodayLocked;
                  return (
                    <button
                      key={code}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleStaffSetTodayMark(code)}
                      className={`min-h-[32px] rounded-lg border text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                        active
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                      }`}
                    >
                      {code}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Staff Advance & Salary Section with ❌ Alert badges */}
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-xs font-bold text-slate-900 dark:text-white">
                <IndianRupee className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>Rahul&apos;s Advance & Salary Ledger</span>
              </span>
              {!isStaffSystemLocked && !isTodayLocked && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleStaffChangeAdvance(-500)}
                    className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                  >
                    Adv -500
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStaffChangeAdvance(500)}
                    className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                  >
                    Adv +500
                  </button>
                </div>
              )}
            </div>

            <div className="mt-2 space-y-1.5 text-xs">
              <div
                className={`flex items-center justify-between rounded-lg px-2 py-1 ${
                  salaryMismatch
                    ? 'border border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200'
                    : ''
                }`}
              >
                <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                  {salaryMismatch && <span className="font-black">❌</span>}
                  <span>Monthly Salary</span>
                </span>
                <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                  {formatRs(staffEffectiveSalary)}
                </span>
              </div>

              <div
                className={`flex items-center justify-between rounded-lg px-2 py-1 ${
                  advanceMismatch
                    ? 'border border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200'
                    : ''
                }`}
              >
                <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                  {advanceMismatch && <span className="font-black">❌</span>}
                  <span>Dec 14 Advance (Total {formatRs(staffEffectiveAdvance)})</span>
                </span>
                <span className="font-mono-num font-bold text-red-600 dark:text-red-400">
                  {formatRs(
                    isTodayLocked ? ownerTodayAdvance : staffTodayAdvance
                  )}
                </span>
              </div>

              <div className="flex justify-between border-t border-dashed border-slate-200 px-2 pt-1.5 text-sm font-bold dark:border-slate-700">
                <span className="text-slate-900 dark:text-white">
                  Net Balance ({staffSummary.payableDays} days)
                </span>
                <span className="font-mono-num text-indigo-600 dark:text-indigo-400">
                  {formatRs(staffSummary.balance)}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStaffJoined(false)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            See how Staff joins with Shop Code
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Owner and Staff Data Lock Live Demo"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-slate-50 p-4 pb-safe shadow-2xl sm:rounded-2xl sm:p-5 dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />

        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-white">
                Independent Attendance + Daily Data Lock (Live Demo)
              </h2>
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                Demo Only · Live Data Untouched
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              No alerts before Data Lock — mismatches and edit locks activate only after Owner locks the day or at 9:00 PM Shop Close Auto-Lock.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={handleResetDemo}
              title="Reset Demo"
              className="flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 4-Step How-It-Works Strip */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ['1', 'Until Data Lock, Owner and Staff record entries independently with no alerts'],
            ['2', 'Owner / authorized Manager taps Data Lock — or Auto-Lock runs at Shop Close (9 PM)'],
            ['3', 'Any difference after Lock triggers an instant red mismatch alert & edit lock for Staff'],
            ['4', 'Staff sends a review or calls Owner — once resolved, alerts clear and account unlocks'],
          ].map(([num, text]) => (
            <div
              key={num}
              className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-[11px] leading-snug text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 font-mono-num text-[10px] font-bold text-white">
                {num}
              </span>
              <span>{text}</span>
            </div>
          ))}
        </div>

        {/* Live Sync Activity Ticker */}
        <div
          className={`mt-3 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
            isStaffSystemLocked
              ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/50 dark:text-red-100'
              : 'border-indigo-200 bg-indigo-50/90 text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-100'
          }`}
        >
          {isStaffSystemLocked ? (
            <Clock className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          ) : (
            <ArrowLeftRight className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
          )}
          <span>{syncLog}</span>
        </div>

        {/* Mobile Phone Switcher */}
        <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-slate-200/70 p-1 md:hidden dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => {
              setMobileView('owner');
              setOwnerBadge(false);
            }}
            className={`relative flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              mobileView === 'owner'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>Owner&apos;s Phone</span>
            {ownerBadge && mobileView !== 'owner' && (
              <span className="h-2 w-2 rounded-full bg-amber-500" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileView('staff');
              setStaffBadge(false);
            }}
            className={`relative flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              mobileView === 'staff'
                ? isStaffSystemLocked
                  ? 'bg-red-600 text-white shadow-xs'
                  : 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>
              Staff&apos;s Phone {isStaffSystemLocked ? '(❌)' : ''}
            </span>
            {staffBadge && mobileView !== 'staff' && (
              <span className="h-2 w-2 rounded-full bg-red-500" />
            )}
          </button>
        </div>

        {/* Split Dual-Phone Live Simulation */}
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className={mobileView === 'owner' ? 'block' : 'hidden md:block'}>
            {ownerPhonePanel}
          </div>
          <div className={mobileView === 'staff' ? 'block' : 'hidden md:block'}>
            {staffPhonePanel}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            This complete Data Lock & Mismatch Protection workflow is live in Cloud Shop Sync!
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Close
            </button>
            {onStartRealGoogleLogin && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartRealGoogleLogin();
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign in with Google</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
