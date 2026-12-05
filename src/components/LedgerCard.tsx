import React, { useEffect, useState } from 'react';
import { Plus, Send, Share2, Trash2, Wallet } from 'lucide-react';
import { Account, DataMismatchItem, MoneyEntry } from '../types';
import {
  formatDisplayDate,
  formatRs,
  getMoneyEntryNote,
  parseMoneyNote,
} from '../utils/hazri';

interface LedgerCardProps {
  account?: Account;
  entries: MoneyEntry[];
  defaultDate: string;
  readOnlyFinance?: boolean;
  readOnlyHint?: string;
  moneyMismatches?: DataMismatchItem[];
  loanRemaining?: number;
  loanTotalAdded?: number;
  onOpenLoanAccount?: () => void;
  onSendMismatchReview?: (
    mismatch: DataMismatchItem,
    note: string
  ) => Promise<void>;
  onAddEntry: (entry: Omit<MoneyEntry, 'id'>) => void;
  onDeleteEntry: (id: number) => void;
  onShareLedger: () => void;
}

export const LedgerCard: React.FC<LedgerCardProps> = ({
  account,
  entries,
  defaultDate,
  readOnlyFinance,
  readOnlyHint,
  moneyMismatches = [],
  loanRemaining = 0,
  loanTotalAdded = 0,
  onOpenLoanAccount,
  onSendMismatchReview,
  onAddEntry,
  onDeleteEntry,
  onShareLedger,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [type, setType] = useState<'adv' | 'pay'>('adv');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [note, setNote] = useState('');
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setDate(defaultDate);
  }, [defaultDate]);

  useEffect(() => {
    if (confirmId === null) return;
    const t = setTimeout(() => setConfirmId(null), 3000);
    return () => clearTimeout(t);
  }, [confirmId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnlyFinance) return;
    const normalized = amount
      .replace(/[\u0966-\u096F]/g, (ch) => String(ch.charCodeAt(0) - 0x0966))
      .replace(/[₹,\s]/g, '')
      .trim();
    const num = Number(normalized);
    if (!Number.isFinite(num) || num <= 0 || !date) return;
    onAddEntry({ t: type, a: num, d: date, n: note.trim() });
    setAmount('');
    setNote('');
    setShowAdd(false);
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
          Advances & Payments Ledger
        </h2>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onShareLedger}
            className="inline-flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Share</span>
          </button>
          {!readOnlyFinance && (
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex min-h-[38px] items-center gap-1 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showAdd ? 'Close' : 'Add Entry'}</span>
            </button>
          )}
        </div>
      </div>

      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        {readOnlyFinance
          ? readOnlyHint || 'Advance and payment entries are locked.'
          : 'Tap any calendar date or add an advance or salary payment entry here.'}
      </p>

      {onOpenLoanAccount && (
        <button
          type="button"
          onClick={onOpenLoanAccount}
          className="mt-3 flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl border border-amber-200/90 bg-amber-50/70 px-3 py-2 text-left text-xs transition-colors hover:bg-amber-100/80 active:scale-[0.99] dark:border-amber-900/70 dark:bg-amber-950/35 dark:hover:bg-amber-950/60"
        >
          <span className="flex min-w-0 items-center gap-2 font-bold text-amber-950 dark:text-amber-200">
            <Wallet className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
            <span className="truncate">
              {loanTotalAdded > 0
                ? `Long-Term Loan / EMI · Remaining ${formatRs(loanRemaining)}`
                : 'Long-Term Loan / EMI Account'}
            </span>
          </span>
          <span className="shrink-0 whitespace-nowrap font-bold text-amber-800 dark:text-amber-300">
            {loanRemaining > 0 ? 'Manage EMI →' : 'Add →'}
          </span>
        </button>
      )}

      {moneyMismatches.length > 0 && (
        <div className="mt-2.5 space-y-1.5 rounded-xl border-2 border-red-400 bg-red-50 p-2.5 text-xs dark:border-red-700 dark:bg-red-950/50">
          <div className="font-extrabold text-red-700 dark:text-red-300">
            ❌ Advance / Payment Mismatches ({moneyMismatches.length})
          </div>
          {moneyMismatches.map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/90 px-2.5 py-1.5 text-[11px] dark:bg-slate-900/90"
            >
              <div>
                <div className="font-bold text-red-700 dark:text-red-300">
                  {m.title}
                </div>
                <div className="text-slate-600 dark:text-slate-300">
                  Staff: <strong>{m.staffDisplay}</strong> · Owner:{' '}
                  <strong className="text-red-700 dark:text-red-300">
                    {m.ownerDisplay}
                  </strong>
                </div>
              </div>
              {onSendMismatchReview && (
                <button
                  type="button"
                  disabled={Boolean(sentIds[m.id])}
                  onClick={async () => {
                    await onSendMismatchReview(
                      m,
                      'Please review and update this Advance/Payment entry.'
                    );
                    setSentIds((prev) => ({ ...prev, [m.id]: true }));
                  }}
                  className="inline-flex min-h-[28px] items-center gap-1 rounded-lg bg-red-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-red-700 disabled:bg-amber-600"
                >
                  <Send className="h-3 w-3" />
                  <span>{sentIds[m.id] ? 'Review Sent' : 'Send Review'}</span>
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {!readOnlyFinance && showAdd && (
        <form
          onSubmit={handleSubmit}
          className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 dark:border-slate-800"
        >
          <select
            value={type}
            onChange={(e) => setType(e.target.value as 'adv' | 'pay')}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="adv">Advance Taken</option>
            <option value="pay">Payment Received</option>
          </select>

          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount ₹"
            required
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono-num text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />

          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono-num text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Reason / Note (e.g., Rent, UPI)"
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />

          <button
            type="submit"
            className="col-span-2 min-h-[44px] rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            Save Entry
          </button>
        </form>
      )}

      <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
        {entries.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
            No advance or payment entries recorded this month.
          </p>
        ) : (
          entries.map((entry) => {
            const isConfirming = confirmId === entry.id;
            const isExpanded = expandedId === entry.id;
            const isAdv = entry.t === 'adv';
            const reason = account
              ? getMoneyEntryNote(account, entry)
              : (entry.n || '').trim();
            return (
              <div key={entry.id} className="py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId((prev) =>
                        prev === entry.id ? null : entry.id
                      )
                    }
                    aria-expanded={isExpanded}
                    className="min-w-0 flex-1 rounded-xl px-1 py-0.5 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 dark:hover:bg-slate-800/60 dark:active:bg-slate-800"
                  >
                    <div
                      className={`font-mono-num text-sm font-semibold ${
                        isAdv
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {isAdv ? 'Advance Taken' : 'Payment Received'}{' '}
                      {formatRs(entry.a)}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {formatDisplayDate(entry.d)}
                    </div>
                  </button>

                  {!readOnlyFinance && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isConfirming) {
                          onDeleteEntry(entry.id);
                          setConfirmId(null);
                          if (expandedId === entry.id) {
                            setExpandedId(null);
                          }
                        } else {
                          setConfirmId(entry.id);
                        }
                      }}
                      aria-label="Delete entry"
                      className={`flex min-h-[38px] shrink-0 items-center justify-center rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                        isConfirming
                          ? 'bg-red-600 text-white'
                          : 'text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800 dark:hover:text-red-400'
                      }`}
                    >
                      {isConfirming ? (
                        'Confirm?'
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  )}
                </div>

                {isExpanded && (
                  <div
                    className={`mt-2 rounded-xl border px-3 py-2 text-xs ${
                      isAdv
                        ? 'border-rose-100 bg-rose-50/60 dark:border-rose-900/50 dark:bg-rose-950/25'
                        : 'border-emerald-100 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-semibold ${
                          isAdv
                            ? 'text-rose-700 dark:text-rose-300'
                            : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {isAdv ? 'Advance Details' : 'Payment Details'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandedId(null)}
                        className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                      >
                        Hide
                      </button>
                    </div>
                    <div className="mt-1.5 space-y-1 text-slate-700 dark:text-slate-200">
                      {(() => {
                        const parsed = parseMoneyNote(reason);
                        if (parsed.isStructured) {
                          return (
                            <>
                              {parsed.takenFrom && (
                                <div className="flex items-baseline justify-between gap-2">
                                  <span className="text-slate-500 dark:text-slate-400">
                                    {isAdv ? 'Taken From:' : 'Received From:'}
                                  </span>
                                  <span className="max-w-[65%] break-words text-right font-semibold text-slate-900 dark:text-white">
                                    {parsed.takenFrom}
                                  </span>
                                </div>
                              )}
                              {parsed.reason && (
                                <div className="flex items-baseline justify-between gap-2">
                                  <span className="text-slate-500 dark:text-slate-400">
                                    {isAdv ? 'Purpose:' : 'Method / Note:'}
                                  </span>
                                  <span className="max-w-[65%] break-words text-right font-semibold text-slate-900 dark:text-white">
                                    {parsed.reason}
                                  </span>
                                </div>
                              )}
                            </>
                          );
                        }
                        return (
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-slate-500 dark:text-slate-400">
                              Note:
                            </span>
                            <span className="max-w-[65%] break-words text-right font-semibold text-slate-900 dark:text-white">
                              {reason || 'No notes recorded'}
                            </span>
                          </div>
                        );
                      })()}
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">
                          Date:
                        </span>
                        <span className="font-mono-num font-medium">
                          {formatDisplayDate(entry.d)}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">
                          Amount:
                        </span>
                        <span
                          className={`font-mono-num font-bold ${
                            isAdv
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isAdv ? '−' : '+'} {formatRs(entry.a)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
