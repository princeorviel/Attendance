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

const DEMO_SHOP_NAME = 'शर्मा इलेक्ट्रॉनिक्स';
const DEMO_SHOP_CODE = 'SHOP-7K4M92';
const DEMO_OWNER_NAME = 'राजेश शर्मा';
const DEMO_OWNER_GMAIL = 'rajesh.sharma@gmail.com';
const DEMO_OWNER_PHONE = '9876543210';
const DEMO_STAFF_NAME = 'राहुल कुमार';
const DEMO_STAFF_GMAIL = 'rahul.staff@gmail.com';
const DEMO_STAFF_PHONE = '9811223344';
const DEMO_MONTH_LABEL = 'दिसंबर 2026';
const DEMO_TODAY = 14;
const DEMO_DAYS_LIST = Array.from({ length: 14 }, (_, i) => i + 1);
const DEMO_SUNDAY_DAYS = new Set([6, 13]);
const MARK_CYCLE: DemoDayMark[] = ['P', 'A', 'H', 'L', 'O'];

const MARK_LABELS: Record<DemoDayMark, string> = {
  P: 'Present (P)',
  A: 'Absent (A)',
  H: 'Half Day (H)',
  L: 'Leave (L)',
  O: 'छुट्टी (O)',
  '': 'खाली',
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
  if (mark === 'O') return 'छु';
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
    '14 दिसं अभी Open है: जब तक मालिक Data Lock नहीं करते (या भूलने पर 9:00 PM शॉप बंद नहीं होती), कोई ❌ अलर्ट नहीं जाएगा और राहुल का सिस्टम खुला रहेगा — दोनों बटन टेस्ट करके देखें!'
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
          title: `${day} दिसंबर हाज़िरी`,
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
        title: `${DEMO_TODAY} दिसंबर Advance`,
        staffLabel: formatRs(staffTodayAdvance),
        ownerLabel: formatRs(ownerTodayAdvance),
      });
    }

    if (isTodayLocked && ownerSalary !== staffSalary) {
      list.push({
        id: 'sal-month',
        kind: 'salary',
        title: 'महीने की सैलरी',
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
      'डेमो रीसेट हो गया — 14 दिसं अभी Open है। Data Lock या 9:00 PM Shop Close Auto-Lock से पहले कोई ❌ अलर्ट नहीं जाएगा और राहुल का सिस्टम अनलॉक रहेगा!'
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
        ? '🔒 मालिक ने 14 दिसं का Data Lock दबाया — डेटा अलग होने के कारण राहुल के फोन पर होम स्क्रीन, कैलेंडर और Advance में तुरंत लाल ❌ Alert आ गया और उसका सिस्टम लॉक हो गया!'
        : '🔒 मालिक ने 14 दिसं का Data Lock कर दिया — दोनों का डेटा पूरी तरह मैच है (कोई ❌ नहीं)!'
    );
  };

  const handleToggleShopCloseAutoLock = () => {
    const next = !shopClosedAutoLock;
    setShopClosedAutoLock(next);
    if (next) {
      setStaffBadge(true);
      setSyncLog(
        '🌙 मालिक Data Lock करना भूल गए → रात 9:00 PM शॉप बंद होते ही डेटा ऑटोमैटिक Lock हो गया और यही लाल ❌ Alert + Staff System Lock तुरंत लागू हो गया!'
      );
    } else {
      setLockedDays((prev) => ({ ...prev, [DEMO_TODAY]: false }));
      setSyncLog(
        '☀️ दुकान अभी खुली है (Data Lock से पहले) — कोई ❌ अलर्ट नहीं और राहुल का सिस्टम खुला है।'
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
          ? `⚠️ Data Lock के बाद मालिक ने ${dayNum} दिसं को "${MARK_LABELS[nextMark]}" बदला — राहुल के फोन पर ${dayNum} दिसं पर तुरंत लाल ❌ अलर्ट आ गया और सिस्टम लॉक हो गया!`
          : `✓ मालिक ने ${dayNum} दिसं को "${MARK_LABELS[nextMark]}" किया — राहुल के डेटा से मैच हो गया, ❌ हट गया!`
      );
    } else {
      setSyncLog(
        `📅 मालिक ने ${dayNum} दिसं की हाज़िरी "${MARK_LABELS[nextMark]}" लगाई (लॉक होने पर स्टाफ़ से मिलान होगा)।`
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
          ? `⚠️ मालिक ने लॉक के बाद Advance ${formatRs(next)} किया — राहुल के Advance सेक्शन में तुरंत लाल ❌ आ गया!`
          : `✓ मालिक का Advance (${formatRs(next)}) राहुल के डेटा से मैच हो गया!`
      );
    } else {
      setSyncLog(`💰 मालिक ने आज का Advance ${formatRs(next)} दर्ज किया।`);
    }
  };

  const handleOwnerChangeSalary = (delta: number) => {
    const next = Math.max(5000, ownerSalary + delta);
    setOwnerSalary(next);
    if (isTodayLocked) {
      setStaffBadge(true);
      setSyncLog(
        next !== staffSalary
          ? `⚠️ Data Lock के बाद मालिक ने सैलरी ${formatRs(next)} की (राहुल के खाते में ${formatRs(staffSalary)} है) — राहुल के फोन पर तुरंत लाल ❌ अलर्ट आ गया और सिस्टम लॉक हो गया!`
          : `✓ मालिक की सैलरी (${formatRs(next)}) राहुल के रिकॉर्ड से मैच हो गई!`
      );
    } else {
      setSyncLog(
        `💰 मालिक ने सैलरी ${formatRs(next)} की — अभी Data Lock नहीं हुआ है, इसलिए स्टाफ़ को कोई ❌ अलर्ट नहीं गया और सिस्टम खुला है।`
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
        ? `✅ मालिक ने "${item.title}" सुधारकर मैच कर दिया — राहुल के फोन से सभी ❌ हट गए और उसका सिस्टम तुरंत अनलॉक हो गया!`
        : `✓ मालिक ने "${item.title}" सुधार दिया (${remaining} मिसमैच अभी बाकी हैं)।`
    );
  };

  // Staff independent actions (blocked if locked!)
  const handleStaffSetTodayMark = (mark: DemoDayMark) => {
    if (isStaffSystemLocked || isTodayLocked) return;
    setStaffCal((prev) => ({ ...prev, [DEMO_TODAY]: mark }));
    setSyncLog(
      `✓ राहुल ने अपने फोन पर खुद 14 दिसं की हाज़िरी "${MARK_LABELS[mark]}" लगाई — बिना किसी Approval के तुरंत सेव हो गई!`
    );
  };

  const handleStaffChangeAdvance = (delta: number) => {
    if (isStaffSystemLocked || isTodayLocked) return;
    const next = Math.max(0, staffTodayAdvance + delta);
    setStaffTodayAdvance(next);
    setSyncLog(
      `✓ राहुल ने अपने फोन पर आज का Advance ${formatRs(next)} दर्ज किया।`
    );
  };

  const handleStaffSendReview = (item: DemoMismatch) => {
    setSentReviewIds((prev) => ({ ...prev, [item.id]: true }));
    setOwnerBadge(true);
    setSyncLog(
      `📩 राहुल ने "${item.title}" के लिए मालिक को सुधार रिव्यू भेजा (स्टाफ़: ${item.staffLabel} vs मालिक: ${item.ownerLabel}) — अब मालिक के फोन से सुधार करें!`
    );
  };

  const handleStaffCallOwner = () => {
    setSyncLog(
      `📞 राहुल ने मालिक (${DEMO_OWNER_NAME} · ${DEMO_OWNER_PHONE}) को कॉल किया ताकि वे लॉक डेटा में सुधार कर सकें।`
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
              मालिक का फोन · {DEMO_OWNER_NAME}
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
                14 दिसं (आज):{' '}
                {isTodayLocked
                  ? shopClosedAutoLock && !lockedDays[DEMO_TODAY]
                    ? 'Shop Close Auto-Lock ✓'
                    : 'Owner द्वारा Data Locked ✓'
                  : 'अभी Open है (कोई ❌ अलर्ट नहीं)'}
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
                {isTodayLocked ? 'आज लॉक्ड ✓' : 'आज का Data Lock करें'}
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
                  : 'Shop Close 9 PM टेस्ट'}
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
                  राहुल का डेटा मिसमैच ({mismatches.length}) — सुधारें
                </span>
              </span>
              {Object.keys(sentReviewIds).length > 0 && (
                <span className="rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                  रिव्यू आया!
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
                        राहुल ने रिव्यू भेजा
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-600 dark:text-slate-300">
                    स्टाफ़:{' '}
                    <strong className="text-red-600 dark:text-red-400">
                      {item.staffLabel}
                    </strong>{' '}
                    · मालिक:{' '}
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
                      <span>स्टाफ़ का मानें</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleOwnerResolveMismatch(item, 'keep_owner')
                      }
                      className="flex min-h-[30px] items-center justify-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[10px] font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                    >
                      <Lock className="h-3 w-3" />
                      <span>मेरा पक्का रखें</span>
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
                {DEMO_STAFF_NAME} का कैलेंडर ({DEMO_MONTH_LABEL})
              </span>
            </span>
            <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              तारीख टैप कर बदलें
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
                  title={`${day} दिसंबर — टैप करके P / A / H / L बदलें`}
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
              बाकी: {formatRs(ownerSummary.balance)}
            </span>
          </div>
        </div>

        {/* Owner Advance & Salary Controls (works before & after lock!) */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-2 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="text-[10px] font-bold text-slate-700 dark:text-slate-200">
              14 दिसं Advance (मालिक)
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
              महीने की सैलरी (मालिक)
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
              स्टाफ़ का फोन · {DEMO_STAFF_NAME}
            </div>
            <div className="truncate text-[10px] text-white/85">
              {isStaffSystemLocked
                ? '❌ डेटा मिसमैच — सिस्टम लॉक है'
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
            <div className="font-bold">स्टाफ़ Shop से कैसे जुड़ता है?</div>
            <p className="mt-1 text-[11px] opacity-90">
              राहुल ने Google Login किया और मालिक का Shop Code + अपना मोबाइल नंबर डालकर तुरंत जुड़ गया:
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
            <span>वेरिफ़ाई कर Shop से जुड़ें (Demo)</span>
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
                    डेटा मिसमैच अलर्ट — सिस्टम लॉक है
                  </div>
                  <p className="mt-0.5 text-[10px] leading-snug text-red-700/90 dark:text-red-300/90">
                    मालिक और आपके डेटा में फ़र्क़ है। जब तक मालिक सुधार नहीं करते, आप नई हाज़िरी या Advance नहीं डाल सकते।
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
                          आप: {item.staffLabel} ≠ मालिक: {item.ownerLabel}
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
                            {sent ? 'रिव्यू भेजा ✓' : 'सुधार रिव्यू भेजें'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={handleStaffCallOwner}
                          className="flex min-h-[28px] items-center justify-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Phone className="h-3 w-3 text-emerald-600" />
                          <span>मालिक को कॉल</span>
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
                  ? '✓ सभी डेटा मालिक से 100% मैच और लॉक है — कोई मिसमैच नहीं!'
                  : '✓ आज का दिन Open है: राहुल बिना किसी Approval के अपनी हाज़िरी और Advance खुद लगा सकता है।'}
              </span>
            </div>
          )}

          {/* Staff Calendar */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <CalendarDays className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>राहुल का कैलेंडर ({DEMO_MONTH_LABEL})</span>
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
                  ? '❌ सिस्टम लॉक'
                  : isTodayLocked
                    ? '🔒 लॉक (मैच)'
                    : 'खुद मार्क करें'}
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
                <span>आज (14 दिसं) की खुद की हाज़िरी:</span>
                {(isStaffSystemLocked || isTodayLocked) && (
                  <span className="inline-flex items-center gap-0.5 text-red-600 dark:text-red-400">
                    <Lock className="h-2.5 w-2.5" />
                    <span>
                      {isStaffSystemLocked
                        ? 'सिस्टम लॉक'
                        : 'आज लॉक (सिर्फ़ मालिक बदलेंगे)'}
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
                <span>राहुल का Advance व सैलरी हिसाब</span>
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
                  <span>महीने की सैलरी</span>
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
                  <span>14 दिसं Advance (कुल {formatRs(staffEffectiveAdvance)})</span>
                </span>
                <span className="font-mono-num font-bold text-red-600 dark:text-red-400">
                  {formatRs(
                    isTodayLocked ? ownerTodayAdvance : staffTodayAdvance
                  )}
                </span>
              </div>

              <div className="flex justify-between border-t border-dashed border-slate-200 px-2 pt-1.5 text-sm font-bold dark:border-slate-700">
                <span className="text-slate-900 dark:text-white">
                  कुल बाकी ({staffSummary.payableDays} दिन)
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
            स्टाफ़ Shop Code से कैसे जुड़ता है? (स्टेप देखें)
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
        aria-label="दुकानदार और स्टाफ़ Data Lock लाइव डेमो"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-slate-50 p-4 pb-safe shadow-2xl sm:rounded-2xl sm:p-5 dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />

        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                स्वतंत्र हाज़िरी + रोज़ाना Data Lock सिस्टम (लाइव डेमो)
              </h2>
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                सिर्फ़ डेमो · असली डेटा सुरक्षित
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Data Lock से पहले कोई ❌ अलर्ट नहीं — मालिक के Data Lock दबाने (या भूलने पर Shop Close Auto-Lock) के बाद ही ❌ अलर्ट और सिस्टम लॉक चालू होता है
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={handleResetDemo}
              title="डेमो रीसेट करें"
              className="flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">रीसेट</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="बंद करें"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 4-Step How-It-Works Strip */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ['1', 'Data Lock होने तक दोनों अपनी एंट्री खुद करें (कोई ❌ अलर्ट या सिस्टम लॉक नहीं)'],
            ['2', 'Owner / अधिकृत Manager Data Lock दबाएं — भूलने पर Shop Close (9 PM) पर Auto-Lock'],
            ['3', 'लॉक के बाद फ़र्क़ होने या Owner के बदलने पर स्टाफ़ के फोन पर तुरंत ❌ Alert व System Lock'],
            ['4', 'स्टाफ़ ❌ से रिव्यू भेजे या कॉल करे — मालिक के सुधारते ही ❌ हटकर सिस्टम अनलॉक हो जाता है'],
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
            <span>मालिक का फोन</span>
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
              स्टाफ़ का फोन {isStaffSystemLocked ? '(❌)' : ''}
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
            यही पूरा Data Lock + ❌ Mismatch सिस्टम अब असली Cloud Shop में भी चालू है!
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              बंद करें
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
                <span>असली Google Login करें</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
