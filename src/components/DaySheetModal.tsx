import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarOff,
  Check,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  Phone,
  Send,
  Sun,
  XCircle,
} from 'lucide-react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  Account,
  AttendanceStatus,
  DataMismatchItem,
  ShopRequestDoc,
  ShopRole,
} from '../types';
import {
  STATUS_META,
  composeMoneyNote,
  formatDisplayDate,
  getEffectiveStatus,
  getHolidayName,
  getMoneyNotesForDateByType,
  getMoneySumForDate,
  parseMoneyNote,
} from '../utils/hazri';

interface DaySheetModalProps {
  dateKey: string | null;
  initialMoneyField?: 'adv' | 'pay' | 'ta' | 'comm' | null;
  account: Account;
  cloudRole?: ShopRole | null;
  canMarkAttendance?: boolean;
  canManageMoney?: boolean;
  daySelfRequest?: ShopRequestDoc;
  isDateLocked?: boolean;
  isStaffSystemLocked?: boolean;
  dateMismatches?: DataMismatchItem[];
  ownerPhone?: string;
  onSendMismatchReview?: (
    mismatch: DataMismatchItem,
    note: string
  ) => Promise<void>;
  onClose: () => void;
  onSaveStatus: (
    dateKey: string,
    status: AttendanceStatus,
    note: string,
    advance: number,
    payment: number,
    advNote?: string,
    payNote?: string,
    dailyTa?: number,
    dailyTaNote?: string,
    dailyComm?: number,
    dailySales?: number,
    dailyCommNote?: string
  ) => void;
  onSaveNoteAndMoneyOnly: (
    dateKey: string,
    note: string,
    advance: number,
    payment: number,
    advNote?: string,
    payNote?: string,
    dailyTa?: number,
    dailyTaNote?: string,
    dailyComm?: number,
    dailySales?: number,
    dailyCommNote?: string
  ) => void;
  onClearMoney: (dateKey: string) => void;
  onClearStatus: (dateKey: string) => void;
}

interface StatusButtonConfig {
  code: Exclude<AttendanceStatus, ''>;
  label: string;
  activeBg: string;
  inactiveClasses: string;
  badgeClasses: string;
  ringColor: string;
  colSpan?: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const STATUS_BUTTONS: StatusButtonConfig[] = [
  {
    code: 'P',
    label: 'Present',
    activeBg: 'bg-emerald-600 shadow-[0_12px_26px_-8px_rgba(5,150,105,0.58)]',
    inactiveClasses:
      'border-white/90 bg-white/94 text-emerald-800 hover:bg-white shadow-[0_12px_28px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl',
    badgeClasses: 'bg-emerald-100 text-emerald-800',
    ringColor: 'ring-emerald-300/60',
    Icon: CheckCircle2,
  },
  {
    code: 'A',
    label: 'Absent',
    activeBg: 'bg-rose-600 shadow-[0_12px_26px_-8px_rgba(225,29,72,0.58)]',
    inactiveClasses:
      'border-white/90 bg-white/94 text-rose-700 hover:bg-white shadow-[0_12px_28px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl',
    badgeClasses: 'bg-rose-100 text-rose-800',
    ringColor: 'ring-rose-300/60',
    Icon: XCircle,
  },
  {
    code: 'L',
    label: 'Leave',
    activeBg: 'bg-amber-600 shadow-[0_12px_26px_-8px_rgba(217,119,6,0.58)]',
    inactiveClasses:
      'border-white/90 bg-white/94 text-amber-800 hover:bg-white shadow-[0_12px_28px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl',
    badgeClasses: 'bg-amber-100 text-amber-800',
    ringColor: 'ring-amber-300/60',
    Icon: CalendarOff,
  },
  {
    code: 'H',
    label: 'Half Day',
    activeBg: 'bg-violet-600 shadow-[0_12px_26px_-8px_rgba(124,58,237,0.58)]',
    inactiveClasses:
      'border-white/90 bg-white/94 text-violet-800 hover:bg-white shadow-[0_12px_28px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl',
    badgeClasses: 'bg-violet-100 text-violet-800',
    ringColor: 'ring-violet-300/60',
    Icon: Clock,
  },
  {
    code: 'O',
    label: 'Holiday',
    activeBg: 'bg-slate-700 shadow-[0_12px_26px_-8px_rgba(51,65,85,0.55)]',
    inactiveClasses:
      'border-white/90 bg-white/94 text-slate-800 hover:bg-white shadow-[0_12px_28px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl',
    badgeClasses: 'bg-slate-200 text-slate-800',
    ringColor: 'ring-slate-300/60',
    colSpan: 'col-span-2',
    Icon: Sun,
  },
];

const STATUS_BUTTON_MAP = Object.fromEntries(
  STATUS_BUTTONS.map((btn) => [btn.code, btn])
) as Record<Exclude<AttendanceStatus, ''>, StatusButtonConfig>;

export const DaySheetModal: React.FC<DaySheetModalProps> = ({
  dateKey,
  initialMoneyField = null,
  account,
  cloudRole,
  canMarkAttendance,
  canManageMoney,
  daySelfRequest,
  isDateLocked = false,
  isStaffSystemLocked = false,
  dateMismatches = [],
  ownerPhone,
  onSendMismatchReview,
  onClose,
  onSaveStatus,
  onSaveNoteAndMoneyOnly,
  onClearMoney,
  onClearStatus,
}) => {
  const [advFrom, setAdvFrom] = useState('');
  const [advReason, setAdvReason] = useState('');
  const [payFrom, setPayFrom] = useState('');
  const [payReason, setPayReason] = useState('');
  const [dailyTa, setDailyTa] = useState('');
  const [dailyTaNote, setDailyTaNote] = useState('');
  const [dailyComm, setDailyComm] = useState('');
  const [dailySales, setDailySales] = useState('');
  const [dailyCommNote, setDailyCommNote] = useState('');
  const [commRateInput, setCommRateInput] = useState('');
  const [activeMoneyField, setActiveMoneyField] = useState<
    'adv' | 'pay' | 'ta' | 'comm' | null
  >(null);
  const [advance, setAdvance] = useState('');
  const [payment, setPayment] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<AttendanceStatus>('');
  const [reviewSentIds, setReviewSentIds] = useState<Record<string, boolean>>({});
  const saveTimerRef = useRef<number | null>(null);
  const onSaveStatusRef = useRef(onSaveStatus);
  onSaveStatusRef.current = onSaveStatus;

  const isStaffMode = cloudRole === 'staff';
  const staffBlocked = isStaffMode && (isDateLocked || isStaffSystemLocked);
  const allowAttendance = isStaffMode
    ? !staffBlocked
    : (canMarkAttendance ?? true);
  const allowMoney = isStaffMode
    ? !staffBlocked
    : (canManageMoney ?? true);

  const clearPendingTimer = () => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
  };

  useEffect(() => {
    clearPendingTimer();
    if (!dateKey) {
      setSelectedStatus('');
      return;
    }
    const dw = new Date(`${dateKey}T00:00:00`).getDay();
    const initialStatus = isStaffMode
      ? account.selfDays?.[dateKey]?.s || getEffectiveStatus(account, dateKey, dw)
      : getEffectiveStatus(account, dateKey, dw);
    setSelectedStatus(initialStatus);

    const adv = getMoneySumForDate(account, dateKey, 'adv');
    const pay = getMoneySumForDate(account, dateKey, 'pay');
    setAdvance(adv ? String(adv) : '');
    setPayment(pay ? String(pay) : '');

    const rawAdvNote = getMoneyNotesForDateByType(account, dateKey, 'adv');
    const rawPayNote = getMoneyNotesForDateByType(account, dateKey, 'pay');
    const parsedAdv = parseMoneyNote(rawAdvNote);
    const parsedPay = parseMoneyNote(rawPayNote);

    setAdvFrom(parsedAdv.takenFrom);
    setAdvReason(parsedAdv.reason);
    setPayFrom(parsedPay.takenFrom);
    setPayReason(parsedPay.reason);

    const existingDayObj = isStaffMode
      ? account.selfDays?.[dateKey] || account.days[dateKey]
      : account.days[dateKey];
    const existingTa = Math.max(0, Math.round(Number(existingDayObj?.ta) || 0));
    setDailyTa(existingTa > 0 ? String(existingTa) : '');
    setDailyTaNote((existingDayObj?.taNote || '').trim());
    const existingComm = Math.max(
      0,
      Math.round((Number(existingDayObj?.comm) || 0) * 100) / 100
    );
    const existingSales = Math.max(
      0,
      Math.round((Number(existingDayObj?.sales) || 0) * 100) / 100
    );
    setDailyComm(existingComm > 0 ? String(existingComm) : '');
    setDailySales(existingSales > 0 ? String(existingSales) : '');
    setDailyCommNote((existingDayObj?.commNote || '').trim());
    const savedStaffRate =
      account.commissionEnabled && (account.commissionRate || 0) > 0
        ? account.commissionRate || 0
        : 0;
    if (existingSales > 0 && existingComm > 0) {
      const inferredRate =
        Math.round(((existingComm * 100) / existingSales) * 100) / 100;
      setCommRateInput(inferredRate > 0 && inferredRate <= 100 ? String(inferredRate) : savedStaffRate > 0 ? String(savedStaffRate) : '');
    } else {
      setCommRateInput(savedStaffRate > 0 ? String(savedStaffRate) : '');
    }
    setActiveMoneyField(initialMoneyField || null);

    return () => clearPendingTimer();
    // Only reset when the opened date or account changes — never cancel a pending save on background re-renders
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateKey, account.id, isStaffMode, initialMoneyField]);

  const dw = dateKey ? new Date(`${dateKey}T00:00:00`).getDay() : 0;
  const officialEntry = dateKey ? account.days[dateKey] : undefined;
  const selfEntry = dateKey ? account.selfDays?.[dateKey] : undefined;
  const holidayName = dateKey
    ? getHolidayName(dateKey) || (dw === 0 ? 'Sunday' : '')
    : '';

  const inTime =
    selfEntry?.inTime || daySelfRequest?.inTime || officialEntry?.inTime || '';
  const outTime =
    selfEntry?.outTime ||
    daySelfRequest?.outTime ||
    officialEntry?.outTime ||
    '';
  const gps =
    selfEntry?.gps || daySelfRequest?.gps || officialEntry?.gps || '';
  const selfie = daySelfRequest?.selfie || '';
  const showSelfBanner = Boolean(selfEntry?.s || daySelfRequest || inTime || gps);

  const parseAmt = (raw: string): number => {
    const cleaned = raw
      .replace(/[\u0966-\u096F]/g, (ch) => String(ch.charCodeAt(0) - 0x0966))
      .replace(/[₹,\s]/g, '')
      .trim();
    const n = Number(cleaned);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  const advVal = parseAmt(advance);
  const payVal = parseAmt(payment);
  const taVal = Math.round(parseAmt(dailyTa));
  const cleanTaNote = dailyTaNote.trim();
  const commVal = Math.round(parseAmt(dailyComm) * 100) / 100;
  const salesVal = Math.round(parseAmt(dailySales) * 100) / 100;
  const commRateVal = Math.min(100, Math.round(parseAmt(commRateInput) * 100) / 100);
  const cleanCommNote = dailyCommNote.trim();
  const composedAdvNote = composeMoneyNote(advFrom, advReason);
  const composedPayNote = composeMoneyNote(payFrom, payReason);
  const composedNote = composedAdvNote || composedPayNote;
  const defaultTripTa =
    account.taMode === 'per_day' && (account.taAmount || 0) > 0
      ? Math.round(account.taAmount || 0)
      : 0;
  const quickTaAmounts = Array.from(
    new Set(
      [defaultTripTa, 100, 200, 300, 500].filter((n) => n > 0)
    )
  ).slice(0, 4);
  const defaultStaffCommRate =
    account.commissionEnabled && (account.commissionRate || 0) > 0
      ? Math.min(100, Math.round((account.commissionRate || 0) * 100) / 100)
      : 0;
  const quickCommRates = Array.from(
    new Set([defaultStaffCommRate, 1, 2, 2.5, 3, 5].filter((n) => n > 0))
  ).slice(0, 5);

  const handleSalesInputChange = (raw: string) => {
    setDailySales(raw);
    const s = Math.round(parseAmt(raw) * 100) / 100;
    const r = Math.min(100, Math.round(parseAmt(commRateInput) * 100) / 100);
    if (s > 0 && r > 0) {
      const calc = Math.round(((s * r) / 100) * 100) / 100;
      setDailyComm(calc > 0 ? String(calc) : '');
    } else if (s === 0 && r > 0) {
      setDailyComm('');
    }
  };

  const handleCommRateChange = (raw: string) => {
    setCommRateInput(raw);
    const r = Math.min(100, Math.round(parseAmt(raw) * 100) / 100);
    const s = Math.round(parseAmt(dailySales) * 100) / 100;
    if (s > 0 && r > 0) {
      const calc = Math.round(((s * r) / 100) * 100) / 100;
      setDailyComm(calc > 0 ? String(calc) : '');
    }
  };

  const footerBtnCount =
    1 + (allowMoney ? 1 : 0) + (allowAttendance ? 1 : 0);
  const footerGridClass =
    footerBtnCount === 3
      ? 'grid-cols-3'
      : footerBtnCount === 2
        ? 'grid-cols-2'
        : 'grid-cols-1';

  const handleSelectStatus = (code: Exclude<AttendanceStatus, ''>) => {
    if (!dateKey) return;
    clearPendingTimer();
    setSelectedStatus(code);

    const nextAdv = allowMoney ? advVal : 0;
    const nextPay = allowMoney ? payVal : 0;
    const nextAdvNote = allowMoney ? composedAdvNote : '';
    const nextPayNote = allowMoney ? composedPayNote : '';
    const nextTa = allowMoney ? taVal : undefined;
    const nextTaNote = allowMoney ? cleanTaNote : undefined;
    const nextComm = allowMoney ? commVal : undefined;
    const nextSales = allowMoney ? salesVal : undefined;
    const nextCommNote = allowMoney ? cleanCommNote : undefined;

    // Brief spring-settle delay so smooth visual feedback completes before saving & closing
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      onSaveStatusRef.current(
        dateKey,
        code,
        '',
        nextAdv,
        nextPay,
        nextAdvNote,
        nextPayNote,
        nextTa,
        nextTaNote,
        nextComm,
        nextSales,
        nextCommNote
      );
    }, 220);
  };

  const handleCloseSheet = () => {
    clearPendingTimer();
    onClose();
  };

  const activeStatusBadge = selectedStatus
    ? STATUS_BUTTON_MAP[selectedStatus]
    : null;

  return (
    <AnimatePresence>
      {dateKey && (
        <motion.div
          key="day-sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-slate-950/28 px-4 py-6 backdrop-blur-[6px] pt-safe pb-safe"
          onClick={handleCloseSheet}
        >
          <motion.div
            key={`day-sheet-${dateKey}`}
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="my-auto flex w-full max-w-[390px] flex-col items-center gap-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Floating Circular Back + Date Pill Header */}
            <div className="flex w-full items-center gap-2.5">
              <button
                type="button"
                onClick={handleCloseSheet}
                aria-label="Back"
                className="touch-manipulation flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/85 bg-white/92 text-slate-900 shadow-[0_14px_32px_-12px_rgba(15,23,42,0.28)] backdrop-blur-2xl transition-transform active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="flex min-h-[44px] min-w-0 flex-1 flex-wrap items-center justify-center gap-2 rounded-full border border-white/85 bg-white/92 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
                <h3 className="font-mono-num text-[14px] font-bold text-slate-900">
                  {formatDisplayDate(dateKey)}
                </h3>
                {selectedStatus && activeStatusBadge && (
                  <motion.span
                    key={selectedStatus}
                    initial={{ opacity: 0, y: -4, scale: 0.92 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${activeStatusBadge.badgeClasses}`}
                  >
                    <activeStatusBadge.Icon className="h-3 w-3 shrink-0" />
                    <span>{STATUS_META[selectedStatus].label}</span>
                  </motion.span>
                )}
                {selectedStatus === 'O' && holidayName && (
                  <span className="text-[11px] font-semibold text-slate-500">
                    · {holidayName}
                  </span>
                )}
                {taVal > 0 && (
                  <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 font-mono-num text-[10.5px] font-bold text-amber-800">
                    TA ₹{taVal}
                  </span>
                )}
                {commVal > 0 && (
                  <span className="inline-flex items-center rounded-full bg-teal-100 px-2 py-0.5 font-mono-num text-[10.5px] font-bold text-teal-800">
                    Comm ₹{commVal}
                  </span>
                )}
              </div>
            </div>

            {/* Self-attendance & Punch metadata banner */}
            {showSelfBanner && (
              <div className="flex w-full items-start gap-3 rounded-[24px] border border-emerald-200/90 bg-white/94 px-4 py-3 text-xs text-emerald-950 shadow-[0_14px_32px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                {selfie && (
                  <img
                    src={selfie}
                    alt="Selfie punch"
                    referrerPolicy="no-referrer"
                    className="h-12 w-12 shrink-0 rounded-full border-2 border-emerald-200 object-cover"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  {(selfEntry?.s || daySelfRequest) && (
                    <div>
                      <strong>Staff Self Entry:</strong>{' '}
                      {(() => {
                        const code =
                          selfEntry?.s || daySelfRequest?.requestedStatus || 'P';
                        if (code === 'ADV') return 'Advance';
                        if (code === 'PAY') return 'Payment';
                        if (code === 'SAL') return 'Salary';
                        return STATUS_META[code]?.label || code;
                      })()}
                      {selfEntry?.n || daySelfRequest?.reason
                        ? ` — ${selfEntry?.n || daySelfRequest?.reason}`
                        : ''}
                    </div>
                  )}
                  {(inTime || outTime) && (
                    <div className="space-y-0.5 font-mono-num text-[11px] text-emerald-800">
                      <div className="flex flex-wrap items-center gap-2">
                        <Clock className="h-3 w-3 shrink-0" />
                        <span>
                          {selfEntry?.inTime || selfEntry?.outTime ? 'Staff Punch: ' : ''}
                          {inTime ? `In ${inTime}` : ''}
                          {outTime ? `${inTime ? ' · ' : ''}Out ${outTime}` : ''}
                        </span>
                      </div>
                      {!isStaffMode &&
                        (officialEntry?.inTime || officialEntry?.outTime) &&
                        (officialEntry?.inTime !== inTime ||
                          officialEntry?.outTime !== outTime) && (
                          <div className="flex flex-wrap items-center gap-2 text-slate-600">
                            <Clock className="h-3 w-3 shrink-0" />
                            <span>
                              Shopkeeper Marked:{' '}
                              {officialEntry?.inTime ? `In ${officialEntry.inTime}` : ''}
                              {officialEntry?.outTime
                                ? `${officialEntry?.inTime ? ' · ' : ''}Out ${officialEntry.outTime}`
                                : ''}
                            </span>
                          </div>
                        )}
                    </div>
                  )}
                  {gps && (
                    <div className="flex items-center gap-1 font-mono-num text-[11px] text-emerald-800">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span className="truncate">{gps}</span>
                    </div>
                  )}
                  {!isStaffMode && !officialEntry?.s && allowAttendance && (
                    <div className="text-[11px] text-emerald-700">
                      Tap a status below to confirm as official attendance.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Mismatch Alert inside DaySheet (Staff & Owner) */}
            {dateMismatches.length > 0 && (
              <div className="w-full space-y-2 rounded-[24px] border-2 border-rose-400 bg-white/96 p-3.5 text-xs shadow-[0_14px_32px_-12px_rgba(225,29,72,0.28)] backdrop-blur-2xl">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-rose-700">
                    Data Mismatch on This Date
                  </span>
                  {isStaffMode && ownerPhone && (
                    <a
                      href={`tel:${ownerPhone}`}
                      className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-bold text-white"
                    >
                      <Phone className="h-3 w-3" />
                      Call
                    </a>
                  )}
                </div>
                {dateMismatches.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-rose-50/90 px-3 py-2"
                  >
                    <div className="text-[11px]">
                      <div className="font-bold text-rose-700">{m.title}</div>
                      <div className="text-slate-600">
                        Staff: <strong>{m.staffDisplay}</strong> · Owner:{' '}
                        <strong className="text-rose-700">{m.ownerDisplay}</strong>
                      </div>
                    </div>
                    {isStaffMode && onSendMismatchReview && (
                      <button
                        type="button"
                        disabled={Boolean(reviewSentIds[m.id])}
                        onClick={async () => {
                          await onSendMismatchReview(
                            m,
                            composedNote || 'Please review and correct this date entry'
                          );
                          setReviewSentIds((prev) => ({ ...prev, [m.id]: true }));
                        }}
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-bold text-white disabled:bg-amber-600"
                      >
                        <Send className="h-3 w-3" />
                        <span>
                          {reviewSentIds[m.id] ? 'Review Sent' : 'Send Review'}
                        </span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {isStaffMode && staffBlocked && (
              <div className="flex w-full items-start gap-2 rounded-[22px] border border-rose-200 bg-white/94 px-3.5 py-2.5 text-[11.5px] font-medium text-rose-800 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  {isStaffSystemLocked
                    ? 'Entries are locked due to a data mismatch. New entries will unlock once resolved by the owner.'
                    : 'This date is locked. Only the owner or an authorized manager can edit it.'}
                </span>
              </div>
            )}

            {isStaffMode && !staffBlocked && (
              <div className="w-full rounded-[22px] border border-white/90 bg-white/90 px-4 py-2 text-center text-[11px] font-medium text-slate-700 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur-2xl">
                Open date — save your <strong className="text-slate-900">Attendance, Advance &amp; Payment</strong>.
              </div>
            )}

            {!isStaffMode && isDateLocked && (
              <div className="flex w-full items-start gap-2 rounded-[22px] border border-amber-200 bg-white/94 px-3.5 py-2.5 text-[11.5px] font-medium text-amber-900 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  This date is Data Locked. Any changes here that differ from staff records will show a mismatch alert.
                </span>
              </div>
            )}

            {!isStaffMode && !allowAttendance && (
              <div className="w-full rounded-[22px] border border-amber-200 bg-white/94 px-3.5 py-2.5 text-xs font-medium text-amber-800 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                Attendance editing is disabled for your Manager role — only the Owner or an authorized Manager can update attendance.
              </div>
            )}

            {/* Animated Floating Pill Status Buttons */}
            {allowAttendance && (
              <LayoutGroup id={`day-status-${dateKey}`}>
                <div
                  role="radiogroup"
                  aria-label="Select attendance status"
                  className="grid w-full grid-cols-2 gap-2"
                >
                  {STATUS_BUTTONS.map((btn) => {
                    const isSelected = selectedStatus === btn.code;
                    const StatusIcon = btn.Icon;

                    return (
                      <motion.button
                        key={btn.code}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        whileHover={{ scale: 1.015 }}
                        whileTap={{ scale: 0.96 }}
                        animate={{ scale: isSelected ? 1.02 : 1 }}
                        transition={{
                          type: 'spring',
                          stiffness: 460,
                          damping: 28,
                        }}
                        onClick={() => handleSelectStatus(btn.code)}
                        className={`relative flex min-h-[48px] items-center justify-center gap-2 overflow-hidden rounded-full border px-4 py-2.5 text-[13.5px] font-bold transition-colors ${
                          btn.colSpan || ''
                        } ${
                          isSelected
                            ? `border-transparent text-white ring-2 ${btn.ringColor}`
                            : btn.inactiveClasses
                        }`}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId="day-status-active-bg"
                            transition={{
                              type: 'spring',
                              stiffness: 440,
                              damping: 32,
                            }}
                            className={`absolute inset-0 rounded-full ${btn.activeBg}`}
                          />
                        )}

                        <span className="relative z-10 flex items-center gap-2">
                          <motion.span
                            animate={{ scale: isSelected ? 1.12 : 1 }}
                            transition={{
                              type: 'spring',
                              stiffness: 500,
                              damping: 26,
                            }}
                            className="flex items-center justify-center"
                          >
                            <StatusIcon className="h-4 w-4 shrink-0" />
                          </motion.span>
                          <span>{btn.label}</span>
                        </span>

                        {isSelected && (
                          <motion.span
                            key={`check-${btn.code}`}
                            initial={{ opacity: 0, scale: 0.5 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{
                              type: 'spring',
                              stiffness: 520,
                              damping: 24,
                            }}
                            className="relative z-10 ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-white/25 text-white"
                          >
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                          </motion.span>
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              </LayoutGroup>
            )}

            {/* Floating Frosted Advance, Payment, Trip TA & Sales Commission Pill Inputs */}
            {allowMoney && (
              <div className="w-full space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <label
                    onClick={() => setActiveMoneyField('adv')}
                    className={`flex min-h-[54px] cursor-pointer flex-col justify-center rounded-full border bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-all ${
                      activeMoneyField === 'adv'
                        ? 'border-[#ff2b7a] ring-2 ring-[#ff2b7a]/25'
                        : 'border-white/90'
                    }`}
                  >
                    <span
                      className={`truncate text-[10px] font-semibold leading-tight ${
                        activeMoneyField === 'adv'
                          ? 'text-[#ff2b7a]'
                          : 'text-slate-500'
                      }`}
                    >
                      Advance (₹)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={advance}
                      onFocus={() => setActiveMoneyField('adv')}
                      onClick={() => setActiveMoneyField('adv')}
                      onChange={(e) => {
                        setAdvance(e.target.value);
                        setActiveMoneyField('adv');
                      }}
                      placeholder="0"
                      className="w-full bg-transparent font-mono-num text-[14px] font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                  </label>

                  <label
                    onClick={() => setActiveMoneyField('pay')}
                    className={`flex min-h-[54px] cursor-pointer flex-col justify-center rounded-full border bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-all ${
                      activeMoneyField === 'pay'
                        ? 'border-emerald-500 ring-2 ring-emerald-400/25'
                        : 'border-white/90'
                    }`}
                  >
                    <span
                      className={`truncate text-[10px] font-semibold leading-tight ${
                        activeMoneyField === 'pay'
                          ? 'text-emerald-600'
                          : 'text-slate-500'
                      }`}
                    >
                      Payment (₹)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={payment}
                      onFocus={() => setActiveMoneyField('pay')}
                      onClick={() => setActiveMoneyField('pay')}
                      onChange={(e) => {
                        setPayment(e.target.value);
                        setActiveMoneyField('pay');
                      }}
                      placeholder="0"
                      className="w-full bg-transparent font-mono-num text-[14px] font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                  </label>

                  <label
                    onClick={() => setActiveMoneyField('ta')}
                    className={`flex min-h-[54px] cursor-pointer flex-col justify-center rounded-full border bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-all ${
                      activeMoneyField === 'ta'
                        ? 'border-amber-500 ring-2 ring-amber-400/25'
                        : taVal > 0
                          ? 'border-amber-300/90'
                          : 'border-white/90'
                    }`}
                  >
                    <span
                      className={`truncate text-[10px] font-semibold leading-tight ${
                        activeMoneyField === 'ta' || taVal > 0
                          ? 'text-amber-600'
                          : 'text-slate-500'
                      }`}
                    >
                      TA / Trip (₹)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={dailyTa}
                      onFocus={() => setActiveMoneyField('ta')}
                      onClick={() => setActiveMoneyField('ta')}
                      onChange={(e) => {
                        setDailyTa(e.target.value);
                        setActiveMoneyField('ta');
                      }}
                      placeholder="0"
                      className="w-full bg-transparent font-mono-num text-[14px] font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                  </label>

                  <label
                    onClick={() => setActiveMoneyField('comm')}
                    className={`flex min-h-[54px] cursor-pointer flex-col justify-center rounded-full border bg-white/94 px-4 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl transition-all ${
                      activeMoneyField === 'comm'
                        ? 'border-teal-500 ring-2 ring-teal-400/25'
                        : commVal > 0
                          ? 'border-teal-300/90'
                          : 'border-white/90'
                    }`}
                  >
                    <span
                      className={`truncate text-[10px] font-semibold leading-tight ${
                        activeMoneyField === 'comm' || commVal > 0
                          ? 'text-teal-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {defaultStaffCommRate > 0
                        ? `Comm · ${defaultStaffCommRate}% (₹)`
                        : 'Commission (₹)'}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={dailyComm}
                      onFocus={() => setActiveMoneyField('comm')}
                      onClick={() => setActiveMoneyField('comm')}
                      onChange={(e) => {
                        setDailyComm(e.target.value);
                        setActiveMoneyField('comm');
                      }}
                      placeholder="0"
                      className="w-full bg-transparent font-mono-num text-[14px] font-bold text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                  </label>
                </div>

                {/* Contextual detail pills */}
                <AnimatePresence initial={false} mode="wait">
                  {activeMoneyField === 'adv' && (
                    <motion.div
                      key="adv-details"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.14 }}
                      className="grid grid-cols-2 gap-2"
                    >
                      <label className="flex min-h-[50px] flex-col justify-center rounded-full border border-rose-200/90 bg-white/95 px-4 py-1 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                        <span className="text-[10px] font-semibold text-rose-600">
                          Received From
                        </span>
                        <input
                          type="text"
                          value={advFrom}
                          onChange={(e) => setAdvFrom(e.target.value)}
                          placeholder="e.g. Ram Bhaiya"
                          className="w-full bg-transparent text-[13px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                        />
                      </label>
                      <label className="flex min-h-[50px] flex-col justify-center rounded-full border border-rose-200/90 bg-white/95 px-4 py-1 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                        <span className="text-[10px] font-semibold text-rose-600">
                          Reason / Note
                        </span>
                        <input
                          type="text"
                          value={advReason}
                          onChange={(e) => setAdvReason(e.target.value)}
                          placeholder="e.g. Rent, Travel"
                          className="w-full bg-transparent text-[13px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                        />
                      </label>
                    </motion.div>
                  )}

                  {activeMoneyField === 'pay' && (
                    <motion.div
                      key="pay-details"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.14 }}
                      className="grid grid-cols-2 gap-2"
                    >
                      <label className="flex min-h-[50px] flex-col justify-center rounded-full border border-emerald-200/90 bg-white/95 px-4 py-1 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                        <span className="text-[10px] font-semibold text-emerald-700">
                          Received From
                        </span>
                        <input
                          type="text"
                          value={payFrom}
                          onChange={(e) => setPayFrom(e.target.value)}
                          placeholder="e.g. Ram Bhaiya"
                          className="w-full bg-transparent text-[13px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                        />
                      </label>
                      <label className="flex min-h-[50px] flex-col justify-center rounded-full border border-emerald-200/90 bg-white/95 px-4 py-1 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                        <span className="text-[10px] font-semibold text-emerald-700">
                          Mode / Note
                        </span>
                        <input
                          type="text"
                          value={payReason}
                          onChange={(e) => setPayReason(e.target.value)}
                          placeholder="e.g. UPI, Cash, Salary"
                          className="w-full bg-transparent text-[13px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                        />
                      </label>
                    </motion.div>
                  )}

                  {activeMoneyField === 'ta' && (
                    <motion.div
                      key="ta-details"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.14 }}
                      className="space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        {quickTaAmounts.map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => setDailyTa(String(amt))}
                            className={`touch-manipulation rounded-full border px-3 py-1 font-mono-num text-[11.5px] font-bold shadow-xs backdrop-blur-2xl transition-all active:scale-95 ${
                              taVal === amt
                                ? 'border-amber-500 bg-amber-500 text-white'
                                : 'border-amber-200/90 bg-white/95 text-amber-800 hover:bg-amber-50'
                            }`}
                          >
                            +₹{amt}
                            {defaultTripTa > 0 && amt === defaultTripTa
                              ? ' · Trip'
                              : ''}
                          </button>
                        ))}
                        {taVal > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setDailyTa('');
                              setDailyTaNote('');
                            }}
                            className="touch-manipulation rounded-full border border-slate-200 bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-slate-600"
                          >
                            Clear TA
                          </button>
                        )}
                      </div>
                      <label className="flex min-h-[48px] flex-col justify-center rounded-full border border-amber-200/90 bg-white/95 px-4 py-1 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                        <span className="text-[10px] font-semibold text-amber-700">
                          Trip / Route Note (Optional)
                        </span>
                        <input
                          type="text"
                          value={dailyTaNote}
                          onChange={(e) => setDailyTaNote(e.target.value)}
                          placeholder="e.g. Raipur trip, Outstation, Delivery bhatta"
                          className="w-full bg-transparent text-[13px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                        />
                      </label>
                    </motion.div>
                  )}

                  {activeMoneyField === 'comm' && (
                    <motion.div
                      key="comm-details"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.14 }}
                      className="space-y-1.5"
                    >
                      <div className="grid grid-cols-[1.5fr_1fr] gap-2">
                        <label className="flex min-h-[50px] flex-col justify-center rounded-full border border-teal-200/90 bg-white/95 px-4 py-1 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                          <span className="text-[10px] font-semibold text-teal-700">
                            Sales Value (₹ · Optional)
                          </span>
                          <input
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            value={dailySales}
                            onChange={(e) =>
                              handleSalesInputChange(e.target.value)
                            }
                            placeholder="e.g. 15000"
                            className="w-full bg-transparent font-mono-num text-[13.5px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                          />
                        </label>
                        <label className="flex min-h-[50px] flex-col justify-center rounded-full border border-teal-200/90 bg-white/95 px-4 py-1 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                          <span className="text-[10px] font-semibold text-teal-700">
                            Rate (%)
                          </span>
                          <input
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            value={commRateInput}
                            onChange={(e) =>
                              handleCommRateChange(e.target.value)
                            }
                            placeholder="e.g. 2"
                            className="w-full bg-transparent font-mono-num text-[13.5px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                          />
                        </label>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        {quickCommRates.map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => handleCommRateChange(String(rate))}
                            className={`touch-manipulation rounded-full border px-3 py-1 font-mono-num text-[11.5px] font-bold shadow-xs backdrop-blur-2xl transition-all active:scale-95 ${
                              commRateVal === rate
                                ? 'border-teal-600 bg-teal-600 text-white'
                                : 'border-teal-200/90 bg-white/95 text-teal-800 hover:bg-teal-50'
                            }`}
                          >
                            {rate}%
                            {defaultStaffCommRate > 0 &&
                            rate === defaultStaffCommRate
                              ? ' · Staff'
                              : ''}
                          </button>
                        ))}
                        {(commVal > 0 || salesVal > 0) && (
                          <button
                            type="button"
                            onClick={() => {
                              setDailyComm('');
                              setDailySales('');
                              setDailyCommNote('');
                            }}
                            className="touch-manipulation rounded-full border border-slate-200 bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-slate-600"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      {salesVal > 0 && commRateVal > 0 && (
                        <div className="rounded-full bg-teal-50/95 px-3 py-1 text-center font-mono-num text-[11px] font-semibold text-teal-800">
                          Sales ₹{salesVal.toLocaleString('en-IN')} ×{' '}
                          {commRateVal}% = ₹{commVal.toLocaleString('en-IN')}
                        </div>
                      )}
                      <label className="flex min-h-[48px] flex-col justify-center rounded-full border border-teal-200/90 bg-white/95 px-4 py-1 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
                        <span className="text-[10px] font-semibold text-teal-700">
                          Sale / Item Note (Optional)
                        </span>
                        <input
                          type="text"
                          value={dailyCommNote}
                          onChange={(e) => setDailyCommNote(e.target.value)}
                          placeholder="e.g. 3 sarees, 2 mobiles, counter sale"
                          className="w-full bg-transparent text-[13px] font-bold text-slate-900 placeholder:font-medium placeholder:text-slate-400 focus:outline-none"
                        />
                      </label>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Primary Floating Gradient CTA */}
            {(allowMoney || allowAttendance) && (
              <button
                type="button"
                onClick={() => {
                  clearPendingTimer();
                  onSaveNoteAndMoneyOnly(
                    dateKey,
                    '',
                    allowMoney ? advVal : 0,
                    allowMoney ? payVal : 0,
                    allowMoney ? composedAdvNote : '',
                    allowMoney ? composedPayNote : '',
                    allowMoney ? taVal : undefined,
                    allowMoney ? cleanTaNote : undefined,
                    allowMoney ? commVal : undefined,
                    allowMoney ? salesVal : undefined,
                    allowMoney ? cleanCommNote : undefined
                  );
                }}
                className={`touch-manipulation mt-0.5 flex h-[52px] w-full items-center justify-center gap-2 rounded-full px-5 text-[14.5px] font-bold text-white transition-transform active:scale-[0.98] ${
                  allowMoney && activeMoneyField === 'pay'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-600 shadow-[0_16px_34px_-10px_rgba(16,185,129,0.52)]'
                    : allowMoney && activeMoneyField === 'ta'
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 shadow-[0_16px_34px_-10px_rgba(245,158,11,0.52)]'
                      : allowMoney && activeMoneyField === 'comm'
                        ? 'bg-gradient-to-r from-teal-500 to-cyan-600 shadow-[0_16px_34px_-10px_rgba(20,184,166,0.52)]'
                        : 'bg-gradient-to-r from-[#ff2a78] via-[#ec22a1] to-[#c026d3] shadow-[0_18px_38px_-10px_rgba(236,34,161,0.52)]'
                }`}
              >
                <Check className="h-4.5 w-4.5" />
                <span>
                  {allowMoney
                    ? activeMoneyField === 'adv'
                      ? 'Save Advance'
                      : activeMoneyField === 'pay'
                        ? 'Save Payment'
                        : activeMoneyField === 'ta'
                          ? 'Save TA / Trip'
                          : activeMoneyField === 'comm'
                            ? 'Save Commission'
                            : 'Save Money / TA / Comm'
                    : 'Save'}
                </span>
              </button>
            )}

            {/* Secondary Floating Pills */}
            <div className={`grid w-full gap-2 ${footerGridClass}`}>
              {allowMoney && (
                <button
                  type="button"
                  onClick={() => {
                    clearPendingTimer();
                    onClearMoney(dateKey);
                  }}
                  className="touch-manipulation min-h-[40px] rounded-full border border-white/90 bg-white/90 px-2.5 py-2 text-[11.5px] font-semibold text-slate-700 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl transition-transform active:scale-95"
                >
                  Clear Money
                </button>
              )}
              {allowAttendance && (
                <button
                  type="button"
                  onClick={() => {
                    clearPendingTimer();
                    setSelectedStatus('');
                    onClearStatus(dateKey);
                  }}
                  className="touch-manipulation min-h-[40px] rounded-full border border-white/90 bg-white/90 px-2.5 py-2 text-[11.5px] font-semibold text-slate-700 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl transition-transform active:scale-95"
                >
                  {isStaffMode ? 'Clear Self' : 'Clear Status'}
                </button>
              )}
              <button
                type="button"
                onClick={handleCloseSheet}
                className="touch-manipulation min-h-[40px] rounded-full border border-white/90 bg-white/90 px-2.5 py-2 text-[11.5px] font-semibold text-slate-700 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl transition-transform active:scale-95"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
