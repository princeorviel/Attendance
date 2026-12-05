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
  LifeBuoy,
  Lock,
  LogIn,
  LogOut,
  MessageCircle,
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
  Users,
  X,
} from 'lucide-react';
import { UserAccountType } from '../types';
import { formatRs } from '../utils/hazri';

interface CloudShopDemoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartRealGoogleLogin?: () => void;
  onContactDeveloper?: () => void;
  currentAppRole?: UserAccountType;
  onSwitchRealAppRole?: (nextRole: UserAccountType) => void;
}

type DemoDayMark = 'P' | 'A' | 'H' | 'L' | 'O' | '';

interface DemoStaffRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  roleLabel: 'Staff' | 'Authorised Manager';
  scenarioHint: string;
  joined: boolean;
  prevAdvance: number;
  prevPayment: number;
  ownerCal: Record<number, DemoDayMark>;
  staffCal: Record<number, DemoDayMark>;
  ownerTodayAdvance: number;
  staffTodayAdvance: number;
  ownerTodayPayment: number;
  staffTodayPayment: number;
  ownerSalary: number;
  staffSalary: number;
}

interface DemoMismatch {
  id: string;
  staffId: string;
  kind: 'attendance' | 'advance' | 'payment' | 'salary';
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

function createBaseCalendar(
  overrides: Record<number, DemoDayMark> = {}
): Record<number, DemoDayMark> {
  return {
    1: 'P',
    2: 'P',
    3: 'P',
    4: 'P',
    5: 'P',
    6: 'O',
    7: 'P',
    8: 'P',
    9: 'P',
    10: 'P',
    11: 'P',
    12: 'P',
    13: 'O',
    ...overrides,
  };
}

function createInitialStaffList(): DemoStaffRecord[] {
  return [
    {
      id: 'st-rahul',
      name: 'Rahul Kumar',
      phone: '9811223344',
      email: 'rahul.staff@gmail.com',
      roleLabel: 'Staff',
      scenarioHint: 'Attendance + Advance mismatch',
      joined: true,
      prevAdvance: 1500,
      prevPayment: 0,
      ownerCal: createBaseCalendar({ 5: 'H', 8: 'A', 12: 'L', [DEMO_TODAY]: 'A' }),
      staffCal: createBaseCalendar({ 5: 'H', 8: 'A', 12: 'L', [DEMO_TODAY]: 'P' }),
      ownerTodayAdvance: 1000,
      staffTodayAdvance: 500,
      ownerTodayPayment: 0,
      staffTodayPayment: 0,
      ownerSalary: 15000,
      staffSalary: 15000,
    },
    {
      id: 'st-priya',
      name: 'Priya Verma',
      phone: '9822334455',
      email: 'priya.manager@gmail.com',
      roleLabel: 'Authorised Manager',
      scenarioHint: '100% Matched (stays unlocked)',
      joined: true,
      prevAdvance: 1000,
      prevPayment: 2000,
      ownerCal: createBaseCalendar({ 11: 'H', [DEMO_TODAY]: 'P' }),
      staffCal: createBaseCalendar({ 11: 'H', [DEMO_TODAY]: 'P' }),
      ownerTodayAdvance: 0,
      staffTodayAdvance: 0,
      ownerTodayPayment: 0,
      staffTodayPayment: 0,
      ownerSalary: 18000,
      staffSalary: 18000,
    },
    {
      id: 'st-amit',
      name: 'Amit Yadav',
      phone: '9833445566',
      email: 'amit.yadav@gmail.com',
      roleLabel: 'Staff',
      scenarioHint: 'Attendance mismatch (H vs P)',
      joined: true,
      prevAdvance: 500,
      prevPayment: 0,
      ownerCal: createBaseCalendar({ 3: 'A', 9: 'H', [DEMO_TODAY]: 'H' }),
      staffCal: createBaseCalendar({ 3: 'A', 9: 'H', [DEMO_TODAY]: 'P' }),
      ownerTodayAdvance: 500,
      staffTodayAdvance: 500,
      ownerTodayPayment: 0,
      staffTodayPayment: 0,
      ownerSalary: 12000,
      staffSalary: 12000,
    },
    {
      id: 'st-neha',
      name: 'Neha Singh',
      phone: '9844556677',
      email: 'neha.singh@gmail.com',
      roleLabel: 'Staff',
      scenarioHint: 'Monthly Salary mismatch',
      joined: true,
      prevAdvance: 0,
      prevPayment: 1000,
      ownerCal: createBaseCalendar({ 7: 'L', [DEMO_TODAY]: 'P' }),
      staffCal: createBaseCalendar({ 7: 'L', [DEMO_TODAY]: 'P' }),
      ownerTodayAdvance: 0,
      staffTodayAdvance: 0,
      ownerTodayPayment: 0,
      staffTodayPayment: 0,
      ownerSalary: 16500,
      staffSalary: 17500,
    },
    {
      id: 'st-vikram',
      name: 'Vikram Patel',
      phone: '9855667788',
      email: 'vikram.patel@gmail.com',
      roleLabel: 'Staff',
      scenarioHint: 'Payment mismatch (₹2,000 vs ₹1,500)',
      joined: true,
      prevAdvance: 2000,
      prevPayment: 0,
      ownerCal: createBaseCalendar({ 4: 'A', 10: 'A', [DEMO_TODAY]: 'L' }),
      staffCal: createBaseCalendar({ 4: 'A', 10: 'A', [DEMO_TODAY]: 'L' }),
      ownerTodayAdvance: 0,
      staffTodayAdvance: 0,
      ownerTodayPayment: 2000,
      staffTodayPayment: 1500,
      ownerSalary: 14000,
      staffSalary: 14000,
    },
  ];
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
  totalAdvance: number,
  totalPayment: number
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
  const balance = earned - totalAdvance - totalPayment;
  return { p, a, h, l, o, payableDays, earned, balance };
}

function computeStaffMismatches(
  st: DemoStaffRecord,
  isDayLockedFn: (day: number) => boolean
): DemoMismatch[] {
  const list: DemoMismatch[] = [];
  const todayLocked = isDayLockedFn(DEMO_TODAY);

  for (const day of DEMO_DAYS_LIST) {
    if (!isDayLockedFn(day)) continue;
    const oMark = st.ownerCal[day] || '';
    const sMark = st.staffCal[day] || '';
    if (oMark !== sMark) {
      list.push({
        id: `${st.id}-att-${day}`,
        staffId: st.id,
        kind: 'attendance',
        dayNum: day,
        title: `Dec ${day} Attendance`,
        staffLabel: MARK_LABELS[sMark],
        ownerLabel: MARK_LABELS[oMark],
      });
    }
  }

  if (todayLocked && st.ownerTodayAdvance !== st.staffTodayAdvance) {
    list.push({
      id: `${st.id}-adv-14`,
      staffId: st.id,
      kind: 'advance',
      dayNum: DEMO_TODAY,
      title: `Dec ${DEMO_TODAY} Advance`,
      staffLabel: formatRs(st.staffTodayAdvance),
      ownerLabel: formatRs(st.ownerTodayAdvance),
    });
  }

  if (todayLocked && st.ownerTodayPayment !== st.staffTodayPayment) {
    list.push({
      id: `${st.id}-pay-14`,
      staffId: st.id,
      kind: 'payment',
      dayNum: DEMO_TODAY,
      title: `Dec ${DEMO_TODAY} Payment`,
      staffLabel: formatRs(st.staffTodayPayment),
      ownerLabel: formatRs(st.ownerTodayPayment),
    });
  }

  if (todayLocked && st.ownerSalary !== st.staffSalary) {
    list.push({
      id: `${st.id}-sal-month`,
      staffId: st.id,
      kind: 'salary',
      title: 'Monthly Salary',
      staffLabel: formatRs(st.staffSalary),
      ownerLabel: formatRs(st.ownerSalary),
    });
  }

  return list;
}

function hasPreLockDifferences(st: DemoStaffRecord): boolean {
  return (
    (st.ownerCal[DEMO_TODAY] || '') !== (st.staffCal[DEMO_TODAY] || '') ||
    st.ownerTodayAdvance !== st.staffTodayAdvance ||
    st.ownerTodayPayment !== st.staffTodayPayment ||
    st.ownerSalary !== st.staffSalary
  );
}

export const CloudShopDemoModal: React.FC<CloudShopDemoModalProps> = ({
  isOpen,
  onClose,
  onStartRealGoogleLogin,
  onContactDeveloper,
  currentAppRole,
  onSwitchRealAppRole,
}) => {
  const [mobileView, setMobileView] = useState<'owner' | 'staff'>('owner');
  const [staffList, setStaffList] = useState<DemoStaffRecord[]>(
    createInitialStaffList
  );
  const [selectedStaffId, setSelectedStaffId] = useState<string>('st-rahul');

  const [lockedDays, setLockedDays] = useState<Record<number, boolean>>(
    createInitialLockedDays
  );
  const [shopClosedAutoLock, setShopClosedAutoLock] = useState(false);
  const [punchedOutMap, setPunchedOutMap] = useState<Record<string, string>>(
    {}
  );

  const [sentReviewIds, setSentReviewIds] = useState<Record<string, boolean>>(
    {}
  );
  const [sentReviewNotes, setSentReviewNotes] = useState<
    Record<string, string>
  >({});
  const [draftReviewNotes, setDraftReviewNotes] = useState<
    Record<string, string>
  >({});
  const [syncLog, setSyncLog] = useState<string>(
    'Shop "Sharma Electronics" (5 Staff) loaded! Have half of present staff press Punch Out to detect shop closing → Data Lock activates 30 min later.'
  );
  const [ownerBadge, setOwnerBadge] = useState(false);
  const [staffBadge, setStaffBadge] = useState(false);

  const isDayLocked = (dayNum: number): boolean => {
    if (lockedDays[dayNum]) return true;
    if (dayNum === DEMO_TODAY && shopClosedAutoLock) return true;
    return false;
  };

  const isTodayLocked = isDayLocked(DEMO_TODAY);

  // Smart Shop Closing Detection: when >= 50% of present staff punch out -> 30-min Auto Data Lock
  const presentStaffIds = useMemo(
    () =>
      staffList
        .filter((st) => {
          const m = st.staffCal[DEMO_TODAY] || st.ownerCal[DEMO_TODAY] || '';
          return m === 'P' || m === 'H';
        })
        .map((st) => st.id),
    [staffList]
  );
  const punchedOutPresentIds = useMemo(
    () => presentStaffIds.filter((id) => Boolean(punchedOutMap[id])),
    [presentStaffIds, punchedOutMap]
  );
  const closingThreshold =
    presentStaffIds.length > 0 ? Math.ceil(presentStaffIds.length / 2) : 0;
  const isClosingDetected =
    presentStaffIds.length > 0 &&
    punchedOutPresentIds.length >= closingThreshold;

  const mismatchesByStaff = useMemo(() => {
    const map: Record<string, DemoMismatch[]> = {};
    for (const st of staffList) {
      map[st.id] = computeStaffMismatches(st, isDayLocked);
    }
    return map;
  }, [staffList, lockedDays, shopClosedAutoLock]);

  const totalShopMismatches = useMemo(
    () =>
      Object.values(mismatchesByStaff).reduce(
        (sum, arr) => sum + arr.length,
        0
      ),
    [mismatchesByStaff]
  );

  const lockedStaffCount = useMemo(
    () =>
      staffList.filter((st) => (mismatchesByStaff[st.id] || []).length > 0)
        .length,
    [staffList, mismatchesByStaff]
  );

  const activeStaff =
    staffList.find((s) => s.id === selectedStaffId) || staffList[0];
  const mismatches = mismatchesByStaff[activeStaff.id] || [];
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
  const paymentMismatch = mismatches.find((m) => m.kind === 'payment') || null;
  const salaryMismatch = mismatches.find((m) => m.kind === 'salary') || null;

  const staffEffectiveCal = useMemo(() => {
    const merged: Record<number, DemoDayMark> = {};
    for (const day of DEMO_DAYS_LIST) {
      merged[day] = isDayLocked(day)
        ? activeStaff.ownerCal[day] || ''
        : activeStaff.staffCal[day] || '';
    }
    return merged;
  }, [lockedDays, shopClosedAutoLock, activeStaff]);

  const ownerEffectiveAdvance =
    activeStaff.prevAdvance + activeStaff.ownerTodayAdvance;
  const ownerEffectivePayment =
    activeStaff.prevPayment + activeStaff.ownerTodayPayment;

  const staffEffectiveAdvance =
    activeStaff.prevAdvance +
    (isTodayLocked
      ? activeStaff.ownerTodayAdvance
      : activeStaff.staffTodayAdvance);
  const staffEffectivePayment =
    activeStaff.prevPayment +
    (isTodayLocked
      ? activeStaff.ownerTodayPayment
      : activeStaff.staffTodayPayment);
  const staffEffectiveSalary = isTodayLocked
    ? activeStaff.ownerSalary
    : activeStaff.staffSalary;

  const ownerSummary = summarizeCalendar(
    activeStaff.ownerCal,
    activeStaff.ownerSalary,
    ownerEffectiveAdvance,
    ownerEffectivePayment
  );
  const staffSummary = summarizeCalendar(
    staffEffectiveCal,
    staffEffectiveSalary,
    staffEffectiveAdvance,
    staffEffectivePayment
  );
  const staffOwnSummary = summarizeCalendar(
    activeStaff.staffCal,
    activeStaff.staffSalary,
    activeStaff.prevAdvance + activeStaff.staffTodayAdvance,
    activeStaff.prevPayment + activeStaff.staffTodayPayment
  );

  if (!isOpen) return null;

  const updateStaff = (
    staffId: string,
    updater: (st: DemoStaffRecord) => DemoStaffRecord
  ) => {
    setStaffList((prev) =>
      prev.map((st) => (st.id === staffId ? updater(st) : st))
    );
  };

  const handleResetDemo = () => {
    setStaffList(createInitialStaffList());
    setSelectedStaffId('st-rahul');
    setLockedDays(createInitialLockedDays());
    setShopClosedAutoLock(false);
    setPunchedOutMap({});
    setSentReviewIds({});
    setSentReviewNotes({});
    setDraftReviewNotes({});
    setOwnerBadge(false);
    setStaffBadge(false);
    setSyncLog(
      'Demo reset — All 5 staff restored. Have half of present staff Punch Out to trigger Shop Closing → +30 min Auto Data Lock.'
    );
  };

  const handleStaffPunchOut = (staffId: string) => {
    if (isTodayLocked) return;
    if (punchedOutMap[staffId]) return;
    const target = staffList.find((s) => s.id === staffId);
    if (!target) return;
    const nextMap = { ...punchedOutMap, [staffId]: '8:10 PM' };
    setPunchedOutMap(nextMap);
    const nextOutCount = presentStaffIds.filter((id) => Boolean(nextMap[id])).length;
    setOwnerBadge(true);
    if (presentStaffIds.length > 0 && nextOutCount >= closingThreshold) {
      setSyncLog(
        `🔔 ${target.name} punched out (${nextOutCount}/${presentStaffIds.length} present staff out) — Shop Closing Detected! Auto Data Lock scheduled in 30 min (8:40 PM).`
      );
    } else {
      setSyncLog(
        `👋 ${target.name} punched out (${nextOutCount}/${presentStaffIds.length} present). Need ${closingThreshold} punch-outs to detect shop closing.`
      );
    }
  };

  const handlePunchOutHalfStaff = () => {
    if (isTodayLocked) return;
    const nextMap = { ...punchedOutMap };
    let count = presentStaffIds.filter((id) => Boolean(nextMap[id])).length;
    for (const id of presentStaffIds) {
      if (count >= closingThreshold) break;
      if (!nextMap[id]) {
        nextMap[id] = count === 0 ? '8:05 PM' : '8:10 PM';
        count += 1;
      }
    }
    setPunchedOutMap(nextMap);
    setOwnerBadge(true);
    setSyncLog(
      `🔔 ${count}/${presentStaffIds.length} present staff punched out — Shop Closing Detected! Tap "+30 Min → Auto-Lock" to activate Data Lock.`
    );
  };

  const handleOwnerLockToday = () => {
    const nextLocked = { ...lockedDays, [DEMO_TODAY]: true };
    setLockedDays(nextLocked);
    setStaffBadge(true);
    const diffCount = staffList.filter((st) => hasPreLockDifferences(st)).length;
    setSyncLog(
      diffCount > 0
        ? `🔒 Shopkeeper locked Dec 14 for all 5 staff — ${diffCount} staff auto-locked due to mismatches, ${staffList.length - diffCount} matched 100%!`
        : '🔒 Shopkeeper locked Dec 14 — all 5 staff records match 100%!'
    );
  };

  const handleToggleShopCloseAutoLock = () => {
    if (!shopClosedAutoLock && !isClosingDetected) {
      handlePunchOutHalfStaff();
      return;
    }
    const next = !shopClosedAutoLock;
    setShopClosedAutoLock(next);
    if (next) {
      setStaffBadge(true);
      const diffCount = staffList.filter((st) =>
        hasPreLockDifferences(st)
      ).length;
      setSyncLog(
        `🔒 30 minutes elapsed after half of present staff punched out — Smart Auto Data Lock activated! ${diffCount} staff locked with mismatches.`
      );
    } else {
      setLockedDays((prev) => ({ ...prev, [DEMO_TODAY]: false }));
      setPunchedOutMap({});
      setSyncLog(
        '☀️ Shop is Open again (before Punch-Out Closing) — all 5 staff accounts unlocked.'
      );
    }
  };

  const handleOwnerCycleDay = (dayNum: number) => {
    const current = activeStaff.ownerCal[dayNum] || '';
    const idx = MARK_CYCLE.indexOf(current);
    const nextMark = MARK_CYCLE[(idx + 1) % MARK_CYCLE.length];
    updateStaff(activeStaff.id, (st) => ({
      ...st,
      ownerCal: { ...st.ownerCal, [dayNum]: nextMark },
    }));
    const locked = isDayLocked(dayNum);
    if (locked) {
      setStaffBadge(true);
      const isDiff = nextMark !== (activeStaff.staffCal[dayNum] || '');
      setSyncLog(
        isDiff
          ? `⚠️ After lock, Shopkeeper changed ${activeStaff.name}'s Dec ${dayNum} to "${MARK_LABELS[nextMark]}" — ${activeStaff.name}'s phone locked!`
          : `✓ Shopkeeper updated ${activeStaff.name}'s Dec ${dayNum} to "${MARK_LABELS[nextMark]}" — now matches!`
      );
    } else {
      setSyncLog(
        `📅 Shopkeeper marked ${activeStaff.name} Dec ${dayNum} as "${MARK_LABELS[nextMark]}".`
      );
    }
  };

  const handleOwnerChangeMoney = (
    field: 'ownerTodayAdvance' | 'ownerTodayPayment' | 'ownerSalary',
    delta: number
  ) => {
    const minVal = field === 'ownerSalary' ? 5000 : 0;
    const next = Math.max(minVal, activeStaff[field] + delta);
    updateStaff(activeStaff.id, (st) => ({ ...st, [field]: next }));
    const label =
      field === 'ownerTodayAdvance'
        ? 'Advance'
        : field === 'ownerTodayPayment'
          ? 'Payment'
          : 'Monthly Salary';
    if (isTodayLocked) {
      setStaffBadge(true);
      setSyncLog(
        `💰 After lock, Shopkeeper updated ${activeStaff.name}'s ${label} to ${formatRs(next)}.`
      );
    } else {
      setSyncLog(
        `💰 Shopkeeper set ${activeStaff.name}'s ${label} to ${formatRs(next)}.`
      );
    }
  };

  const handleOwnerResolveMismatch = (
    item: DemoMismatch,
    strategy: 'accept_staff' | 'keep_owner'
  ) => {
    updateStaff(item.staffId, (st) => {
      if (item.kind === 'attendance' && item.dayNum) {
        if (strategy === 'accept_staff') {
          return {
            ...st,
            ownerCal: {
              ...st.ownerCal,
              [item.dayNum]: st.staffCal[item.dayNum] || '',
            },
          };
        }
        return {
          ...st,
          staffCal: {
            ...st.staffCal,
            [item.dayNum]: st.ownerCal[item.dayNum] || '',
          },
        };
      }
      if (item.kind === 'advance') {
        return strategy === 'accept_staff'
          ? { ...st, ownerTodayAdvance: st.staffTodayAdvance }
          : { ...st, staffTodayAdvance: st.ownerTodayAdvance };
      }
      if (item.kind === 'payment') {
        return strategy === 'accept_staff'
          ? { ...st, ownerTodayPayment: st.staffTodayPayment }
          : { ...st, staffTodayPayment: st.ownerTodayPayment };
      }
      return strategy === 'accept_staff'
        ? { ...st, ownerSalary: st.staffSalary }
        : { ...st, staffSalary: st.ownerSalary };
    });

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
        ? `✅ Resolved "${item.title}" for ${activeStaff.name} — ${activeStaff.name}'s account is now UNLOCKED!`
        : `✓ Resolved "${item.title}" for ${activeStaff.name} (${remaining} mismatch remaining).`
    );
  };

  const handleStaffSetTodayMark = (mark: DemoDayMark) => {
    if (isStaffSystemLocked || isTodayLocked) return;
    updateStaff(activeStaff.id, (st) => ({
      ...st,
      staffCal: { ...st.staffCal, [DEMO_TODAY]: mark },
    }));
    setSyncLog(
      `✓ ${activeStaff.name} marked Dec 14 as "${MARK_LABELS[mark]}" on their phone.`
    );
  };

  const handleStaffChangeMoney = (
    field: 'staffTodayAdvance' | 'staffTodayPayment',
    delta: number
  ) => {
    if (isStaffSystemLocked || isTodayLocked) return;
    const next = Math.max(0, activeStaff[field] + delta);
    updateStaff(activeStaff.id, (st) => ({ ...st, [field]: next }));
    const label = field === 'staffTodayAdvance' ? 'Advance' : 'Payment';
    setSyncLog(
      `✓ ${activeStaff.name} logged Dec 14 ${label} as ${formatRs(next)}.`
    );
  };

  const handleStaffSendReview = (item: DemoMismatch) => {
    const note = (draftReviewNotes[item.id] || '').trim();
    setSentReviewIds((prev) => ({ ...prev, [item.id]: true }));
    if (note) {
      setSentReviewNotes((prev) => ({ ...prev, [item.id]: note }));
    }
    setOwnerBadge(true);
    setSyncLog(
      `📩 ${activeStaff.name} sent a review request for "${item.title}"${note ? ` ("${note}")` : ''} — check Owner's Phone to resolve.`
    );
  };

  const handleStaffCallOwner = () => {
    setSyncLog(
      `📞 ${activeStaff.name} calling Shopkeeper ${DEMO_OWNER_NAME} (${DEMO_OWNER_PHONE}) to resolve locked mismatch.`
    );
  };

  const handleStaffWhatsAppOwner = () => {
    const summary = mismatches
      .map(
        (m) =>
          `${m.title}: ${activeStaff.name} ${m.staffLabel} vs Shopkeeper ${m.ownerLabel}`
      )
      .join(' | ');
    setSyncLog(
      `💬 WhatsApp ready for ${DEMO_OWNER_NAME} (${DEMO_OWNER_PHONE}): "${summary}"`
    );
  };

  const handleStaffContactDeveloper = () => {
    if (onContactDeveloper) {
      onContactDeveloper();
      return;
    }
    setSyncLog(
      '🛠️ Developer Contact opened — staff can report technical lock/sync issues directly.'
    );
  };

  const renderDataComparisonCard = (perspective: 'owner' | 'staff') => {
    const rows = [
      {
        label: `Attendance (Dec ${DEMO_TODAY})`,
        ownerVal: MARK_LABELS[activeStaff.ownerCal[DEMO_TODAY] || ''],
        staffVal: MARK_LABELS[activeStaff.staffCal[DEMO_TODAY] || ''],
        same:
          (activeStaff.ownerCal[DEMO_TODAY] || '') ===
          (activeStaff.staffCal[DEMO_TODAY] || ''),
      },
      {
        label: `Advance (Dec ${DEMO_TODAY})`,
        ownerVal: formatRs(activeStaff.ownerTodayAdvance),
        staffVal: formatRs(activeStaff.staffTodayAdvance),
        same: activeStaff.ownerTodayAdvance === activeStaff.staffTodayAdvance,
      },
      {
        label: `Payment (Dec ${DEMO_TODAY})`,
        ownerVal: formatRs(activeStaff.ownerTodayPayment),
        staffVal: formatRs(activeStaff.staffTodayPayment),
        same: activeStaff.ownerTodayPayment === activeStaff.staffTodayPayment,
      },
      {
        label: 'Monthly Salary',
        ownerVal: formatRs(activeStaff.ownerSalary),
        staffVal: formatRs(activeStaff.staffSalary),
        same: activeStaff.ownerSalary === activeStaff.staffSalary,
      },
      {
        label: 'Net Balance',
        ownerVal: formatRs(ownerSummary.balance),
        staffVal: formatRs(staffOwnSummary.balance),
        same: ownerSummary.balance === staffOwnSummary.balance,
      },
    ];

    const allMatch = rows.every((r) => r.same);

    return (
      <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-900 dark:text-white">
            <ArrowLeftRight className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>
              {perspective === 'owner'
                ? `Data Match · ${activeStaff.name}`
                : 'Shopkeeper’s Entry vs Your Entry'}
            </span>
          </span>
          <span
            className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
              isTodayLocked
                ? allMatch
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                  : 'bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300'
                : allMatch
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
            }`}
          >
            {isTodayLocked
              ? allMatch
                ? '✓ Matched 100%'
                : `✕ ${mismatches.length} Mismatch`
              : allMatch
                ? 'Open · All Same'
                : 'Open · Differs (Not Locked)'}
          </span>
        </div>

        <div className="mt-2 overflow-hidden rounded-lg border border-slate-200/90 text-[10px] dark:border-slate-800">
          <div className="grid grid-cols-12 bg-slate-100/90 px-2 py-1 font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <span className="col-span-4">Field</span>
            <span className="col-span-4 text-indigo-700 dark:text-indigo-300">
              Shopkeeper
            </span>
            <span className="col-span-4 text-emerald-700 dark:text-emerald-300">
              {perspective === 'owner' ? activeStaff.name.split(' ')[0] : 'You (Staff)'}
            </span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((row) => {
              const showRed = isTodayLocked && !row.same;
              const showAmber = !isTodayLocked && !row.same;
              return (
                <div
                  key={row.label}
                  className={`grid grid-cols-12 items-center px-2 py-1.5 ${
                    showRed
                      ? 'bg-red-50/90 dark:bg-red-950/35'
                      : showAmber
                        ? 'bg-amber-50/60 dark:bg-amber-950/20'
                        : 'bg-white dark:bg-slate-900'
                  }`}
                >
                  <span className="col-span-4 pr-1 font-semibold text-slate-700 dark:text-slate-200">
                    {row.label}
                  </span>
                  <span className="col-span-4 pr-1 font-mono-num font-bold text-indigo-700 dark:text-indigo-300">
                    {row.ownerVal}
                  </span>
                  <span
                    className={`col-span-4 flex items-center justify-between gap-1 font-mono-num font-bold ${
                      showRed
                        ? 'text-red-700 dark:text-red-300'
                        : row.same
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    <span className="truncate">{row.staffVal}</span>
                    <span className="shrink-0 text-[9px]">
                      {row.same ? '✓' : isTodayLocked ? '✕' : '•'}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const ownerPhonePanel = (
    <div className="flex flex-col rounded-2xl border-2 border-indigo-200 bg-white shadow-sm dark:border-indigo-900/80 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2 rounded-t-[14px] bg-indigo-600 px-3.5 py-2.5 text-white">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15">
            <Crown className="h-4 w-4 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-bold">
              Shopkeeper&apos;s Phone · {DEMO_OWNER_NAME}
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

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-indigo-50/60 px-3.5 py-2 text-[11px] dark:border-slate-800 dark:bg-indigo-950/30">
        <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
          <Store className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>{DEMO_SHOP_NAME}</span>
          <span className="font-mono-num text-[10px] font-semibold text-slate-500">
            ({staffList.length} Staff)
          </span>
        </div>
        <span className="rounded-md border border-indigo-200 bg-white px-2 py-0.5 font-mono-num text-[10px] font-bold text-indigo-700 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300">
          {isTodayLocked
            ? totalShopMismatches > 0
              ? `🔒 Locked · ${lockedStaffCount} Staff Mismatch`
              : '🔒 All 5 Matched ✓'
            : isClosingDetected
              ? '🔔 Closing · Lock in 30m'
              : `🔓 Open · Out ${punchedOutPresentIds.length}/${presentStaffIds.length}`}
        </span>
      </div>

      <div className="space-y-3 p-3.5">
        {/* Smart Punch-Out Closing & Per-Day Data Lock Action Bar */}
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-2.5 dark:border-indigo-900/70 dark:bg-indigo-950/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-xs font-bold text-indigo-950 dark:text-indigo-100">
              {isTodayLocked ? (
                <Lock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Unlock className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              )}
              <span>
                Dec 14 (All 5 Staff):{' '}
                {isTodayLocked
                  ? shopClosedAutoLock && !lockedDays[DEMO_TODAY]
                    ? 'Smart Auto-Locked (+30m) ✓'
                    : 'Locked by Owner ✓'
                  : isClosingDetected
                    ? 'Closing Detected · 30m Timer'
                    : 'Open (Watching Punch-Outs)'}
              </span>
            </span>
          </div>

          <div
            className={`mt-1.5 rounded-lg px-2 py-1 text-[10px] font-semibold ${
              isClosingDetected && !isTodayLocked
                ? 'border border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
                : 'bg-white/80 text-slate-600 dark:bg-slate-900/70 dark:text-slate-300'
            }`}
          >
            {isTodayLocked
              ? `Present staff punched out: ${punchedOutPresentIds.length}/${presentStaffIds.length} · Data Lock active.`
              : isClosingDetected
                ? `🔔 ${punchedOutPresentIds.length}/${presentStaffIds.length} present staff punched out (≥50%) → Shop closing detected! Auto Data Lock activates after 30 min.`
                : `Present today: ${presentStaffIds.length} · Punched out: ${punchedOutPresentIds.length} (needs ${closingThreshold} punch-outs to trigger +30 min Auto-Lock).`}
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
                {isTodayLocked ? 'Locked All 5 ✓' : 'Lock Now'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleToggleShopCloseAutoLock}
              className={`flex min-h-[36px] items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-bold transition-colors ${
                shopClosedAutoLock
                  ? 'border-slate-700 bg-slate-800 text-amber-300'
                  : isClosingDetected
                    ? 'border-amber-400 bg-amber-500 text-white hover:bg-amber-600'
                    : 'border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300'
              }`}
            >
              {shopClosedAutoLock ? (
                <Moon className="h-3.5 w-3.5 shrink-0" />
              ) : isClosingDetected ? (
                <Clock className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <LogOut className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>
                {shopClosedAutoLock
                  ? 'Re-Open Shop'
                  : isClosingDetected
                    ? '+30 Min → Auto-Lock'
                    : `Punch Out ${closingThreshold} Staff`}
              </span>
            </button>
          </div>
        </div>

        {/* Selected Staff Mismatch Resolution Panel */}
        {mismatches.length > 0 && (
          <div className="rounded-xl border-2 border-red-300 bg-red-50/90 p-2.5 dark:border-red-800 dark:bg-red-950/40">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-xs font-extrabold text-red-700 dark:text-red-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>
                  {activeStaff.name}&apos;s Mismatches ({mismatches.length})
                </span>
              </span>
              {mismatches.some((m) => sentReviewIds[m.id]) && (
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
                    · Shopkeeper:{' '}
                    <strong className="text-indigo-700 dark:text-indigo-300">
                      {item.ownerLabel}
                    </strong>
                  </div>
                  {sentReviewNotes[item.id] && (
                    <div className="mt-1 rounded bg-amber-50 px-1.5 py-1 text-[10px] text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                      Staff note: &ldquo;{sentReviewNotes[item.id]}&rdquo;
                    </div>
                  )}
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

            <button
              type="button"
              onClick={() => {
                setMobileView('staff');
                setStaffBadge(false);
              }}
              className="mt-2 flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-red-700 md:hidden"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>See {activeStaff.name.split(' ')[0]}&apos;s Locked Phone →</span>
            </button>
          </div>
        )}

        {/* Live Side-by-Side Comparison */}
        {renderDataComparisonCard('owner')}

        {/* Owner Attendance Calendar for Selected Staff */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <CalendarDays className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>
                {activeStaff.name}&apos;s Calendar ({DEMO_MONTH_LABEL})
              </span>
            </span>
            <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              Tap date to cycle
            </span>
          </div>

          <div className="mt-2 grid grid-cols-7 gap-1">
            {DEMO_DAYS_LIST.map((day) => {
              const mark = activeStaff.ownerCal[day] || '';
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

        {/* Owner Advance, Payment & Salary Controls */}
        <div className="grid grid-cols-3 gap-1.5">
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-2 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="truncate text-[10px] font-bold text-slate-700 dark:text-slate-200">
              Advance (14th)
            </div>
            <div className="mt-0.5 font-mono-num text-xs font-extrabold text-red-600 dark:text-red-400">
              {formatRs(activeStaff.ownerTodayAdvance)}
            </div>
            <div className="mt-1.5 flex gap-1">
              <button
                type="button"
                onClick={() => handleOwnerChangeMoney('ownerTodayAdvance', -500)}
                className="flex-1 rounded border border-slate-200 bg-white py-1 text-[9px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                -500
              </button>
              <button
                type="button"
                onClick={() => handleOwnerChangeMoney('ownerTodayAdvance', 500)}
                className="flex-1 rounded border border-red-200 bg-white py-1 text-[9px] font-bold text-red-600 hover:bg-red-50 dark:border-red-900/70 dark:bg-slate-900 dark:text-red-400"
              >
                +500
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-2 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="truncate text-[10px] font-bold text-slate-700 dark:text-slate-200">
              Payment (14th)
            </div>
            <div className="mt-0.5 font-mono-num text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
              {formatRs(activeStaff.ownerTodayPayment)}
            </div>
            <div className="mt-1.5 flex gap-1">
              <button
                type="button"
                onClick={() => handleOwnerChangeMoney('ownerTodayPayment', -500)}
                className="flex-1 rounded border border-slate-200 bg-white py-1 text-[9px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                -500
              </button>
              <button
                type="button"
                onClick={() => handleOwnerChangeMoney('ownerTodayPayment', 500)}
                className="flex-1 rounded border border-emerald-200 bg-white py-1 text-[9px] font-bold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/70 dark:bg-slate-900 dark:text-emerald-400"
              >
                +500
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-2 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="truncate text-[10px] font-bold text-slate-700 dark:text-slate-200">
              Salary (Mo)
            </div>
            <div className="mt-0.5 font-mono-num text-xs font-extrabold text-indigo-700 dark:text-indigo-300">
              {formatRs(activeStaff.ownerSalary)}
            </div>
            <div className="mt-1.5 flex gap-1">
              <button
                type="button"
                onClick={() => handleOwnerChangeMoney('ownerSalary', -500)}
                className="flex-1 rounded border border-slate-200 bg-white py-1 text-[9px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                -500
              </button>
              <button
                type="button"
                onClick={() => handleOwnerChangeMoney('ownerSalary', 500)}
                className="flex-1 rounded border border-indigo-200 bg-white py-1 text-[9px] font-bold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-900/70 dark:bg-slate-900 dark:text-indigo-300"
              >
                +500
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
              Staff&apos;s Phone · {activeStaff.name}
            </div>
            <div className="truncate text-[10px] text-white/85">
              {isStaffSystemLocked
                ? '❌ Data Mismatch — Account Locked'
                : `${activeStaff.email} · ${activeStaff.roleLabel}`}
            </div>
          </div>
        </div>
        <span className="shrink-0 rounded-md bg-white/20 px-2 py-0.5 text-[10px] font-bold">
          {isStaffSystemLocked
            ? 'LOCKED'
            : activeStaff.roleLabel === 'Authorised Manager'
              ? 'MANAGER'
              : 'STAFF'}
        </span>
      </div>

      {!activeStaff.joined ? (
        <div className="space-y-3 p-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
            <div className="font-bold">How does Staff join a Shop?</div>
            <p className="mt-1 text-[11px] opacity-90">
              {activeStaff.name} enters the Shopkeeper&apos;s Shop Code + mobile number to link instantly:
            </p>
          </div>
          <div className="space-y-2 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono-num font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white">
              Shop Code: {DEMO_SHOP_CODE}
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono-num font-bold dark:border-slate-700 dark:bg-slate-800 dark:text-white">
              <Phone className="h-3.5 w-3.5 text-emerald-600" />
              <span>{activeStaff.phone}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              updateStaff(activeStaff.id, (st) => ({ ...st, joined: true }))
            }
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Verify &amp; Join Shop</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3 p-3.5">
          {isStaffSystemLocked ? (
            <div className="rounded-xl border-2 border-red-400 bg-red-50 p-2.5 dark:border-red-700 dark:bg-red-950/50">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-600 text-[11px] font-black text-white">
                  ✕
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-red-700 dark:text-red-300">
                    System Locked — Data Mismatch ({mismatches.length})
                  </div>
                  <p className="mt-0.5 text-[10px] leading-snug text-red-700/90 dark:text-red-300/90">
                    Your record differs from {DEMO_SHOP_NAME}&apos;s locked entry. Send a review request or contact the shopkeeper to unlock.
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
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold text-red-700 dark:text-red-300">
                        <span>❌ {item.title}</span>
                        <span className="font-mono-num text-[10px] text-slate-500 dark:text-slate-400">
                          You: {item.staffLabel} ≠ Shopkeeper: {item.ownerLabel}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <input
                          type="text"
                          disabled={sent}
                          value={draftReviewNotes[item.id] || ''}
                          onChange={(e) =>
                            setDraftReviewNotes((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          placeholder="Optional note for shopkeeper..."
                          className="min-h-[30px] min-w-0 flex-1 rounded-md border border-slate-200 bg-slate-50 px-2 text-[10px] text-slate-800 placeholder:text-slate-400 focus:border-red-400 focus:bg-white focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          disabled={sent}
                          onClick={() => handleStaffSendReview(item)}
                          className="inline-flex min-h-[30px] shrink-0 items-center justify-center gap-1 rounded-md bg-red-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-red-700 disabled:bg-emerald-600"
                        >
                          <Send className="h-3 w-3" />
                          <span>{sent ? 'Sent ✓' : 'Send Review'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-2.5 border-t border-red-200/80 pt-2 dark:border-red-900/70">
                <div className="mb-1.5 text-[10px] font-semibold text-red-800/85 dark:text-red-300">
                  Contact Shopkeeper or Developer Support:
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleStaffCallOwner}
                    className="flex min-h-[32px] items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <Phone className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    <span>Call Shopkeeper</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStaffWhatsAppOwner}
                    className="flex min-h-[32px] items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300"
                  >
                    <MessageCircle className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    <span>WhatsApp</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleStaffContactDeveloper}
                  className="mt-1.5 flex min-h-[32px] w-full items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-[10px] font-bold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-900/70 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-indigo-950/50"
                >
                  <LifeBuoy className="h-3 w-3 shrink-0" />
                  <span>Need Technical Help? Contact Developer</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-200">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                {isTodayLocked
                  ? `✓ ${activeStaff.name}'s records match Shopkeeper 100% and are locked — no lock triggered!`
                  : `✓ Today is Open: ${activeStaff.name} can mark attendance, advance & payment independently.`}
              </span>
            </div>
          )}

          {renderDataComparisonCard('staff')}

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <CalendarDays className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {activeStaff.name.split(' ')[0]}&apos;s Calendar ({DEMO_MONTH_LABEL})
                </span>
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
                      {getMarkShort(
                        hasMismatch ? activeStaff.staffCal[day] || '' : mark
                      )}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-2.5">
              <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                <span>Today&apos;s Self Attendance (Dec 14):</span>
                {(isStaffSystemLocked || isTodayLocked) && (
                  <span className="inline-flex items-center gap-0.5 text-red-600 dark:text-red-400">
                    <Lock className="h-2.5 w-2.5" />
                    <span>
                      {isStaffSystemLocked
                        ? 'System Locked'
                        : 'Locked Today'}
                    </span>
                  </span>
                )}
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(['P', 'A', 'H', 'L'] as DemoDayMark[]).map((code) => {
                  const active = activeStaff.staffCal[DEMO_TODAY] === code;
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

              {presentStaffIds.includes(activeStaff.id) && (
                <button
                  type="button"
                  disabled={
                    isStaffSystemLocked ||
                    isTodayLocked ||
                    Boolean(punchedOutMap[activeStaff.id])
                  }
                  onClick={() => handleStaffPunchOut(activeStaff.id)}
                  className={`mt-2 flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-65 ${
                    punchedOutMap[activeStaff.id]
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900'
                  }`}
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {punchedOutMap[activeStaff.id]
                      ? `Punched Out (${punchedOutMap[activeStaff.id]}) ✓`
                      : `Punch Out (${activeStaff.name.split(' ')[0]})`}
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-xs font-bold text-slate-900 dark:text-white">
                <IndianRupee className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>
                  {activeStaff.name.split(' ')[0]}&apos;s Ledger
                </span>
              </span>
              {!isStaffSystemLocked && !isTodayLocked && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      handleStaffChangeMoney('staffTodayAdvance', 500)
                    }
                    className="rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                  >
                    Adv +500
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleStaffChangeMoney('staffTodayPayment', 500)
                    }
                    className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                  >
                    Pay +500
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
                  <span>Advance (Total {formatRs(staffEffectiveAdvance)})</span>
                </span>
                <span className="font-mono-num font-bold text-red-600 dark:text-red-400">
                  {formatRs(
                    isTodayLocked
                      ? activeStaff.ownerTodayAdvance
                      : activeStaff.staffTodayAdvance
                  )}
                </span>
              </div>

              <div
                className={`flex items-center justify-between rounded-lg px-2 py-1 ${
                  paymentMismatch
                    ? 'border border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200'
                    : ''
                }`}
              >
                <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                  {paymentMismatch && <span className="font-black">❌</span>}
                  <span>Payment (Total {formatRs(staffEffectivePayment)})</span>
                </span>
                <span className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                  {formatRs(
                    isTodayLocked
                      ? activeStaff.ownerTodayPayment
                      : activeStaff.staffTodayPayment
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
            onClick={() =>
              updateStaff(activeStaff.id, (st) => ({ ...st, joined: false }))
            }
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            Preview Staff Join-with-Shop-Code Screen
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
        aria-label="Developer Live Data Lock Sandbox"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-slate-50 p-4 pb-safe shadow-2xl sm:rounded-2xl sm:p-5 dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />

        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-white">
                Developer Sandbox · {DEMO_SHOP_NAME} (5 Staff)
              </h2>
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                Developer Only · Hidden from Users
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Select any of the 5 staff below to inspect Shopkeeper vs Staff data, lock Dec 14, test mismatches, send reviews, and resolve.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={handleResetDemo}
              title="Reset All 5 Staff"
              className="flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Reset 5 Staff</span>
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

        {/* Developer-Only Real App Role Switcher (Hidden from Regular Users) */}
        {onSwitchRealAppRole && currentAppRole && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-3 py-2 dark:border-indigo-900/70 dark:bg-indigo-950/35">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-indigo-950 dark:text-indigo-100">
                Developer Switch · Test Real App Role
              </div>
              <div className="text-[10px] text-indigo-700/90 dark:text-indigo-300/90">
                Switch your actual app view between Staff &amp; Shopkeeper (hidden from users)
              </div>
            </div>
            <div className="grid shrink-0 grid-cols-2 gap-1 rounded-lg bg-white/90 p-0.5 shadow-xs dark:bg-slate-900">
              <button
                type="button"
                onClick={() => {
                  onSwitchRealAppRole('staff');
                  onClose();
                }}
                className={`min-h-[34px] rounded-md px-3 py-1 text-[11px] font-bold transition-colors ${
                  currentAppRole === 'staff'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Staff App
              </button>
              <button
                type="button"
                onClick={() => {
                  onSwitchRealAppRole('shopkeeper');
                  onClose();
                }}
                className={`min-h-[34px] rounded-md px-3 py-1 text-[11px] font-bold transition-colors ${
                  currentAppRole === 'shopkeeper'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Shopkeeper App
              </button>
            </div>
          </div>
        )}

        {/* 5-Staff Shop Roster Selector Bar */}
        <div className="mt-3 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
              <Users className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Shop Staff Roster (5 Employees) — Tap to Switch</span>
            </span>
            <span className="font-mono-num text-[10px] font-bold text-slate-500 dark:text-slate-400">
              {isTodayLocked
                ? `${lockedStaffCount} Locked · ${staffList.length - lockedStaffCount} Matched`
                : 'Tap "Lock Today’s Data" to check all 5'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {staffList.map((st) => {
              const stMismatches = mismatchesByStaff[st.id] || [];
              const stLocked = stMismatches.length > 0;
              const stDiffPreLock = !isTodayLocked && hasPreLockDifferences(st);
              const isSelected = st.id === activeStaff.id;
              const hasReview = stMismatches.some((m) => sentReviewIds[m.id]);

              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedStaffId(st.id)}
                  className={`flex flex-col items-start rounded-xl border p-2 text-left transition-all ${
                    isSelected
                      ? stLocked
                        ? 'border-red-500 bg-red-50/80 ring-2 ring-red-200 dark:border-red-500 dark:bg-red-950/40 dark:ring-red-900/60'
                        : 'border-indigo-600 bg-indigo-50/80 ring-2 ring-indigo-200 dark:border-indigo-500 dark:bg-indigo-950/40 dark:ring-indigo-900/60'
                      : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100/80 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="truncate text-[11px] font-bold text-slate-900 dark:text-white">
                      {st.name}
                    </span>
                    <span
                      className={`shrink-0 rounded px-1 py-0.5 text-[8px] font-bold ${
                        stLocked
                          ? 'bg-red-600 text-white'
                          : isTodayLocked
                            ? 'bg-emerald-600 text-white'
                            : stDiffPreLock
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}
                    >
                      {stLocked
                        ? `🔒 ${stMismatches.length}`
                        : isTodayLocked
                          ? '✓ OK'
                          : stDiffPreLock
                            ? 'Diff'
                            : 'Match'}
                    </span>
                  </div>
                  <span className="mt-0.5 truncate text-[9px] text-slate-500 dark:text-slate-400">
                    {st.scenarioHint}
                  </span>
                  {hasReview && (
                    <span className="mt-1 rounded bg-amber-100 px-1 py-0.5 text-[8px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      📩 Review Sent
                    </span>
                  )}
                </button>
              );
            })}
          </div>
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
            <span>Shopkeeper&apos;s Phone</span>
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
              {activeStaff.name.split(' ')[0]}&apos;s Phone{' '}
              {isStaffSystemLocked ? '(🔒)' : ''}
            </span>
            {staffBadge && mobileView !== 'staff' && (
              <span className="h-2 w-2 rounded-full bg-red-500" />
            )}
          </button>
        </div>

        {/* Dual Phone Simulation */}
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <div className={mobileView === 'owner' ? 'block' : 'hidden md:block'}>
            {ownerPhonePanel}
          </div>
          <div className={mobileView === 'staff' ? 'block' : 'hidden md:block'}>
            {staffPhonePanel}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Developer Sandbox · 1 Shop + 5 Staff · Live user data untouched.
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
