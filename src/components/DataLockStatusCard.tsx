import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  Send,
  ShieldAlert,
  Unlock,
  XCircle,
} from 'lucide-react';
import {
  Account,
  AttendanceStatus,
  DataMismatchItem,
  MoneyEntry,
  ShopDoc,
  ShopRequestDoc,
  ShopRole,
} from '../types';
import {
  DEFAULT_SHOP_CLOSE_TIME,
  SMART_CLOSING_DELAY_MINUTES,
  computeAccountMismatches,
  computeSmartClosingStatus,
  formatTime12Hr,
  isDateExplicitlyLocked,
  isDateLockedForShop,
} from '../utils/dataLock';
import { STATUS_META, formatDisplayDate, formatRs } from '../utils/hazri';

interface ComparisonRow {
  label: string;
  ownerDisplay: string;
  staffDisplay: string;
  isSame: boolean;
  hasAnyData: boolean;
}

function sumMoneyForDate(
  list: MoneyEntry[] | undefined,
  dateKey: string,
  type: 'adv' | 'pay'
): number {
  if (!Array.isArray(list)) return 0;
  return list.reduce(
    (sum, m) => (m.d === dateKey && m.t === type ? sum + (Number(m.a) || 0) : sum),
    0
  );
}

function formatAttStatus(s: AttendanceStatus | undefined): string {
  if (!s) return 'Unmarked';
  return STATUS_META[s]?.label || s;
}

function buildComparisonRows(account: Account, dateKey: string): ComparisonRow[] {
  const ymKey = dateKey.slice(0, 7);
  const ownerAtt = account.days?.[dateKey]?.s || '';
  const staffAtt = account.selfDays?.[dateKey]?.s || '';
  const ownerAdv = sumMoneyForDate(account.money, dateKey, 'adv');
  const staffAdv = sumMoneyForDate(account.selfMoney, dateKey, 'adv');
  const ownerPay = sumMoneyForDate(account.money, dateKey, 'pay');
  const staffPay = sumMoneyForDate(account.selfMoney, dateKey, 'pay');
  const ownerSal = Number(account.sal?.[ymKey] || 0);
  const staffSal =
    account.selfSal && ymKey in account.selfSal
      ? Number(account.selfSal[ymKey] || 0)
      : ownerSal;

  return [
    {
      label: `Attendance (${formatDisplayDate(dateKey)})`,
      ownerDisplay: formatAttStatus(ownerAtt),
      staffDisplay: formatAttStatus(staffAtt),
      isSame: ownerAtt === staffAtt,
      hasAnyData: Boolean(ownerAtt || staffAtt),
    },
    {
      label: 'Advance',
      ownerDisplay: formatRs(ownerAdv),
      staffDisplay: formatRs(staffAdv),
      isSame: ownerAdv === staffAdv,
      hasAnyData: ownerAdv > 0 || staffAdv > 0,
    },
    {
      label: 'Payment',
      ownerDisplay: formatRs(ownerPay),
      staffDisplay: formatRs(staffPay),
      isSame: ownerPay === staffPay,
      hasAnyData: ownerPay > 0 || staffPay > 0,
    },
    {
      label: 'Monthly Salary',
      ownerDisplay: ownerSal > 0 ? formatRs(ownerSal) : 'Not set',
      staffDisplay: staffSal > 0 ? formatRs(staffSal) : 'Not set',
      isSame: ownerSal === staffSal,
      hasAnyData: ownerSal > 0 || staffSal > 0,
    },
  ];
}

interface DataLockStatusCardProps {
  shop: ShopDoc;
  role: ShopRole;
  canLockData?: boolean;
  todayKey: string;
  nowHHMM: string;
  /** For Staff: their own account; For Owner/Manager: all shop staff accounts */
  staffAccounts: Account[];
  currentAccount: Account;
  requests: ShopRequestDoc[];
  onLockDate: (dateKey: string) => Promise<void>;
  onUpdateCloseTime?: (closeTime: string) => Promise<void>;
  onSendMismatchReview?: (
    mismatch: DataMismatchItem,
    note: string
  ) => Promise<void>;
  onResolveMismatch?: (
    staffAccount: Account,
    mismatch: DataMismatchItem,
    mode: 'accept_staff' | 'keep_owner'
  ) => Promise<void>;
  onSelectStaff?: (
    staffId: string,
    options?: {
      dateKey?: string;
      ymKey?: string;
      openDaySheet?: boolean;
    }
  ) => void;
  onContactDeveloper?: () => void;
}

export const DataLockStatusCard: React.FC<DataLockStatusCardProps> = ({
  shop,
  role,
  canLockData = true,
  todayKey,
  nowHHMM,
  staffAccounts,
  currentAccount,
  requests,
  onLockDate,
  onUpdateCloseTime,
  onSendMismatchReview,
  onResolveMismatch,
  onSelectStaff,
  onContactDeveloper,
}) => {
  const [lockDateInput, setLockDateInput] = useState(todayKey);
  const [closeTimeDraft, setCloseTimeDraft] = useState(
    shop.shopCloseTime || DEFAULT_SHOP_CLOSE_TIME
  );
  const [showTimeEditor, setShowTimeEditor] = useState(false);
  const [busyKey, setBusyKey] = useState<string>('');
  const [reviewNoteMap, setReviewNoteMap] = useState<Record<string, string>>({});
  const [sentLocalIds, setSentLocalIds] = useState<Record<string, boolean>>({});
  const [staffCompareOpen, setStaffCompareOpen] = useState(false);
  const [ownerCompareOpen, setOwnerCompareOpen] = useState(true);
  const [compareStaffId, setCompareStaffId] = useState<string>('');

  const isStaff = role === 'staff';
  const isOwner = role === 'owner';
  const closeTime = shop.shopCloseTime || DEFAULT_SHOP_CLOSE_TIME;
  const smartClosing = useMemo(
    () =>
      !isStaff
        ? computeSmartClosingStatus(staffAccounts, todayKey, nowHHMM, shop.ownerUid)
        : null,
    [isStaff, staffAccounts, todayKey, nowHHMM, shop.ownerUid]
  );
  const isTodayLocked = isDateLockedForShop(
    shop,
    todayKey,
    todayKey,
    nowHHMM,
    !isStaff ? staffAccounts : undefined
  );
  const isTodayExplicit = isDateExplicitlyLocked(shop, todayKey);
  const isSelectedLockDateLocked = isDateLockedForShop(
    shop,
    lockDateInput,
    todayKey,
    nowHHMM,
    !isStaff ? staffAccounts : undefined
  );

  // Staff's own mismatches
  const myMismatches = useMemo(
    () =>
      isStaff
        ? computeAccountMismatches(currentAccount, shop, todayKey, nowHHMM)
        : [],
    [isStaff, currentAccount, shop, todayKey, nowHHMM]
  );

  // Owner / Manager view: all staff mismatches across the shop
  const allStaffMismatches = useMemo(() => {
    if (isStaff) return [];
    const list: Array<{
      account: Account;
      mismatches: DataMismatchItem[];
      pendingReviews: ShopRequestDoc[];
    }> = [];
    for (const acct of staffAccounts) {
      if (acct.roleLabel === 'owner' || acct.linkedUid === shop.ownerUid) {
        continue;
      }
      const m = computeAccountMismatches(acct, shop, todayKey, nowHHMM);
      const rev = requests.filter(
        (r) =>
          r.staffId === acct.id && r.type === 'review' && r.status === 'pending'
      );
      if (m.length > 0) {
        list.push({ account: acct, mismatches: m, pendingReviews: rev });
      }
    }
    return list;
  }, [isStaff, staffAccounts, shop, todayKey, nowHHMM, requests]);

  const totalOwnerMismatchCount = useMemo(
    () =>
      allStaffMismatches.reduce((sum, item) => sum + item.mismatches.length, 0),
    [allStaffMismatches]
  );

  const hasPendingReviewFor = (mismatch: DataMismatchItem) => {
    if (sentLocalIds[mismatch.id]) return true;
    const dateTarget = mismatch.dateKey || `${mismatch.ymKey}-01`;
    return requests.some(
      (r) =>
        r.staffId === currentAccount.id &&
        r.type === 'review' &&
        r.status === 'pending' &&
        r.fromDate === dateTarget &&
        ((mismatch.kind === 'advance' && r.requestedStatus === 'ADV') ||
          (mismatch.kind === 'payment' && r.requestedStatus === 'PAY') ||
          (mismatch.kind === 'salary' && r.requestedStatus === 'SAL') ||
          (mismatch.kind === 'attendance' &&
            ['P', 'A', 'H', 'L', 'O'].includes(r.requestedStatus)))
    );
  };

  // ==================== STAFF VIEW ====================
  if (isStaff) {
    if (myMismatches.length > 0) {
      const ownerDigits = (shop.ownerPhone || '').replace(/\D/g, '').slice(-10);
      const waSummary = [
        `Hello, my account (${currentAccount.name}) is locked in "${shop.name}" due to a data mismatch:`,
        ...myMismatches.map(
          (m) => `• ${m.title}: Mine ${m.staffDisplay} vs Owner ${m.ownerDisplay}`
        ),
        'Please review and resolve it.',
      ].join('\n');
      const waHref =
        ownerDigits.length === 10
          ? `https://wa.me/91${ownerDigits}?text=${encodeURIComponent(waSummary)}`
          : '';

      return (
        <section
          role="alert"
          className="mb-3 rounded-2xl border-2 border-red-500 bg-red-50/95 p-3.5 shadow-sm sm:p-4 dark:border-red-500/80 dark:bg-red-950/50"
        >
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white shadow-xs">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="font-display text-sm font-extrabold text-red-800 sm:text-base dark:text-red-200">
                  System Locked — Data Mismatch
                </h2>
                <span className="rounded-md bg-red-600 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-white">
                  {myMismatches.length} mismatch{myMismatches.length === 1 ? '' : 'es'}
                </span>
              </div>
              <p className="mt-0.5 text-xs leading-snug text-red-700 dark:text-red-300">
                Your records do not match {shop.name}&apos;s locked records. Send a review request below or contact the shopkeeper to unlock your account.
              </p>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            {myMismatches.map((m) => {
              const alreadySent = hasPendingReviewFor(m);
              const isBusy = busyKey === m.id;
              return (
                <div
                  key={m.id}
                  className="rounded-xl border border-red-200 bg-white p-2.5 dark:border-red-900/70 dark:bg-slate-900/90"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-300">
                        <XCircle className="h-4 w-4 shrink-0 text-red-600" />
                        <span>{m.title}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
                        <span className="text-slate-600 dark:text-slate-300">
                          Yours:{' '}
                          <strong className="text-slate-900 dark:text-white">
                            {m.staffDisplay}
                          </strong>
                        </span>
                        <span className="text-red-700 dark:text-red-300">
                          Owner (Locked):{' '}
                          <strong className="font-bold">{m.ownerDisplay}</strong>
                        </span>
                      </div>
                    </div>

                    {alreadySent ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                        <Clock className="h-3 w-3" />
                        Review Sent
                      </span>
                    ) : (
                      onSendMismatchReview && (
                        <div className="flex w-full items-center gap-1.5 sm:w-auto">
                          <input
                            type="text"
                            value={reviewNoteMap[m.id] || ''}
                            onChange={(e) =>
                              setReviewNoteMap((prev) => ({
                                ...prev,
                                [m.id]: e.target.value,
                              }))
                            }
                            placeholder="Add a note (e.g. I was present)"
                            className="min-h-[38px] min-w-0 flex-1 rounded-lg border border-red-200 bg-red-50/40 px-2.5 py-1 text-xs text-slate-900 focus:border-red-500 focus:outline-none sm:w-44 dark:border-red-900 dark:bg-slate-800 dark:text-slate-100"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyKey(m.id);
                              try {
                                await onSendMismatchReview(
                                  m,
                                  reviewNoteMap[m.id] || ''
                                );
                                setSentLocalIds((prev) => ({
                                  ...prev,
                                  [m.id]: true,
                                }));
                              } finally {
                                setBusyKey('');
                              }
                            }}
                            className="touch-manipulation inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            <Send className="h-3.5 w-3.5" />
                            <span>{isBusy ? 'Sending…' : 'Send Review'}</span>
                          </button>
                        </div>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Contact Shopkeeper & Developer Support Bar */}
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-red-200/80 pt-3 dark:border-red-900/60">
            {shop.ownerPhone && (
              <a
                href={`tel:${shop.ownerPhone}`}
                className="touch-manipulation inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-red-700"
              >
                <Phone className="h-3.5 w-3.5 shrink-0" />
                <span>Call Shopkeeper</span>
              </a>
            )}
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="touch-manipulation inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                <span>WhatsApp Shopkeeper</span>
              </a>
            )}
            {onContactDeveloper && (
              <button
                type="button"
                onClick={onContactDeveloper}
                className="touch-manipulation inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-red-900/70 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <Mail className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                <span>Contact Developer</span>
              </button>
            )}
          </div>
        </section>
      );
    }

    // When no mismatch: let Staff view Shopkeeper's entry vs their own entry side-by-side
    const todayComparisonRows = buildComparisonRows(currentAccount, todayKey);
    const hasShopkeeperData =
      Boolean(currentAccount.days?.[todayKey]?.s) ||
      sumMoneyForDate(currentAccount.money, todayKey, 'adv') > 0 ||
      sumMoneyForDate(currentAccount.money, todayKey, 'pay') > 0 ||
      Number(currentAccount.sal?.[todayKey.slice(0, 7)] || 0) > 0;

    if (!isTodayLocked && !hasShopkeeperData) {
      return null;
    }

    return (
      <section className="mb-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setStaffCompareOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <span className="flex min-w-0 items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
            {isTodayLocked ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <ArrowLeftRight className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
            )}
            <span className="truncate">
              {isTodayLocked
                ? `Today Matched with ${shop.name} (Locked ✓)`
                : `Compare Shopkeeper's Entry vs Yours`}
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
            <span>{staffCompareOpen ? 'Hide' : 'View'}</span>
            {staffCompareOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </span>
        </button>

        {staffCompareOpen && (
          <div className="mt-2.5 overflow-hidden rounded-xl border border-slate-200 text-[11px] dark:border-slate-800">
            <div className="grid grid-cols-12 bg-slate-100 px-2.5 py-1.5 font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <span className="col-span-4">Field</span>
              <span className="col-span-4 text-indigo-700 dark:text-indigo-300">
                Shopkeeper
              </span>
              <span className="col-span-4 text-emerald-700 dark:text-emerald-300">
                Your Entry
              </span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {todayComparisonRows.map((row) => (
                <div
                  key={row.label}
                  className={`grid grid-cols-12 items-center px-2.5 py-1.5 ${
                    !row.isSame
                      ? 'bg-amber-50/70 dark:bg-amber-950/25'
                      : 'bg-white dark:bg-slate-900'
                  }`}
                >
                  <span className="col-span-4 pr-1 font-semibold text-slate-700 dark:text-slate-200">
                    {row.label}
                  </span>
                  <span className="col-span-4 pr-1 font-mono-num font-bold text-indigo-700 dark:text-indigo-300">
                    {row.ownerDisplay}
                  </span>
                  <span className="col-span-4 flex items-center justify-between gap-1 font-mono-num font-bold text-slate-800 dark:text-slate-100">
                    <span className="truncate">{row.staffDisplay}</span>
                    <span
                      className={`shrink-0 text-[10px] ${
                        row.isSame
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {row.isSame ? '✓' : '•'}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }

  // ==================== OWNER / AUTHORIZED MANAGER VIEW ====================
  return (
    <section className="mb-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              totalOwnerMismatchCount > 0
                ? 'bg-red-100 text-red-600 dark:bg-red-950/70 dark:text-red-400'
                : isTodayLocked
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400'
                  : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
            }`}
          >
            {isTodayLocked ? (
              <Lock className="h-4.5 w-4.5" />
            ) : (
              <Unlock className="h-4.5 w-4.5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="font-display text-xs font-extrabold text-slate-900 sm:text-sm dark:text-white">
                Daily Data Lock ({shop.name})
              </h2>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                  isTodayLocked
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                }`}
              >
                {isTodayLocked
                  ? isTodayExplicit
                    ? shop.lockedDates?.[todayKey]?.auto
                      ? 'Smart Auto-Locked (+30m)'
                      : 'Locked Today'
                    : smartClosing?.isAutoLockReady
                      ? 'Smart Auto-Locked (+30m)'
                      : 'Auto-Locked (Fallback Time)'
                  : smartClosing?.closingDetected
                    ? `Closing · Auto-Lock in ${smartClosing.minutesRemaining}m`
                    : 'Open Today'}
              </span>
              {totalOwnerMismatchCount > 0 && (
                <span className="rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {totalOwnerMismatchCount} mismatch{totalOwnerMismatchCount === 1 ? '' : 'es'}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Auto-locks <strong>{SMART_CLOSING_DELAY_MINUTES} min</strong> after half of present staff punch out
              {' '}(fallback: <strong>{formatTime12Hr(closeTime)}</strong>).
              {isOwner && onUpdateCloseTime && (
                <button
                  type="button"
                  onClick={() => {
                    setCloseTimeDraft(closeTime);
                    setShowTimeEditor((v) => !v);
                  }}
                  className="ml-1.5 font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  {showTimeEditor ? 'Close' : 'Change Fallback'}
                </button>
              )}
            </p>
            {smartClosing && smartClosing.presentCount > 0 && !isTodayLocked && (
              <div
                className={`mt-1.5 inline-flex flex-wrap items-center gap-1.5 rounded-lg px-2 py-1 text-[10px] font-semibold ${
                  smartClosing.closingDetected
                    ? 'border border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Clock className="h-3 w-3 shrink-0" />
                {smartClosing.closingDetected ? (
                  <span>
                    Shop Closing Detected ({smartClosing.punchedOutCount}/{smartClosing.presentCount} present punched out at{' '}
                    {formatTime12Hr(smartClosing.triggeredAtHHMM || undefined)}) · Auto-Lock at{' '}
                    <strong>{formatTime12Hr(smartClosing.autoLockAtHHMM || undefined)}</strong>
                    {smartClosing.minutesRemaining > 0
                      ? ` (${smartClosing.minutesRemaining} min left)`
                      : ''}
                  </span>
                ) : (
                  <span>
                    Punch-Out Watch: {smartClosing.punchedOutCount}/{smartClosing.presentCount} present punched out (needs{' '}
                    {smartClosing.threshold} to start 30-min Auto-Lock)
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {canLockData ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="date"
              aria-label="Date to lock"
              value={lockDateInput}
              max={todayKey}
              onChange={(e) => setLockDateInput(e.target.value)}
              className="min-h-[36px] rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 font-mono-num text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="button"
              disabled={busyKey === 'lock'}
              onClick={async () => {
                setBusyKey('lock');
                try {
                  await onLockDate(lockDateInput || todayKey);
                } finally {
                  setBusyKey('');
                }
              }}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white shadow-xs transition-colors disabled:opacity-50 ${
                isSelectedLockDateLocked
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
              <span>
                {busyKey === 'lock'
                  ? 'Locking…'
                  : isSelectedLockDateLocked
                    ? 'Confirm Lock Again'
                    : lockDateInput === todayKey
                      ? 'Lock Today’s Data'
                      : 'Lock Selected Date'}
              </span>
            </button>
          </div>
        ) : (
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
            Data Lock Permission: Owner / Authorized Manager only
          </span>
        )}
      </div>

      {/* Owner Shop Close Time Editor */}
      {showTimeEditor && isOwner && onUpdateCloseTime && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs dark:border-indigo-900 dark:bg-indigo-950/40">
          <span className="font-medium text-indigo-950 dark:text-indigo-200">
            Daily auto-lock time at shop close:
          </span>
          <div className="flex items-center gap-2">
            <input
              type="time"
              value={closeTimeDraft}
              onChange={(e) => setCloseTimeDraft(e.target.value)}
              className="min-h-[34px] rounded-lg border border-indigo-200 bg-white px-2.5 py-1 font-mono-num text-xs font-bold text-slate-900 dark:border-indigo-800 dark:bg-slate-900 dark:text-white"
            />
            <button
              type="button"
              disabled={busyKey === 'closeTime'}
              onClick={async () => {
                setBusyKey('closeTime');
                try {
                  await onUpdateCloseTime(closeTimeDraft);
                  setShowTimeEditor(false);
                } finally {
                  setBusyKey('');
                }
              }}
              className="min-h-[34px] rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Save
            </button>
          </div>
        </div>
      )}

      {/* Owner Mismatch & Staff Review Resolution Panel */}
      {allStaffMismatches.length > 0 && (
        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Staff Data Mismatch &amp; Review Resolution (resolving unlocks the staff account)
            </span>
          </div>

          {allStaffMismatches.map(({ account, mismatches, pendingReviews }) => (
            <div
              key={account.id}
              className="rounded-xl border border-red-200 bg-red-50/60 p-2.5 dark:border-red-900/60 dark:bg-red-950/30"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onSelectStaff?.(account.id, {
                      dateKey: mismatches[0]?.dateKey,
                      ymKey: mismatches[0]?.ymKey,
                    })
                  }
                  className="text-left text-xs font-bold text-slate-900 hover:text-indigo-600 hover:underline dark:text-white dark:hover:text-indigo-400"
                >
                  {account.name}{' '}
                  <span className="font-normal text-red-600 dark:text-red-400">
                    (System Locked · {mismatches.length} mismatch{mismatches.length === 1 ? '' : 'es'})
                  </span>
                </button>
                <div className="flex flex-wrap items-center gap-1.5">
                  {onSelectStaff && (
                    <button
                      type="button"
                      onClick={() =>
                        onSelectStaff(account.id, {
                          dateKey: mismatches[0]?.dateKey,
                          ymKey: mismatches[0]?.ymKey,
                        })
                      }
                      className="touch-manipulation inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-950"
                    >
                      <CalendarDays className="h-3 w-3 shrink-0" />
                      <span>Calendar</span>
                      <ChevronRight className="h-3 w-3 shrink-0" />
                    </button>
                  )}
                  {account.ph && (
                    <a
                      href={`tel:${account.ph}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Phone className="h-3 w-3" />
                      {account.ph}
                    </a>
                  )}
                </div>
              </div>

              <div className="mt-2 space-y-1.5">
                {mismatches.map((m) => {
                  const dateTarget = m.dateKey || `${m.ymKey}-01`;
                  const matchingReq = pendingReviews.find(
                    (r) =>
                      r.fromDate === dateTarget &&
                      ((m.kind === 'advance' && r.requestedStatus === 'ADV') ||
                        (m.kind === 'payment' && r.requestedStatus === 'PAY') ||
                        (m.kind === 'salary' && r.requestedStatus === 'SAL') ||
                        (m.kind === 'attendance' &&
                          ['P', 'A', 'H', 'L', 'O'].includes(r.requestedStatus)))
                  );
                  const kAccept = `${account.id}_${m.id}_accept`;
                  const kKeep = `${account.id}_${m.id}_keep`;

                  return (
                    <div
                      key={m.id}
                      className="flex flex-col gap-2 rounded-lg border border-red-200/80 bg-white px-2.5 py-2 dark:border-red-900/50 dark:bg-slate-900"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 text-[11px]">
                          <div className="font-bold text-red-700 dark:text-red-300">
                            {m.title}
                          </div>
                          <div className="mt-0.5 text-slate-600 dark:text-slate-300">
                            Staff: <strong>{m.staffDisplay}</strong> · Yours:{' '}
                            <strong className="text-indigo-700 dark:text-indigo-300">
                              {m.ownerDisplay}
                            </strong>
                          </div>
                          {matchingReq && (
                            <div className="mt-0.5 font-medium text-amber-700 dark:text-amber-300">
                              Review Request
                              {matchingReq.reason ? `: "${matchingReq.reason}"` : ' submitted'}
                            </div>
                          )}
                        </div>

                        {onSelectStaff && (
                          <button
                            type="button"
                            onClick={() =>
                              onSelectStaff(account.id, {
                                dateKey: m.dateKey,
                                ymKey: m.ymKey,
                                openDaySheet: Boolean(m.dateKey),
                              })
                            }
                            className="touch-manipulation inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10.5px] font-bold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300"
                          >
                            <CalendarDays className="h-3 w-3 shrink-0" />
                            <span>Check</span>
                          </button>
                        )}
                      </div>

                      {onResolveMismatch && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyKey === kAccept || busyKey === kKeep}
                            onClick={async () => {
                              setBusyKey(kAccept);
                              try {
                                await onResolveMismatch(
                                  account,
                                  m,
                                  'accept_staff'
                                );
                              } finally {
                                setBusyKey('');
                              }
                            }}
                            className="min-h-[32px] rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {busyKey === kAccept
                              ? '…'
                              : `Accept Staff (${m.staffDisplay})`}
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === kAccept || busyKey === kKeep}
                            onClick={async () => {
                              setBusyKey(kKeep);
                              try {
                                await onResolveMismatch(
                                  account,
                                  m,
                                  'keep_owner'
                                );
                              } finally {
                                setBusyKey('');
                              }
                            }}
                            className="min-h-[32px] rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                          >
                            {busyKey === kKeep
                              ? '…'
                              : `Keep Mine (${m.ownerDisplay})`}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
      {/* Owner Side-by-Side Data Match Table (Shopkeeper Entry vs Staff Entry) */}
      {(() => {
        const nonOwnerStaff = staffAccounts.filter(
          (a) => a.roleLabel !== 'owner' && a.linkedUid !== shop.ownerUid
        );
        if (nonOwnerStaff.length === 0) return null;
        const activeCompareStaff =
          nonOwnerStaff.find((a) => a.id === compareStaffId) ||
          nonOwnerStaff.find((a) => a.id === currentAccount.id) ||
          nonOwnerStaff[0];
        const compareDate = lockDateInput || todayKey;
        const rows = buildComparisonRows(activeCompareStaff, compareDate);
        const allSame = rows.every((r) => r.isSame);

        return (
          <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setOwnerCompareOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                <ArrowLeftRight className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>
                  Data Match Check ({formatDisplayDate(compareDate)})
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                <span>{ownerCompareOpen ? 'Hide' : 'Compare'}</span>
                {ownerCompareOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </span>
            </button>

            {ownerCompareOpen && (
              <div className="mt-2 space-y-2">
                {nonOwnerStaff.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {nonOwnerStaff.map((st) => {
                      const active = st.id === activeCompareStaff.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setCompareStaffId(st.id)}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
                            active
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {st.name}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="overflow-hidden rounded-xl border border-slate-200 text-[11px] dark:border-slate-800">
                  <div className="grid grid-cols-12 items-center bg-slate-100 px-2.5 py-1.5 font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <span className="col-span-4 truncate">
                      {activeCompareStaff.name}
                    </span>
                    <span className="col-span-4 text-indigo-700 dark:text-indigo-300">
                      Shopkeeper
                    </span>
                    <span className="col-span-4 flex items-center justify-between text-emerald-700 dark:text-emerald-300">
                      <span>Staff</span>
                      <span
                        className={`rounded px-1 py-0.5 text-[9px] ${
                          allSame
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : isSelectedLockDateLocked
                              ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {allSame
                          ? 'Matched'
                          : isSelectedLockDateLocked
                            ? 'Mismatch'
                            : 'Pending'}
                      </span>
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {rows.map((row) => {
                      const showRed = isSelectedLockDateLocked && !row.isSame;
                      const showAmber = !isSelectedLockDateLocked && !row.isSame;
                      return (
                        <div
                          key={row.label}
                          className={`grid grid-cols-12 items-center px-2.5 py-1.5 ${
                            showRed
                              ? 'bg-red-50/85 dark:bg-red-950/35'
                              : showAmber
                                ? 'bg-amber-50/60 dark:bg-amber-950/20'
                                : 'bg-white dark:bg-slate-900'
                          }`}
                        >
                          <span className="col-span-4 pr-1 font-semibold text-slate-700 dark:text-slate-200">
                            {row.label}
                          </span>
                          <span className="col-span-4 pr-1 font-mono-num font-bold text-indigo-700 dark:text-indigo-300">
                            {row.ownerDisplay}
                          </span>
                          <span
                            className={`col-span-4 flex items-center justify-between gap-1 font-mono-num font-bold ${
                              showRed
                                ? 'text-red-700 dark:text-red-300'
                                : row.isSame
                                  ? 'text-emerald-700 dark:text-emerald-300'
                                  : 'text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            <span className="truncate">{row.staffDisplay}</span>
                            <span className="shrink-0 text-[10px]">
                              {row.isSame
                                ? '✓'
                                : isSelectedLockDateLocked
                                  ? '✕'
                                  : '•'}
                            </span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}
    </section>
  );
};
