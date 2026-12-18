import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Gift,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { Account } from '../types';
import {
  MONTH_NAMES,
  formatRs,
  getMonthCommissionSummary,
} from '../utils/hazri';
import { Avatar } from './Avatar';

export interface StaffTargetBonusSavePayload {
  mode: 'target' | 'festival';
  applyToAllStaff?: boolean;
  targetAccountId?: string;
  salesTarget?: number;
  targetBonusAmount?: number;
  ymKey: string;
  festivalBonusAmount?: number;
  festivalBonusLabel?: string;
}

interface SalesTargetBonusModalProps {
  open: boolean;
  accounts: Account[];
  initialStaffId?: string | null;
  initialMode?: 'target' | 'festival';
  year: number;
  monthIndex: number;
  upToDate: string;
  onClose: () => void;
  onSave: (payload: StaffTargetBonusSavePayload) => void;
}

const TARGET_PRESETS = [50000, 100000, 200000, 300000, 500000];
const BONUS_PRESETS = [500, 1000, 2000, 3000, 5000];
const FESTIVAL_LABEL_PRESETS = [
  'Diwali Bonus',
  'Wedding Season Bonus',
  'Holi Bonus',
  'Eid Bonus',
  'Festival Bonus',
  'Star Performer Bonus',
];

export const SalesTargetBonusModal: React.FC<SalesTargetBonusModalProps> = ({
  open,
  accounts,
  initialStaffId,
  initialMode = 'target',
  year,
  monthIndex,
  upToDate,
  onClose,
  onSave,
}) => {
  const staffList = useMemo(() => {
    const hasOwner = accounts.some((a) => a.roleLabel === 'owner');
    const nonOwners = accounts.filter((a) => a.roleLabel !== 'owner');
    return hasOwner ? nonOwners : nonOwners.length > 0 ? nonOwners : accounts;
  }, [accounts]);

  const ymKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  const monthLabel = `${MONTH_NAMES[monthIndex]} ${year}`;

  const [mode, setMode] = useState<'target' | 'festival'>(initialMode);
  const [selectedStaffId, setSelectedStaffId] = useState<string>(
    initialStaffId || staffList[0]?.id || ''
  );
  const [applyToAll, setApplyToAll] = useState<boolean>(false);

  // Target fields
  const [targetStr, setTargetStr] = useState<string>('');
  const [targetBonusStr, setTargetBonusStr] = useState<string>('');

  // Festival bonus fields
  const [festAmountStr, setFestAmountStr] = useState<string>('');
  const [festLabelStr, setFestLabelStr] = useState<string>('Diwali Bonus');

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setApplyToAll(false);
    const nextId =
      (initialStaffId && staffList.some((s) => s.id === initialStaffId)
        ? initialStaffId
        : staffList[0]?.id) || '';
    setSelectedStaffId(nextId);
  }, [open, initialStaffId, initialMode, staffList]);

  const selectedStaff = useMemo(
    () => staffList.find((s) => s.id === selectedStaffId) || staffList[0],
    [staffList, selectedStaffId]
  );

  // Load current staff's saved Target & Month Festival Bonus
  useEffect(() => {
    if (!open || !selectedStaff) return;
    setTargetStr(
      selectedStaff.salesTarget && selectedStaff.salesTarget > 0
        ? String(selectedStaff.salesTarget)
        : ''
    );
    setTargetBonusStr(
      selectedStaff.targetBonusAmount && selectedStaff.targetBonusAmount > 0
        ? String(selectedStaff.targetBonusAmount)
        : ''
    );
    const existingFest = selectedStaff.monthlyBonuses?.[ymKey];
    setFestAmountStr(
      existingFest && existingFest.amount > 0 ? String(existingFest.amount) : ''
    );
    setFestLabelStr(existingFest?.label || 'Festival Bonus');
  }, [open, selectedStaff, ymKey]);

  const monthSales = useMemo(() => {
    if (!selectedStaff) return 0;
    return getMonthCommissionSummary(selectedStaff, ymKey, upToDate).totalSales;
  }, [selectedStaff, ymKey, upToDate]);

  if (!open || !selectedStaff) return null;

  const draftTarget = Math.max(0, Math.round(Number(targetStr) || 0));
  const draftTargetBonus = Math.max(
    0,
    Math.round(Number(targetBonusStr) || 0)
  );
  const draftPct =
    draftTarget > 0
      ? Math.min(999, Math.round((monthSales / draftTarget) * 100))
      : 0;
  const draftHit = draftTarget > 0 && monthSales >= draftTarget;

  const existingFest = selectedStaff.monthlyBonuses?.[ymKey];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'target') {
      onSave({
        mode: 'target',
        targetAccountId: selectedStaff.id,
        salesTarget: Math.min(100000000, draftTarget),
        targetBonusAmount: Math.min(10000000, draftTargetBonus),
        ymKey,
      });
      onClose();
      return;
    }

    const amt = Math.max(
      0,
      Math.min(10000000, Math.round(Number(festAmountStr) || 0))
    );
    const lbl = festLabelStr.trim().slice(0, 60) || 'Festival Bonus';
    onSave({
      mode: 'festival',
      applyToAllStaff: applyToAll,
      targetAccountId: selectedStaff.id,
      ymKey,
      festivalBonusAmount: amt,
      festivalBonusLabel: lbl,
    });
    onClose();
  };

  const handleClear = () => {
    if (mode === 'target') {
      onSave({
        mode: 'target',
        targetAccountId: selectedStaff.id,
        salesTarget: 0,
        targetBonusAmount: 0,
        ymKey,
      });
      onClose();
    } else {
      onSave({
        mode: 'festival',
        applyToAllStaff: applyToAll,
        targetAccountId: selectedStaff.id,
        ymKey,
        festivalBonusAmount: 0,
        festivalBonusLabel: '',
      });
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sales Targets & Festival Bonus"
      onClick={onClose}
      className="fixed inset-0 z-[120] flex items-end justify-center bg-slate-950/50 p-3 backdrop-blur-xs sm:items-center pt-safe pb-safe"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300">
              {mode === 'target' ? (
                <Target className="h-5 w-5" />
              ) : (
                <Gift className="h-5 w-5" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Sales Target &amp; Festival Bonus
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {monthLabel} · Auto-added to salary &amp; slip
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[76vh] space-y-3.5 overflow-y-auto px-4 py-3.5">
          {/* 2-Tab Mode Switcher: Monthly Target | Festival Bonus */}
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => {
                setMode('target');
                setApplyToAll(false);
              }}
              className={`touch-manipulation flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-all ${
                mode === 'target'
                  ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Target className="h-3.5 w-3.5" />
              <span>Sales Target</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('festival')}
              className={`touch-manipulation flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition-all ${
                mode === 'festival'
                  ? 'bg-white text-amber-700 shadow-xs dark:bg-slate-900 dark:text-amber-300'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Gift className="h-3.5 w-3.5" />
              <span>Festival Bonus</span>
            </button>
          </div>

          {/* All-Staff Toggle for Festival Bonus */}
          {mode === 'festival' && staffList.length > 1 && (
            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/60 px-3.5 py-2.5 dark:border-amber-900/50 dark:bg-amber-950/30">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <div>
                  <div className="text-xs font-extrabold text-amber-900 dark:text-amber-200">
                    Give to All {staffList.length} Staff at Once
                  </div>
                  <div className="text-[10.5px] text-amber-700/80 dark:text-amber-300/80">
                    Great for Diwali, Holi, Eid or Wedding Season bonus
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={applyToAll}
                onChange={(e) => setApplyToAll(e.target.checked)}
                className="h-4 w-4 rounded border-amber-400 text-amber-600 focus:ring-amber-500"
              />
            </label>
          )}

          {/* Staff Selector Strip */}
          {staffList.length > 1 && !applyToAll && (
            <div>
              <div className="mb-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Select Staff
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {staffList.map((st, idx) => {
                  const active = st.id === selectedStaff.id;
                  const stFest = st.monthlyBonuses?.[ymKey]?.amount || 0;
                  const stTarget = st.salesTarget || 0;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSelectedStaffId(st.id)}
                      className={`touch-manipulation flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                        active
                          ? 'border-amber-600 bg-amber-600 text-white shadow-xs'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <Avatar account={st} index={idx} size="sm" />
                      <span className="max-w-[100px] truncate">{st.name}</span>
                      {mode === 'target' && stTarget > 0 && (
                        <span
                          className={`font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            active
                              ? 'bg-white/20 text-white'
                              : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300'
                          }`}
                        >
                          {formatRs(stTarget)}
                        </span>
                      )}
                      {mode === 'festival' && stFest > 0 && (
                        <span
                          className={`font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            active
                              ? 'bg-white/20 text-white'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                          }`}
                        >
                          ₹{stFest}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {mode === 'target' ? (
            <>
              {/* Live Current Month Sales Progress Preview */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    {selectedStaff.name}&apos;s {MONTH_NAMES[monthIndex].slice(0, 3)}{' '}
                    Sales
                  </span>
                  <span className="font-mono-num font-extrabold text-slate-900 tabular-nums dark:text-white">
                    {formatRs(monthSales)}
                    {draftTarget > 0 ? ` / ${formatRs(draftTarget)}` : ''}
                  </span>
                </div>
                {draftTarget > 0 && (
                  <>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all ${
                          draftHit ? 'bg-emerald-500' : 'bg-indigo-600'
                        }`}
                        style={{ width: `${Math.min(100, draftPct)}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold">
                      <span
                        className={
                          draftHit
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-indigo-600 dark:text-indigo-400'
                        }
                      >
                        {draftHit
                          ? `Target Hit! (${draftPct}%)`
                          : `${draftPct}% achieved · ${formatRs(
                              Math.max(0, draftTarget - monthSales)
                            )} to go`}
                      </span>
                      {draftHit && draftTargetBonus > 0 && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                          <Trophy className="h-3 w-3" />
                          +{formatRs(draftTargetBonus)} unlocked
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Monthly Sales Target Input */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Monthly Sales Target (₹)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="1000"
                  placeholder="e.g. 200000"
                  value={targetStr}
                  onChange={(e) => setTargetStr(e.target.value)}
                  className="font-mono-num min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base font-extrabold text-slate-900 tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {TARGET_PRESETS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setTargetStr(String(val))}
                      className={`font-mono-num rounded-lg border px-2 py-1 text-[11px] font-bold tabular-nums ${
                        draftTarget === val
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {val >= 100000
                        ? `₹${val / 100000}L`
                        : `₹${val / 1000}k`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Target-Hit Bonus Input */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Auto Bonus When Target Hit (₹)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="100"
                  placeholder="e.g. 2000"
                  value={targetBonusStr}
                  onChange={(e) => setTargetBonusStr(e.target.value)}
                  className="font-mono-num min-h-[44px] w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3 text-base font-extrabold text-amber-800 tabular-nums focus:border-amber-500 focus:bg-white focus:outline-none dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {BONUS_PRESETS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setTargetBonusStr(String(val))}
                      className={`font-mono-num rounded-lg border px-2 py-1 text-[11px] font-bold tabular-nums ${
                        draftTargetBonus === val
                          ? 'border-amber-600 bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      ₹{val.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Festival / Special Bonus Label */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Occasion / Bonus Title
                </label>
                <input
                  type="text"
                  maxLength={60}
                  placeholder="e.g. Diwali Bonus, Wedding Season"
                  value={festLabelStr}
                  onChange={(e) => setFestLabelStr(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:border-amber-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {FESTIVAL_LABEL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setFestLabelStr(preset)}
                      className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${
                        festLabelStr === preset
                          ? 'border-amber-600 bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Festival Bonus Amount */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Bonus Amount for {monthLabel} (₹)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="100"
                  placeholder="e.g. 2500"
                  value={festAmountStr}
                  onChange={(e) => setFestAmountStr(e.target.value)}
                  className="font-mono-num min-h-[44px] w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3 text-base font-extrabold text-amber-800 tabular-nums focus:border-amber-500 focus:bg-white focus:outline-none dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {BONUS_PRESETS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setFestAmountStr(String(val))}
                      className={`font-mono-num rounded-lg border px-2 py-1 text-[11px] font-bold tabular-nums ${
                        Number(festAmountStr) === val
                          ? 'border-amber-600 bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      ₹{val.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Action Footer */}
          <div className="flex items-center gap-2 pt-1">
            {((mode === 'target' &&
              ((selectedStaff.salesTarget || 0) > 0 ||
                (selectedStaff.targetBonusAmount || 0) > 0)) ||
              (mode === 'festival' && existingFest && existingFest.amount > 0)) && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear"
                className="touch-manipulation flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="submit"
              className="touch-manipulation flex h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-amber-600 px-4 text-sm font-extrabold text-white shadow-sm hover:bg-amber-700"
            >
              {mode === 'target' ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Save Target for {selectedStaff.name}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>
                    {applyToAll
                      ? `Apply Bonus to All ${staffList.length} Staff`
                      : `Save Bonus for ${selectedStaff.name}`}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
