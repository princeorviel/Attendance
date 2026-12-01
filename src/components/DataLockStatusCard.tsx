import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  Phone,
  Send,
  ShieldAlert,
  Unlock,
  XCircle,
} from 'lucide-react';
import {
  Account,
  DataMismatchItem,
  ShopDoc,
  ShopRequestDoc,
  ShopRole,
} from '../types';
import {
  DEFAULT_SHOP_CLOSE_TIME,
  computeAccountMismatches,
  formatTime12Hr,
  isDateExplicitlyLocked,
  isDateLockedForShop,
} from '../utils/dataLock';
import { formatDisplayDate } from '../utils/hazri';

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
  onSelectStaff?: (staffId: string) => void;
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
}) => {
  const [lockDateInput, setLockDateInput] = useState(todayKey);
  const [closeTimeDraft, setCloseTimeDraft] = useState(
    shop.shopCloseTime || DEFAULT_SHOP_CLOSE_TIME
  );
  const [showTimeEditor, setShowTimeEditor] = useState(false);
  const [busyKey, setBusyKey] = useState<string>('');
  const [reviewNoteMap, setReviewNoteMap] = useState<Record<string, string>>({});
  const [sentLocalIds, setSentLocalIds] = useState<Record<string, boolean>>({});

  const isStaff = role === 'staff';
  const isOwner = role === 'owner';
  const closeTime = shop.shopCloseTime || DEFAULT_SHOP_CLOSE_TIME;
  const isTodayLocked = isDateLockedForShop(shop, todayKey, todayKey, nowHHMM);
  const isTodayExplicit = isDateExplicitlyLocked(shop, todayKey);
  const isSelectedLockDateLocked = isDateLockedForShop(
    shop,
    lockDateInput,
    todayKey,
    nowHHMM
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
      return (
        <section
          role="alert"
          className="mb-3 rounded-2xl border-2 border-red-500 bg-red-50/95 p-3.5 shadow-sm sm:p-4 dark:border-red-500/80 dark:bg-red-950/50"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex min-w-0 items-start gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white shadow-xs">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="text-sm font-extrabold text-red-800 sm:text-base dark:text-red-200">
                    ❌ डेटा मिसमैच अलर्ट — सिस्टम लॉक है
                  </h2>
                  <span className="rounded-md bg-red-600 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-white">
                    {myMismatches.length} मिसमैच
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-snug text-red-700 dark:text-red-300">
                  डेटा लॉक के बाद आपका और मालिक ({shop.name}) का डेटा मेल नहीं खा रहा है। जब तक मालिक इसे सुधार कर मैच नहीं करते, आपकी आगे की हाज़िरी, Advance व Salary एंट्री लॉक रहेगी।
                </p>
              </div>
            </div>
            {shop.ownerPhone && (
              <a
                href={`tel:${shop.ownerPhone}`}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl bg-red-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-red-700"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>कॉल करें</span>
              </a>
            )}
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
                          आपका:{' '}
                          <strong className="text-slate-900 dark:text-white">
                            {m.staffDisplay}
                          </strong>
                        </span>
                        <span className="text-red-700 dark:text-red-300">
                          मालिक का (लॉक्ड):{' '}
                          <strong className="font-bold">{m.ownerDisplay}</strong>
                        </span>
                      </div>
                    </div>

                    {alreadySent ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                        <Clock className="h-3 w-3" />
                        रिव्यू भेजा गया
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
                            placeholder="मैसेज लिखें (जैसे मैं दुकान पर था)"
                            className="min-h-[34px] min-w-0 flex-1 rounded-lg border border-red-200 bg-red-50/40 px-2.5 py-1 text-xs text-slate-900 focus:border-red-500 focus:outline-none sm:w-44 dark:border-red-900 dark:bg-slate-800 dark:text-slate-100"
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
                            className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            <Send className="h-3 w-3" />
                            <span>{isBusy ? 'भेज रहे...' : 'रिव्यू भेजें'}</span>
                          </button>
                        </div>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      );
    }

    // Staff clean status bar (no mismatches)
    return (
      <section className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/75 px-3.5 py-2.5 text-xs dark:border-emerald-900/70 dark:bg-emerald-950/35">
        <div className="flex min-w-0 items-center gap-2">
          {isTodayLocked ? (
            <Lock className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
          ) : (
            <Unlock className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
          )}
          <div className="min-w-0">
            <span className="font-bold text-emerald-900 dark:text-emerald-200">
              {isTodayLocked
                ? `आज (${formatDisplayDate(todayKey)}) का डेटा लॉक व मैच है`
                : `आज का डेटा अभी खुला है — अपनी हाज़िरी / Advance खुद लगाएं`}
            </span>
            <span className="ml-1.5 text-[11px] text-emerald-800/85 dark:text-emerald-300/80">
              ·{' '}
              {isTodayLocked
                ? isTodayExplicit
                  ? 'Owner द्वारा Data Lock किया गया'
                  : `Shop Close (${formatTime12Hr(closeTime)}) पर Auto-Lock हुआ`
                : `Owner के Data Lock या Shop Close (${formatTime12Hr(closeTime)}) से पहले कोई ❌ अलर्ट/लॉक नहीं`}
            </span>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-lg bg-white/90 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-slate-900 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          डेटा मैच
        </span>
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
              <h2 className="text-xs font-extrabold text-slate-900 sm:text-sm dark:text-white">
                Per-Day Data Lock ({shop.name})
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
                    ? 'आज लॉक्ड'
                    : 'Auto-Locked (Shop Close)'
                  : 'आज खुला है'}
              </span>
              {totalOwnerMismatchCount > 0 && (
                <span className="rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  ❌ {totalOwnerMismatchCount} मिसमैच
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Data Lock करने पर (या भूलने पर शॉप क्लोज़{' '}
              <strong>{formatTime12Hr(closeTime)}</strong> पर ऑटो-लॉक) ही ❌ अलर्ट व सिस्टम लॉक लागू होगा।
              {isOwner && onUpdateCloseTime && (
                <button
                  type="button"
                  onClick={() => {
                    setCloseTimeDraft(closeTime);
                    setShowTimeEditor((v) => !v);
                  }}
                  className="ml-1.5 font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  {showTimeEditor ? 'बंद करें' : 'समय बदलें'}
                </button>
              )}
            </p>
          </div>
        </div>

        {canLockData ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="date"
              aria-label="लॉक करने की तारीख"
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
                  ? 'लॉक हो रहा...'
                  : isSelectedLockDateLocked
                    ? 'दोबारा पक्का लॉक करें'
                    : lockDateInput === todayKey
                      ? 'आज का Data Lock करें'
                      : 'इस दिन का Data Lock करें'}
              </span>
            </button>
          </div>
        ) : (
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
            Data Lock अधिकार: केवल Owner / अधिकृत Manager
          </span>
        )}
      </div>

      {/* Owner Shop Close Time Editor */}
      {showTimeEditor && isOwner && onUpdateCloseTime && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs dark:border-indigo-900 dark:bg-indigo-950/40">
          <span className="font-medium text-indigo-950 dark:text-indigo-200">
            रोज़ किस समय शॉप बंद होने पर ऑटो Data Lock हो?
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
              सेव करें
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
              स्टाफ़ डेटा मिसमैच व सुधार रिव्यू (ठीक होते ही स्टाफ़ का ❌ हटेगा और सिस्टम अनलॉक होगा)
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
                  onClick={() => onSelectStaff?.(account.id)}
                  className="text-left text-xs font-bold text-slate-900 hover:text-indigo-600 hover:underline dark:text-white dark:hover:text-indigo-400"
                >
                  {account.name}{' '}
                  <span className="font-normal text-red-600 dark:text-red-400">
                    (सिस्टम लॉक · {mismatches.length} मिसमैच)
                  </span>
                </button>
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
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200/80 bg-white px-2.5 py-2 dark:border-red-900/50 dark:bg-slate-900"
                    >
                      <div className="min-w-0 text-[11px]">
                        <div className="font-bold text-red-700 dark:text-red-300">
                          ❌ {m.title}
                        </div>
                        <div className="mt-0.5 text-slate-600 dark:text-slate-300">
                          स्टाफ़: <strong>{m.staffDisplay}</strong> · आपका:{' '}
                          <strong className="text-indigo-700 dark:text-indigo-300">
                            {m.ownerDisplay}
                          </strong>
                        </div>
                        {matchingReq && (
                          <div className="mt-0.5 font-medium text-amber-700 dark:text-amber-300">
                            📩 रिव्यू अनुरोध
                            {matchingReq.reason ? `: "${matchingReq.reason}"` : ' भेजा गया है'}
                          </div>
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
                              ? '...'
                              : `स्टाफ़ का मानें (${m.staffDisplay})`}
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
                              ? '...'
                              : `मेरा पक्का रखें (${m.ownerDisplay})`}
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
    </section>
  );
};
