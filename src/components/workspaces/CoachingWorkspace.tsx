import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  GraduationCap,
  IndianRupee,
  Layers,
  LogOut,
  MonitorSmartphone,
  Moon,
  Pencil,
  Plus,
  Receipt,
  Sun,
  Trash2,
  UserCircle2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { DeveloperStaffInspectorModal } from '../DeveloperStaffInspectorModal';
import {
  applyInspectorAccountToCoaching,
  coachingStudentsToInspectorEntries,
} from '../../utils/staffInspectorAdapter';
import { BusinessSetupProfile, ThemeMode } from '../../types';
import { formatRs } from '../../utils/hazri';
import {
  COACHING_EXAM_PRESETS,
  CoachingBatch,
  CoachingExpense,
  CoachingStudent,
  CoachingWorkspaceData,
  loadCoachingWorkspace,
  nextMonthIso,
  saveCoachingWorkspace,
  todayIso,
} from '../../utils/workspaceStore';
import { evaluateBusinessCompliance } from '../../utils/businessCompliance';
import {
  FloatingProfileEditPopup,
  type UnifiedCloudProfileBridge,
} from '../FloatingProfileEditPopup';
import {
  FLOATING_INPUT_CLASS,
  FLOATING_SELECT_CLASS,
  FloatingFieldPill,
  FloatingHeaderRow,
  FloatingPopupOverlay,
  FloatingPrimaryCta,
  FloatingSecondaryPill,
  floatingPillToggleClass,
} from '../FloatingGlassPrimitives';

type CoachingTab = 'batches' | 'fees' | 'ledger' | 'profile';

interface CoachingWorkspaceProps {
  businessProfile?: BusinessSetupProfile | null;
  leakedShopNames?: string[];
  initialTab?: CoachingTab;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSwitchBusiness: () => void;
  onSignOut: () => Promise<void> | void;
  onUpdateBusinessProfile?: (next: BusinessSetupProfile) => void;
  cloudProfileBridge?: UnifiedCloudProfileBridge | null;
  canInspectStaff?: boolean;
  onOpenSyncSandbox?: () => void;
}

export const CoachingWorkspace: React.FC<CoachingWorkspaceProps> = ({
  businessProfile,
  leakedShopNames = [],
  initialTab,
  theme,
  onToggleTheme,
  onSwitchBusiness,
  onSignOut,
  onUpdateBusinessProfile,
  cloudProfileBridge = null,
  canInspectStaff = false,
  onOpenSyncSandbox,
}) => {
  const [data, setData] = useState<CoachingWorkspaceData>(() =>
    loadCoachingWorkspace(businessProfile, leakedShopNames)
  );
  const [inspectorState, setInspectorState] = useState<{
    open: boolean;
    staffId?: string;
  }>({ open: false });
  const inspectorEntries = useMemo(
    () => coachingStudentsToInspectorEntries(data, businessProfile),
    [data, businessProfile]
  );
  const [activeTab, setActiveTab] = useState<CoachingTab>(initialTab || 'batches');
  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('all');
  const [feeFilter, setFeeFilter] = useState<'all' | 'emi' | 'one_time' | 'monthly' | 'due'>('all');
  const [toast, setToast] = useState<string | null>(null);
  const todayKey = todayIso();

  // New / Edit Batch Modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [bName, setBName] = useState('');
  const [bExam, setBExam] = useState(data.examFocus || 'PSC / UPSC');
  const [bTiming, setBTiming] = useState('8:00 AM – 10:00 AM');
  const [bTeacher, setBTeacher] = useState(data.ownerName || '');
  const [bFee, setBFee] = useState('12000');
  const [bFeeType, setBFeeType] = useState<'one_time' | 'emi' | 'monthly'>('emi');
  const [bInstallments, setBInstallments] = useState('3');

  // Add / Edit Student Modal
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [sName, setSName] = useState('');
  const [sPhone, setSPhone] = useState('');
  const [sParentPhone, setSParentPhone] = useState('');
  const [sBatchId, setSBatchId] = useState(data.batches[0]?.id || '');
  const [sFeeType, setSFeeType] = useState<'one_time' | 'emi' | 'monthly'>('emi');
  const [sTotalFee, setSTotalFee] = useState('12000');
  const [sInstallments, setSInstallments] = useState('3');
  const [sFirstPayment, setSFirstPayment] = useState('');
  const [sNextDue, setSNextDue] = useState(nextMonthIso(10));

  // Inline Fee Collect Drawer
  const [collectStudentId, setCollectStudentId] = useState<string | null>(null);
  const [collectAmt, setCollectAmt] = useState('');
  const [collectMode, setCollectMode] = useState<'UPI' | 'Cash' | 'Card'>('UPI');
  const [collectNote, setCollectNote] = useState('');

  // Receipt Modal
  const [receiptStudentId, setReceiptStudentId] = useState<string | null>(null);

  // Add Expense Form
  const [expOpen, setExpOpen] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState<CoachingExpense['category']>('Notes & Print');
  const [expAmount, setExpAmount] = useState('');

  // Profile Edit Popup
  const [profileEditOpen, setProfileEditOpen] = useState(false);

  useEffect(() => {
    setData(loadCoachingWorkspace(businessProfile, leakedShopNames));
  }, [businessProfile?.updatedAt]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2600);
  };

  const coachingCompliance = useMemo(() => {
    if (!businessProfile) return null;
    const evalRes = evaluateBusinessCompliance({
      businessTypeId: 'coaching',
      businessSubType: businessProfile.businessSubType || data.examFocus,
      maxStaffCount: Math.max(businessProfile.maxStaffCount || 1, data.students.length),
      maxStaffSalary: businessProfile.maxStaffSalary || 0,
      stateCode: businessProfile.stateCode,
    });
    return {
      stateName: businessProfile.stateName,
      applied: evalRes.items.filter((it) => it.applies),
    };
  }, [businessProfile, data.examFocus, data.students.length]);

  const persist = (next: CoachingWorkspaceData) => {
    setData(next);
    saveCoachingWorkspace(next);
  };

  // Enrich each student with exact paid, pending, EMI progress, and batch info
  const studentRows = useMemo(() => {
    return data.students.map((stu) => {
      const batch = data.batches.find((b) => b.id === stu.batchId) || data.batches[0];
      const stuPayments = data.payments.filter((p) => p.studentId === stu.id);
      const paid = stuPayments.reduce((s, p) => s + p.amount, 0);
      const due = Math.max(0, (stu.totalFee || 0) - paid);
      const perEmi =
        stu.feeType === 'emi' && stu.totalInstallments > 0
          ? Math.ceil((stu.totalFee || 0) / stu.totalInstallments)
          : stu.totalFee || 0;
      const paidInstallments =
        stu.feeType === 'emi' && perEmi > 0
          ? Math.min(stu.totalInstallments, Math.floor(paid / perEmi))
          : due <= 0 && stu.totalFee > 0
            ? 1
            : 0;
      const nextPaySuggested =
        stu.feeType === 'emi' ? Math.min(due, perEmi) : due;
      const todayStatus = stu.attendance?.[todayKey] || '';
      const presentCount = Object.values(stu.attendance || {}).filter((v) => v === 'P').length;
      return {
        stu,
        batch,
        paid,
        due,
        perEmi,
        paidInstallments,
        nextPaySuggested,
        todayStatus,
        presentCount,
        paymentsCount: stuPayments.length,
      };
    });
  }, [data.students, data.batches, data.payments, todayKey]);

  // Per-Batch Live Summaries
  const batchSummaries = useMemo(() => {
    return data.batches.map((batch) => {
      const members = studentRows.filter((r) => r.stu.batchId === batch.id);
      const presentToday = members.filter((m) => m.todayStatus === 'P').length;
      const totalFees = members.reduce((s, m) => s + (m.stu.totalFee || 0), 0);
      const collected = members.reduce((s, m) => s + m.paid, 0);
      const pending = members.reduce((s, m) => s + m.due, 0);
      return {
        batch,
        count: members.length,
        presentToday,
        totalFees,
        collected,
        pending,
      };
    });
  }, [data.batches, studentRows]);

  const totals = useMemo(() => {
    const totalExpected = studentRows.reduce((s, r) => s + (r.stu.totalFee || 0), 0);
    const totalCollected = studentRows.reduce((s, r) => s + r.paid, 0);
    const totalPending = studentRows.reduce((s, r) => s + r.due, 0);
    const emiStudents = studentRows.filter((r) => r.stu.feeType === 'emi').length;
    const oneTimeStudents = studentRows.filter((r) => r.stu.feeType === 'one_time').length;
    const presentToday = studentRows.filter((r) => r.todayStatus === 'P').length;
    const totalExpenses = data.expenses.reduce((s, e) => s + e.amount, 0);
    const pct =
      totalExpected > 0
        ? Math.min(100, Math.round((totalCollected / totalExpected) * 100))
        : 0;
    return {
      totalExpected,
      totalCollected,
      totalPending,
      emiStudents,
      oneTimeStudents,
      presentToday,
      totalExpenses,
      netSurplus: totalCollected - totalExpenses,
      pct,
    };
  }, [studentRows, data.expenses]);

  const visibleBatchStudents = useMemo(() => {
    if (selectedBatchId === 'all') return studentRows;
    return studentRows.filter((r) => r.stu.batchId === selectedBatchId);
  }, [studentRows, selectedBatchId]);

  const visibleFeeStudents = useMemo(() => {
    let list = visibleBatchStudents;
    if (feeFilter === 'emi') list = list.filter((r) => r.stu.feeType === 'emi');
    else if (feeFilter === 'one_time') list = list.filter((r) => r.stu.feeType === 'one_time');
    else if (feeFilter === 'monthly') list = list.filter((r) => r.stu.feeType === 'monthly');
    else if (feeFilter === 'due') list = list.filter((r) => r.due > 0);
    return list;
  }, [visibleBatchStudents, feeFilter]);

  const openAddBatch = () => {
    setEditingBatchId(null);
    setBName('');
    setBExam(data.examFocus || 'PSC / UPSC');
    setBTiming('8:00 AM – 10:00 AM');
    setBTeacher(data.ownerName || '');
    setBFee('12000');
    setBFeeType('emi');
    setBInstallments('3');
    setBatchModalOpen(true);
  };

  const openEditBatch = (batch: CoachingBatch) => {
    setEditingBatchId(batch.id);
    setBName(batch.name);
    setBExam(batch.exam);
    setBTiming(batch.timing);
    setBTeacher(batch.teacher || '');
    setBFee(String(batch.defaultCourseFee));
    setBFeeType(batch.defaultFeeType);
    setBInstallments(String(batch.defaultInstallments || 3));
    setBatchModalOpen(true);
  };

  const handleSaveBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bName.trim()) {
      showToast('Enter batch name');
      return;
    }
    const nextBatch: CoachingBatch = {
      id: editingBatchId || `batch_${Date.now()}`,
      name: bName.trim(),
      exam: bExam.trim() || data.examFocus,
      timing: bTiming.trim() || '8:00 AM – 10:00 AM',
      teacher: bTeacher.trim(),
      defaultCourseFee: Math.max(0, Number(bFee) || 0),
      defaultFeeType: bFeeType,
      defaultInstallments: bFeeType === 'emi' ? Math.max(2, Number(bInstallments) || 3) : 1,
    };
    const nextBatches = editingBatchId
      ? data.batches.map((b) => (b.id === editingBatchId ? nextBatch : b))
      : [...data.batches, nextBatch];
    persist({ ...data, batches: nextBatches });
    setBatchModalOpen(false);
    showToast(editingBatchId ? 'Batch updated' : `${nextBatch.name} created`);
  };

  const handleDeleteBatch = (batchId: string) => {
    if (data.batches.length <= 1) {
      showToast('Keep at least 1 active batch');
      return;
    }
    const fallback = data.batches.find((b) => b.id !== batchId)!;
    persist({
      ...data,
      batches: data.batches.filter((b) => b.id !== batchId),
      students: data.students.map((s) =>
        s.batchId === batchId ? { ...s, batchId: fallback.id } : s
      ),
    });
    if (selectedBatchId === batchId) setSelectedBatchId('all');
    setBatchModalOpen(false);
    showToast('Batch removed');
  };

  const openAddStudent = (preferredBatchId?: string) => {
    const targetBatch =
      data.batches.find((b) => b.id === (preferredBatchId || selectedBatchId)) ||
      data.batches[0];
    setEditingStudentId(null);
    setSName('');
    setSPhone('');
    setSParentPhone('');
    setSBatchId(targetBatch?.id || '');
    setSFeeType(targetBatch?.defaultFeeType || 'emi');
    setSTotalFee(String(targetBatch?.defaultCourseFee || 12000));
    setSInstallments(String(targetBatch?.defaultInstallments || 3));
    setSFirstPayment('');
    setSNextDue(nextMonthIso(10));
    setStudentModalOpen(true);
  };

  const openEditStudent = (stu: CoachingStudent) => {
    setEditingStudentId(stu.id);
    setSName(stu.name);
    setSPhone(stu.phone);
    setSParentPhone(stu.parentPhone || '');
    setSBatchId(stu.batchId);
    setSFeeType(stu.feeType);
    setSTotalFee(String(stu.totalFee));
    setSInstallments(String(stu.totalInstallments || 3));
    setSFirstPayment('');
    setSNextDue(stu.nextDueDate || nextMonthIso(10));
    setStudentModalOpen(true);
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sName.trim()) {
      showToast('Enter student name');
      return;
    }
    const targetBatchId = sBatchId || data.batches[0]?.id || 'batch_1';
    const stuId = editingStudentId || `stu_${Date.now()}`;
    const existing = data.students.find((s) => s.id === editingStudentId);
    const nextStudent: CoachingStudent = {
      id: stuId,
      name: sName.trim(),
      phone: sPhone.trim(),
      parentPhone: sParentPhone.trim(),
      batchId: targetBatchId,
      rollNo:
        existing?.rollNo ||
        String(data.students.length + 1).padStart(2, '0'),
      admissionDate: existing?.admissionDate || todayKey,
      feeType: sFeeType,
      totalFee: Math.max(0, Number(sTotalFee) || 0),
      totalInstallments: sFeeType === 'emi' ? Math.max(2, Number(sInstallments) || 3) : 1,
      nextDueDate: sNextDue,
      attendance: existing?.attendance || {},
    };

    const nextStudents = editingStudentId
      ? data.students.map((s) => (s.id === editingStudentId ? nextStudent : s))
      : [nextStudent, ...data.students];

    let nextPayments = data.payments;
    const firstPay = Math.round(Number(sFirstPayment) || 0);
    if (!editingStudentId && firstPay > 0) {
      nextPayments = [
        {
          id: `fpay_${Date.now()}`,
          studentId: stuId,
          batchId: targetBatchId,
          amount: firstPay,
          mode: 'Cash',
          date: todayKey,
          installmentNo: 1,
          note: sFeeType === 'emi' ? 'EMI #1 (Admission)' : 'Admission Fee',
        },
        ...nextPayments,
      ];
    }

    persist({ ...data, students: nextStudents, payments: nextPayments });
    setStudentModalOpen(false);
    showToast(editingStudentId ? 'Student updated' : `${nextStudent.name} enrolled`);
  };

  const handleDeleteStudent = (stuId: string) => {
    persist({
      ...data,
      students: data.students.filter((s) => s.id !== stuId),
      payments: data.payments.filter((p) => p.studentId !== stuId),
    });
    setStudentModalOpen(false);
    showToast('Student removed');
  };

  const markStudentAttendance = (stuId: string, status: 'P' | 'A' | 'L') => {
    persist({
      ...data,
      students: data.students.map((s) =>
        s.id === stuId
          ? { ...s, attendance: { ...(s.attendance || {}), [todayKey]: status } }
          : s
      ),
    });
  };

  const markBatchAllPresent = () => {
    const ids = new Set(visibleBatchStudents.map((r) => r.stu.id));
    persist({
      ...data,
      students: data.students.map((s) =>
        ids.has(s.id) && !s.attendance?.[todayKey]
          ? { ...s, attendance: { ...(s.attendance || {}), [todayKey]: 'P' } }
          : s
      ),
    });
    showToast('Marked all pending students Present');
  };

  const handleCollectFee = (e: React.FormEvent, row: (typeof studentRows)[number]) => {
    e.preventDefault();
    const amt = Math.round(Number(collectAmt) || 0);
    if (amt <= 0) {
      showToast('Enter valid fee amount');
      return;
    }
    const nextInstNo = row.paymentsCount + 1;
    const payment = {
      id: `fpay_${Date.now()}`,
      studentId: row.stu.id,
      batchId: row.stu.batchId,
      amount: amt,
      mode: collectMode,
      date: todayKey,
      installmentNo: row.stu.feeType === 'emi' ? nextInstNo : undefined,
      note:
        collectNote.trim() ||
        (row.stu.feeType === 'emi'
          ? `EMI #${nextInstNo}`
          : row.stu.feeType === 'one_time'
            ? 'One-Time Course Fee'
            : 'Monthly Fee'),
    };
    persist({
      ...data,
      payments: [payment, ...data.payments],
      students: data.students.map((s) =>
        s.id === row.stu.id ? { ...s, nextDueDate: nextMonthIso(10) } : s
      ),
    });
    setCollectStudentId(null);
    setCollectAmt('');
    setCollectNote('');
    showToast(`Fee ${formatRs(amt)} received from ${row.stu.name}`);
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(expAmount) || 0);
    if (!expTitle.trim() || amt <= 0) {
      showToast('Enter expense title & amount');
      return;
    }
    persist({
      ...data,
      expenses: [
        {
          id: `cexp_${Date.now()}`,
          title: expTitle.trim(),
          category: expCategory,
          amount: amt,
          date: todayKey,
        },
        ...data.expenses,
      ],
    });
    setExpTitle('');
    setExpAmount('');
    setExpOpen(false);
    showToast(`Expense ${formatRs(amt)} added`);
  };

  const activeReceiptRow = receiptStudentId
    ? studentRows.find((r) => r.stu.id === receiptStudentId) || null
    : null;

  const receiptText = activeReceiptRow
    ? [
        `FEE RECEIPT — ${data.instituteName}`,
        `Exam: ${data.examFocus}`,
        `Student: ${activeReceiptRow.stu.name} (Roll #${activeReceiptRow.stu.rollNo})`,
        `Batch: ${activeReceiptRow.batch?.name || 'General'} (${activeReceiptRow.batch?.timing || ''})`,
        `Fee Plan: ${
          activeReceiptRow.stu.feeType === 'emi'
            ? `EMI (${activeReceiptRow.paidInstallments}/${activeReceiptRow.stu.totalInstallments} Paid)`
            : activeReceiptRow.stu.feeType === 'one_time'
              ? 'One-Time Course Fee'
              : 'Monthly Tuition'
        }`,
        `--------------------------`,
        `Total Course Fee: ${formatRs(activeReceiptRow.stu.totalFee)}`,
        `Total Paid: ${formatRs(activeReceiptRow.paid)}`,
        `Balance Due: ${formatRs(activeReceiptRow.due)}`,
        activeReceiptRow.due > 0
          ? `Next Due Date: ${activeReceiptRow.stu.nextDueDate}`
          : `Status: PAID IN FULL`,
      ].join('\n')
    : '';

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Compact Academic Top Bar */}
      <header className="pt-safe z-30 shrink-0 border-b border-violet-200/70 bg-white/95 backdrop-blur-md dark:border-violet-900/40 dark:bg-slate-900/95">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white">
              <GraduationCap className="h-4 w-4" />
            </span>
            <span className="font-display truncate text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              Coaching OS
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {canInspectStaff && (
              <button
                type="button"
                onClick={() => setInspectorState({ open: true })}
                title="Student Live View (Mobile & Desktop)"
                aria-label="Student Live View (Mobile & Desktop)"
                className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <MonitorSmartphone className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => openAddStudent()}
              className="touch-manipulation inline-flex h-9 items-center gap-1 rounded-xl bg-violet-600 px-3 text-xs font-bold text-white transition-colors hover:bg-violet-700 active:scale-95"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">Add Student</span>
            </button>
            <button
              type="button"
              onClick={onSwitchBusiness}
              title="Switch Business Type"
              aria-label="Switch Business Type"
              className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-4">
          <div className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg dark:bg-violet-600">
            {toast}
          </div>
        </div>
      )}

      <main className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
        <div className="mx-auto w-full max-w-2xl space-y-4 px-4 pt-3.5 pb-24">
          {/* ===================== TAB 1: BATCHES & CLASS ROLL-CALL ===================== */}
          {activeTab === 'batches' && (
            <>
              {/* Institute Academic Hero */}
              <section className="overflow-hidden rounded-2xl border border-violet-200/80 bg-white shadow-2xs dark:border-violet-900/40 dark:bg-slate-900">
                <div className="bg-gradient-to-br from-violet-700 via-purple-700 to-indigo-800 px-4 py-4 text-white">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-violet-100">
                        {businessProfile?.businessSubType || data.examFocus}
                        {data.city ? ` · ${data.city}` : ''}
                      </div>
                      <h1 className="font-display mt-0.5 truncate text-lg font-extrabold">
                        {data.instituteName}
                      </h1>
                    </div>
                    <button
                      type="button"
                      onClick={openAddBatch}
                      className="touch-manipulation inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-white/20 px-2.5 text-xs font-bold text-white hover:bg-white/30"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>New Batch</span>
                    </button>
                  </div>

                  {/* Fee Collection Progress */}
                  <div className="mt-4">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-violet-100">
                        Fees Collected{' '}
                        <strong className="font-mono-num text-sm font-extrabold text-white tabular-nums">
                          {formatRs(totals.totalCollected)}
                        </strong>
                      </span>
                      <span className="font-mono-num text-violet-100 tabular-nums">
                        {totals.pct}% of {formatRs(totals.totalExpected)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-black/25">
                      <div
                        className="h-full rounded-full bg-white transition-all duration-300"
                        style={{ width: `${totals.pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* 4 Clean Institute KPIs */}
                <div className="grid grid-cols-4 divide-x divide-slate-100 py-3 text-center dark:divide-slate-800">
                  <div>
                    <div className="font-mono-num text-lg font-extrabold text-violet-700 tabular-nums dark:text-violet-400">
                      {data.batches.length}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Batches
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-num text-lg font-extrabold text-slate-900 tabular-nums dark:text-white">
                      {data.students.length}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Students
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-num text-lg font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
                      {totals.presentToday}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Present
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-num text-lg font-extrabold text-amber-600 tabular-nums dark:text-amber-400">
                      {totals.emiStudents}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      On EMI
                    </div>
                  </div>
                </div>
                {coachingCompliance && coachingCompliance.applied.length > 0 && (
                  <div className="border-t border-slate-100 bg-violet-50/70 px-4 py-2 text-[11px] font-semibold text-violet-900 dark:border-slate-800 dark:bg-violet-950/30 dark:text-violet-200">
                    Auto-Tax ({coachingCompliance.stateName}):{' '}
                    {coachingCompliance.applied
                      .map((it) => `${it.title} (${it.rateSummary})`)
                      .join(' · ')}
                  </div>
                )}
              </section>

              {/* Batches Grid (Tap to filter or edit) */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Your Batches ({data.batches.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSelectedBatchId('all')}
                    className={`text-xs font-semibold ${
                      selectedBatchId === 'all'
                        ? 'text-violet-600 underline dark:text-violet-400'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Show All Batches
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {batchSummaries.map(({ batch, count, presentToday, collected, pending }) => {
                    const active = selectedBatchId === batch.id;
                    return (
                      <div
                        key={batch.id}
                        className={`rounded-2xl border p-3.5 transition-all ${
                          active
                            ? 'border-violet-500 bg-violet-50/70 dark:border-violet-600 dark:bg-violet-950/35'
                            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedBatchId(active ? 'all' : batch.id)
                            }
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                              {batch.name}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                              <Clock className="h-3 w-3 shrink-0" />
                              <span className="truncate">{batch.timing}</span>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditBatch(batch)}
                            aria-label={`Edit ${batch.name}`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-xs dark:border-slate-800">
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            {count} Students · {presentToday}P Today
                          </span>
                          <span className="font-mono-num font-bold text-violet-700 tabular-nums dark:text-violet-400">
                            {formatRs(batch.defaultCourseFee)}{' '}
                            {batch.defaultFeeType === 'emi'
                              ? `(${batch.defaultInstallments} EMI)`
                              : batch.defaultFeeType === 'one_time'
                                ? '(1-Time)'
                                : '/mo'}
                          </span>
                        </div>
                        {(collected > 0 || pending > 0) && (
                          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            Collected {formatRs(collected)} · Due {formatRs(pending)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Daily Class Roll-Call for Selected Batch */}
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Today&apos;s Class Roll-Call ({visibleBatchStudents.length})
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {selectedBatchId === 'all'
                        ? 'All Batches'
                        : data.batches.find((b) => b.id === selectedBatchId)?.name}
                    </div>
                  </div>
                  {visibleBatchStudents.length > 0 && (
                    <button
                      type="button"
                      onClick={markBatchAllPresent}
                      className="touch-manipulation inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>All Present</span>
                    </button>
                  )}
                </div>

                {visibleBatchStudents.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-slate-500">
                    No students in this batch yet. Tap &ldquo;Add Student&rdquo; above to enroll.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {visibleBatchStudents.map((row) => (
                      <div
                        key={row.stu.id}
                        className="flex items-center justify-between gap-2.5 px-4 py-3"
                      >
                        <button
                          type="button"
                          onClick={() => openEditStudent(row.stu)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {row.stu.name}
                          </div>
                          <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                            {row.batch?.name} ·{' '}
                            {row.stu.feeType === 'emi'
                              ? `EMI ${row.paidInstallments}/${row.stu.totalInstallments}`
                              : row.stu.feeType === 'one_time'
                                ? 'One-Time'
                                : 'Monthly'}
                            {' · '}
                            {row.due <= 0 ? (
                              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                Fee Paid
                              </span>
                            ) : (
                              <span className="font-semibold text-rose-600 dark:text-rose-400">
                                Due {formatRs(row.due)}
                              </span>
                            )}
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {canInspectStaff && (
                            <button
                              type="button"
                              onClick={() =>
                                setInspectorState({ open: true, staffId: row.stu.id })
                              }
                              title={`Live View: ${row.stu.name} (Mobile & Desktop)`}
                              aria-label={`Live View ${row.stu.name}`}
                              className="touch-manipulation flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            >
                              <MonitorSmartphone className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {(['P', 'A', 'L'] as const).map((code) => {
                            const active = row.todayStatus === code;
                            return (
                              <button
                                key={code}
                                type="button"
                                onClick={() => markStudentAttendance(row.stu.id, code)}
                                className={`touch-manipulation flex h-9 w-9 items-center justify-center rounded-lg border text-xs font-bold transition-all active:scale-95 ${
                                  active
                                    ? code === 'P'
                                      ? 'border-emerald-600 bg-emerald-600 text-white'
                                      : code === 'A'
                                        ? 'border-rose-600 bg-rose-600 text-white'
                                        : 'border-amber-500 bg-amber-500 text-white'
                                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                {code}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {/* ===================== TAB 2: FEES & EMI TRACKER ===================== */}
          {activeTab === 'fees' && (
            <>
              <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Total Fees Pending (EMI + One-Time + Monthly)
                    </div>
                    <div className="font-mono-num mt-1 text-2xl font-extrabold text-rose-600 tabular-nums dark:text-rose-400">
                      {formatRs(totals.totalPending)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAddStudent()}
                    className="touch-manipulation inline-flex h-9 items-center gap-1 rounded-xl bg-violet-600 px-3 text-xs font-bold text-white hover:bg-violet-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Enroll</span>
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-3 divide-x divide-slate-100 rounded-xl border border-slate-100 bg-slate-50 py-2.5 text-center dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/50">
                  <div>
                    <div className="font-mono-num text-sm font-bold text-slate-900 tabular-nums dark:text-white">
                      {formatRs(totals.totalExpected)}
                    </div>
                    <div className="text-[11px] text-slate-500">Course Fees</div>
                  </div>
                  <div>
                    <div className="font-mono-num text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                      {formatRs(totals.totalCollected)}
                    </div>
                    <div className="text-[11px] text-slate-500">Collected</div>
                  </div>
                  <div>
                    <div className="font-mono-num text-sm font-bold text-violet-700 tabular-nums dark:text-violet-400">
                      {totals.emiStudents} / {totals.oneTimeStudents}
                    </div>
                    <div className="text-[11px] text-slate-500">EMI / 1-Time</div>
                  </div>
                </div>

                {/* Fee Mode Filter */}
                <div className="mt-3 flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  {(
                    [
                      ['all', 'All'],
                      ['due', 'Pending Due'],
                      ['emi', 'EMI Plan'],
                      ['one_time', 'One-Time'],
                      ['monthly', 'Monthly'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setFeeFilter(k)}
                      className={`touch-manipulation shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                        feeFilter === k
                          ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-950 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </section>

              {/* Student Fee & EMI Cards */}
              <div className="space-y-3">
                {visibleFeeStudents.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white px-4 py-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                    No students match this fee filter.
                  </div>
                ) : (
                  visibleFeeStudents.map((row) => {
                    const pct =
                      row.stu.totalFee > 0
                        ? Math.min(100, Math.round((row.paid / row.stu.totalFee) * 100))
                        : 0;
                    const isOpen = collectStudentId === row.stu.id;
                    return (
                      <article
                        key={row.stu.id}
                        className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <h3 className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                                {row.stu.name}
                              </h3>
                              <span className="text-xs font-semibold text-violet-700 dark:text-violet-400">
                                {row.stu.feeType === 'emi'
                                  ? `EMI (${row.paidInstallments}/${row.stu.totalInstallments})`
                                  : row.stu.feeType === 'one_time'
                                    ? 'One-Time'
                                    : 'Monthly'}
                              </span>
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {row.batch?.name} · Roll #{row.stu.rollNo}
                              {row.stu.phone ? ` · ${row.stu.phone}` : ''}
                            </div>
                          </div>
                          <div className="text-right">
                            <div
                              className={`font-mono-num text-sm font-extrabold tabular-nums ${
                                row.due > 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {row.due > 0 ? `${formatRs(row.due)} Due` : 'Paid Full'}
                            </div>
                            <div className="font-mono-num text-[11px] text-slate-500 tabular-nums">
                              {formatRs(row.paid)} / {formatRs(row.stu.totalFee)}
                            </div>
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full transition-all ${
                              row.due <= 0 ? 'bg-emerald-500' : 'bg-violet-600'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        {row.stu.feeType === 'emi' && row.due > 0 && (
                          <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                            Next EMI:{' '}
                            <strong className="font-mono-num">
                              {formatRs(row.nextPaySuggested)}
                            </strong>{' '}
                            · Due {row.stu.nextDueDate}
                          </div>
                        )}

                        <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                          {row.due > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                if (isOpen) {
                                  setCollectStudentId(null);
                                } else {
                                  setCollectStudentId(row.stu.id);
                                  setCollectAmt(String(row.nextPaySuggested || row.due));
                                  setCollectNote('');
                                }
                              }}
                              className="touch-manipulation inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-3 text-xs font-bold text-white hover:bg-violet-700"
                            >
                              <IndianRupee className="h-3.5 w-3.5" />
                              <span>
                                {row.stu.feeType === 'emi'
                                  ? `Pay EMI (${formatRs(row.nextPaySuggested)})`
                                  : `Collect ${formatRs(row.due)}`}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setReceiptStudentId(row.stu.id)}
                            className="touch-manipulation inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <Receipt className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Receipt</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditStudent(row.stu)}
                            aria-label={`Edit ${row.stu.name}`}
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {isOpen && (
                          <form
                            onSubmit={(e) => handleCollectFee(e, row)}
                            className="mt-3 space-y-2 rounded-xl border border-violet-200 bg-violet-50/70 p-3 dark:border-violet-900/50 dark:bg-violet-950/30"
                          >
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="number"
                                inputMode="numeric"
                                min={1}
                                required
                                value={collectAmt}
                                onChange={(e) => setCollectAmt(e.target.value)}
                                placeholder="Fee Amount ₹"
                                className="h-10 rounded-xl border border-violet-200 bg-white px-3 font-mono-num text-sm font-bold text-slate-900 dark:border-violet-800 dark:bg-slate-900 dark:text-white"
                              />
                              <div className="grid grid-cols-3 gap-1 rounded-xl bg-white p-1 dark:bg-slate-900">
                                {(['UPI', 'Cash', 'Card'] as const).map((m) => (
                                  <button
                                    key={m}
                                    type="button"
                                    onClick={() => setCollectMode(m)}
                                    className={`rounded-lg text-[11px] font-bold ${
                                      collectMode === m
                                        ? 'bg-violet-600 text-white'
                                        : 'text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    {m}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={collectNote}
                                onChange={(e) => setCollectNote(e.target.value)}
                                placeholder="Receipt note (optional)"
                                className="h-9 min-w-0 flex-1 rounded-xl border border-violet-200 bg-white px-3 text-xs text-slate-900 dark:border-violet-800 dark:bg-slate-900 dark:text-white"
                              />
                              <button
                                type="submit"
                                className="h-9 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white"
                              >
                                Save Fee
                              </button>
                            </div>
                          </form>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            </>
          )}

          {/* ===================== TAB 3: INSTITUTE LEDGER ===================== */}
          {activeTab === 'ledger' && (
            <>
              <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Institute Net Surplus
                    </div>
                    <div className="font-mono-num mt-0.5 text-2xl font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
                      {formatRs(totals.netSurplus)}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      Fees {formatRs(totals.totalCollected)} − Expenses{' '}
                      {formatRs(totals.totalExpenses)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpOpen((v) => !v)}
                    className="touch-manipulation inline-flex h-10 items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 text-xs font-bold text-white hover:bg-violet-700"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add Expense</span>
                  </button>
                </div>

                {expOpen && (
                  <form
                    onSubmit={handleAddExpense}
                    className="mt-4 space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800"
                  >
                    <input
                      type="text"
                      required
                      value={expTitle}
                      onChange={(e) => setExpTitle(e.target.value)}
                      placeholder="e.g. Hall Rent, Test Paper Xerox, Faculty Pay"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={expCategory}
                        onChange={(e) =>
                          setExpCategory(e.target.value as CoachingExpense['category'])
                        }
                        className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                      >
                        <option value="Notes & Print">Notes &amp; Print</option>
                        <option value="Rent">Hall / Class Rent</option>
                        <option value="Faculty">Faculty Payment</option>
                        <option value="Electricity">Electricity / WiFi</option>
                        <option value="Marketing">Banner / Ads</option>
                        <option value="Other">Other</option>
                      </select>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        required
                        value={expAmount}
                        onChange={(e) => setExpAmount(e.target.value)}
                        placeholder="Amount ₹"
                        className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono-num text-sm font-bold dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                    <button
                      type="submit"
                      className="h-10 w-full rounded-xl bg-slate-900 text-xs font-bold text-white dark:bg-violet-600"
                    >
                      Save Expense
                    </button>
                  </form>
                )}
              </section>

              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <div className="border-b border-slate-100 px-4 py-3 text-xs font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                  Recent Fee Collections ({data.payments.length})
                </div>
                {data.payments.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-slate-500">
                    No fee payments recorded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.payments.map((p) => {
                      const stu = data.students.find((s) => s.id === p.studentId);
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 px-4 py-3"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                              {stu?.name || 'Student'}
                            </div>
                            <div className="text-xs text-slate-500">
                              {p.date} · {p.mode}
                              {p.note ? ` · ${p.note}` : ''}
                            </div>
                          </div>
                          <div className="font-mono-num shrink-0 text-sm font-bold text-emerald-600 tabular-nums">
                            + {formatRs(p.amount)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {data.expenses.length > 0 && (
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                  <div className="border-b border-slate-100 px-4 py-3 text-xs font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                    Institute Expenses ({data.expenses.length})
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.expenses.map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between gap-2 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {ex.title}
                          </div>
                          <div className="text-xs text-slate-500">
                            {ex.category} · {ex.date}
                          </div>
                        </div>
                        <div className="font-mono-num shrink-0 text-sm font-bold text-rose-600 tabular-nums">
                          − {formatRs(ex.amount)}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {/* ===================== TAB 4: PROFILE & SWITCHER ===================== */}
          {activeTab === 'profile' && (
            <div className="space-y-3.5">
              <section className="rounded-[28px] border border-slate-200/90 bg-white p-5 shadow-[0_14px_38px_-24px_rgba(15,23,42,0.18)] dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white ring-4 ring-violet-500/15">
                    <GraduationCap className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display truncate text-[20px] font-bold tracking-tight text-slate-900 dark:text-white">
                      {data.instituteName}
                    </h2>
                    <p className="mt-0.5 truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                      Coaching · {data.examFocus || 'All Exams'}
                    </p>
                    {cloudProfileBridge?.isConnected &&
                      cloudProfileBridge.activeJoinCode && (
                        <button
                          type="button"
                          onClick={() => setProfileEditOpen(true)}
                          className="mt-1 inline-flex items-center gap-1 truncate font-mono text-[11px] font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                        >
                          <span className="h-2 w-2 rounded-full bg-emerald-500" />
                          <span>Online · {cloudProfileBridge.activeJoinCode}</span>
                        </button>
                      )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setProfileEditOpen(true)}
                    className="touch-manipulation inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-slate-200/90 bg-slate-50/90 px-3.5 text-xs font-bold text-slate-800 transition-all hover:bg-slate-100 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[#ff2b7a]" />
                    <span>Edit</span>
                  </button>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Exam / Course
                      </div>
                      <div className="mt-0.5 truncate text-[13.5px] font-bold text-slate-900 dark:text-white">
                        {data.examFocus || 'General Coaching'}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Location
                      </div>
                      <div className="mt-0.5 truncate text-[13.5px] font-bold text-slate-900 dark:text-white">
                        {data.city || 'Tap Edit to add city'}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800/80">
                    <div className="min-w-0 truncate text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {coachingCompliance && coachingCompliance.applied.length > 0
                        ? `Applied: ${coachingCompliance.applied.map((a) => a.shortLabel).join(' · ')}`
                        : 'Batches, Students & EMI Fees'}
                    </div>
                    <button
                      type="button"
                      onClick={() => setProfileEditOpen(true)}
                      className="touch-manipulation shrink-0 text-[11.5px] font-bold text-[#ff2b7a] hover:underline"
                    >
                      Edit Details
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 pt-3.5 text-center dark:divide-slate-800 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setActiveTab('batches')}
                    className="touch-manipulation px-1.5"
                  >
                    <span className="font-mono-num block text-[15px] font-bold text-slate-900 tabular-nums dark:text-white">
                      {data.batches.length}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">Batches</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('batches')}
                    className="touch-manipulation px-1.5"
                  >
                    <span className="font-mono-num block text-[15px] font-bold text-violet-600 tabular-nums dark:text-violet-400">
                      {data.students.length}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">Students</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('fees')}
                    className="touch-manipulation px-1.5"
                  >
                    <span className="font-mono-num block text-[15px] font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                      {formatRs(
                        data.payments.reduce((s, p) => s + (p.amount || 0), 0)
                      )}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">Fees Collected</span>
                  </button>
                </div>
              </section>

              <FloatingProfileEditPopup
                open={profileEditOpen}
                onClose={() => setProfileEditOpen(false)}
                mode="business"
                businessTypeId="coaching"
                primaryLabel="Coaching / Tuition Name"
                primaryPlaceholder="जैसे: Udaan PSC Academy / Bright Tuition"
                typeLabel="Exam / Course Category"
                typePlaceholder="जैसे: PSC / UPSC, Railway / SSC, NEET / JEE"
                cityLabel="City / District"
                ownerLabel="Director / Teacher Name"
                initialValues={{
                  primaryName: data.instituteName,
                  businessType: data.examFocus || '',
                  city: data.city || '',
                  ownerName: data.ownerName || '',
                  phone: cloudProfileBridge?.defaultPhone || '',
                }}
                businessProfile={businessProfile}
                showPhone={true}
                showOwnerName={true}
                showCity={true}
                showType={true}
                onSwitchBusiness={onSwitchBusiness}
                cloudBridge={cloudProfileBridge}
                saveButtonLabel="Save Institute Profile"
                onSave={(vals) => {
                  persist({
                    ...data,
                    instituteName: vals.primaryName || data.instituteName,
                    examFocus: vals.businessType || data.examFocus,
                    city: vals.city || '',
                    ownerName: vals.ownerName || data.ownerName,
                  });
                  if (businessProfile && onUpdateBusinessProfile) {
                    onUpdateBusinessProfile({
                      ...businessProfile,
                      ...(vals.rulesPatch || {}),
                      businessDisplayName:
                        vals.primaryName || businessProfile.businessDisplayName,
                      businessSubType:
                        vals.businessType || businessProfile.businessSubType,
                      district: vals.city || '',
                      updatedAt: Date.now(),
                    });
                  }
                  setProfileEditOpen(false);
                  showToast('Institute profile saved');
                }}
              />

              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={onSwitchBusiness}
                  className="touch-manipulation flex min-h-[54px] w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-400">
                    <ArrowLeftRight className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      Switch Business System
                    </div>
                    <div className="text-xs text-slate-500">
                      Open Shop, Landlord, Hotel/Restaurant or Contractor
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </button>

                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="touch-manipulation flex min-h-[54px] w-full items-center gap-3 px-4 py-3 text-left hover:bg-rose-50/70 dark:hover:bg-rose-950/30"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                    <LogOut className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                      Sign Out
                    </div>
                    <div className="truncate text-xs text-slate-500">
                      Return to Welcome screen
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-rose-400" />
                </button>
              </section>
            </div>
          )}
        </div>
      </main>

      {/* Fixed 4-Tab Coaching Bottom Navigation */}
      <nav
        aria-label="Coaching navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe dark:border-slate-800 dark:bg-slate-900/95"
      >
        <div className="mx-auto grid h-14 max-w-2xl grid-cols-4">
          {(
            [
              ['batches', 'Batches', Layers],
              ['fees', 'Fees & EMI', IndianRupee],
              ['ledger', 'Ledger', Wallet],
              ['profile', 'Profile', UserCircle2],
            ] as Array<[CoachingTab, string, React.ComponentType<{ className?: string }>]>
          ).map(([k, lbl, Icon]) => (
            <button
              key={k}
              type="button"
              onClick={() => setActiveTab(k)}
              className={`touch-manipulation flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                activeTab === k
                  ? 'text-violet-700 dark:text-violet-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{lbl}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Add / Edit Batch Floating Popup */}
      {batchModalOpen && (
        <FloatingPopupOverlay
          onClose={() => setBatchModalOpen(false)}
          ariaLabel={editingBatchId ? 'Edit Batch' : 'Create New Batch'}
        >
          <form
            onSubmit={handleSaveBatch}
            className="flex w-full flex-col items-center gap-2.5"
          >
            <FloatingHeaderRow
              onBack={() => setBatchModalOpen(false)}
              title={editingBatchId ? 'Edit Batch' : 'Create New Batch'}
            />

            <FloatingFieldPill label="Batch Name *">
              <input
                type="text"
                required
                value={bName}
                onChange={(e) => setBName(e.target.value)}
                placeholder="e.g. Railway NTPC Morning Batch"
                className={FLOATING_INPUT_CLASS}
              />
            </FloatingFieldPill>

            <div className="grid w-full grid-cols-2 gap-2">
              <FloatingFieldPill label="Exam / Course" compact>
                <select
                  value={bExam}
                  onChange={(e) => setBExam(e.target.value)}
                  className={FLOATING_SELECT_CLASS}
                >
                  {COACHING_EXAM_PRESETS.map((p) => (
                    <option key={p.id} value={p.label}>
                      {p.label}
                    </option>
                  ))}
                  <option value={data.examFocus}>{data.examFocus}</option>
                </select>
              </FloatingFieldPill>
              <FloatingFieldPill label="Timing" compact>
                <input
                  type="text"
                  value={bTiming}
                  onChange={(e) => setBTiming(e.target.value)}
                  placeholder="7:00 AM – 9:30 AM"
                  className={FLOATING_INPUT_CLASS}
                />
              </FloatingFieldPill>
            </div>

            <div className="grid w-full grid-cols-3 gap-1.5">
              {(
                [
                  ['emi', 'EMI Plan'],
                  ['one_time', 'One-Time'],
                  ['monthly', 'Monthly'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setBFeeType(k)}
                  className={floatingPillToggleClass(bFeeType === k)}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="grid w-full grid-cols-2 gap-2">
              <FloatingFieldPill label="Fee (₹)" compact>
                <input
                  type="number"
                  inputMode="numeric"
                  value={bFee}
                  onChange={(e) => setBFee(e.target.value)}
                  className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                />
              </FloatingFieldPill>
              {bFeeType === 'emi' ? (
                <FloatingFieldPill label="EMIs" compact>
                  <input
                    type="number"
                    min={2}
                    max={12}
                    value={bInstallments}
                    onChange={(e) => setBInstallments(e.target.value)}
                    className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                  />
                </FloatingFieldPill>
              ) : (
                <FloatingFieldPill label="Faculty" compact>
                  <input
                    type="text"
                    value={bTeacher}
                    onChange={(e) => setBTeacher(e.target.value)}
                    placeholder="Faculty name"
                    className={FLOATING_INPUT_CLASS}
                  />
                </FloatingFieldPill>
              )}
            </div>

            <FloatingPrimaryCta
              type="submit"
              label={editingBatchId ? 'Save Batch' : 'Create Batch'}
            />

            <div className="flex flex-wrap items-center justify-center gap-2">
              {editingBatchId && data.batches.length > 1 && (
                <FloatingSecondaryPill
                  danger
                  onClick={() => handleDeleteBatch(editingBatchId)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </FloatingSecondaryPill>
              )}
              <FloatingSecondaryPill onClick={() => setBatchModalOpen(false)}>
                Cancel
              </FloatingSecondaryPill>
            </div>
          </form>
        </FloatingPopupOverlay>
      )}

      {/* Enroll / Edit Student Floating Popup */}
      {studentModalOpen && (
        <FloatingPopupOverlay
          onClose={() => setStudentModalOpen(false)}
          ariaLabel={editingStudentId ? 'Edit Student' : 'Enroll New Student'}
        >
          <form
            onSubmit={handleSaveStudent}
            className="flex w-full flex-col items-center gap-2.5"
          >
            <FloatingHeaderRow
              onBack={() => setStudentModalOpen(false)}
              title={editingStudentId ? 'Edit Student' : 'Enroll New Student'}
            />

            <FloatingFieldPill label="Student Full Name *">
              <input
                type="text"
                required
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                placeholder="e.g. Aman Kumar"
                className={FLOATING_INPUT_CLASS}
              />
            </FloatingFieldPill>

            <div className="grid w-full grid-cols-2 gap-2">
              <FloatingFieldPill label="Student Mobile" compact>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={sPhone}
                  onChange={(e) => setSPhone(e.target.value)}
                  placeholder="10-digit mobile"
                  className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                />
              </FloatingFieldPill>
              <FloatingFieldPill label="Select Batch *" compact>
                <select
                  value={sBatchId}
                  onChange={(e) => {
                    setSBatchId(e.target.value);
                    const picked = data.batches.find(
                      (b) => b.id === e.target.value
                    );
                    if (picked && !editingStudentId) {
                      setSFeeType(picked.defaultFeeType);
                      setSTotalFee(String(picked.defaultCourseFee));
                      setSInstallments(String(picked.defaultInstallments));
                    }
                  }}
                  className={FLOATING_SELECT_CLASS}
                >
                  {data.batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </FloatingFieldPill>
            </div>

            <div className="grid w-full grid-cols-3 gap-1.5">
              {(
                [
                  ['emi', 'EMI Plan'],
                  ['one_time', 'One-Time'],
                  ['monthly', 'Monthly'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSFeeType(k)}
                  className={floatingPillToggleClass(sFeeType === k)}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="grid w-full grid-cols-2 gap-2">
              <FloatingFieldPill
                label={
                  sFeeType === 'monthly' ? 'Monthly Fee (₹)' : 'Course Fee (₹)'
                }
                compact
              >
                <input
                  type="number"
                  inputMode="numeric"
                  value={sTotalFee}
                  onChange={(e) => setSTotalFee(e.target.value)}
                  className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                />
              </FloatingFieldPill>
              {sFeeType === 'emi' ? (
                <FloatingFieldPill label="Total EMIs" compact>
                  <input
                    type="number"
                    min={2}
                    max={12}
                    value={sInstallments}
                    onChange={(e) => setSInstallments(e.target.value)}
                    className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                  />
                </FloatingFieldPill>
              ) : (
                <FloatingFieldPill label="Parent Phone" compact>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={sParentPhone}
                    onChange={(e) => setSParentPhone(e.target.value)}
                    placeholder="Parent mobile"
                    className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                  />
                </FloatingFieldPill>
              )}
            </div>

            {sFeeType === 'emi' &&
              Number(sTotalFee) > 0 &&
              Number(sInstallments) > 0 && (
                <div className="w-full rounded-full border border-white/85 bg-white/90 px-4 py-2 text-center text-[11.5px] font-semibold text-slate-700 shadow-sm backdrop-blur-xl">
                  <BookOpen className="mr-1 inline h-3.5 w-3.5 text-[#ff2b7a]" />
                  {Number(sInstallments)} EMIs of{' '}
                  <span className="font-mono-num font-extrabold text-[#ff2b7a]">
                    {formatRs(
                      Math.ceil(Number(sTotalFee) / Number(sInstallments))
                    )}
                  </span>
                </div>
              )}

            {!editingStudentId && (
              <div className="grid w-full grid-cols-2 gap-2">
                <FloatingFieldPill label="Paid Today (₹)" compact>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={sFirstPayment}
                    onChange={(e) => setSFirstPayment(e.target.value)}
                    placeholder="Optional"
                    className={`${FLOATING_INPUT_CLASS} font-mono-num`}
                  />
                </FloatingFieldPill>
                <FloatingFieldPill label="Next Due Date" compact>
                  <input
                    type="date"
                    value={sNextDue}
                    onChange={(e) => setSNextDue(e.target.value)}
                    className={`${FLOATING_INPUT_CLASS} font-mono-num text-[12px]`}
                  />
                </FloatingFieldPill>
              </div>
            )}

            <FloatingPrimaryCta
              type="submit"
              label={editingStudentId ? 'Save Student' : 'Enroll Student'}
            />

            <div className="flex flex-wrap items-center justify-center gap-2">
              {editingStudentId && (
                <FloatingSecondaryPill
                  danger
                  onClick={() => handleDeleteStudent(editingStudentId)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </FloatingSecondaryPill>
              )}
              <FloatingSecondaryPill onClick={() => setStudentModalOpen(false)}>
                Cancel
              </FloatingSecondaryPill>
            </div>
          </form>
        </FloatingPopupOverlay>
      )}

      {/* Fee Receipt Floating Popup */}
      {activeReceiptRow && (
        <FloatingPopupOverlay
          onClose={() => setReceiptStudentId(null)}
          ariaLabel={`Fee Receipt · ${activeReceiptRow.stu.name}`}
        >
          <FloatingHeaderRow
            onBack={() => setReceiptStudentId(null)}
            title={`Fee Receipt · ${activeReceiptRow.stu.name}`}
          />
          <pre className="w-full whitespace-pre-wrap rounded-3xl border border-white/90 bg-white/94 p-4 font-mono text-xs leading-relaxed text-slate-800 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl">
            {receiptText}
          </pre>
          <FloatingPrimaryCta
            onClick={async () => {
              try {
                if (navigator.share) {
                  await navigator.share({
                    title: `Fee Receipt - ${activeReceiptRow.stu.name}`,
                    text: receiptText,
                  });
                } else {
                  await navigator.clipboard.writeText(receiptText);
                  showToast('Fee receipt copied');
                }
              } catch {
                // ignore
              }
            }}
            label="Share / Copy Fee Receipt"
          />
          <FloatingSecondaryPill onClick={() => setReceiptStudentId(null)}>
            Close
          </FloatingSecondaryPill>
        </FloatingPopupOverlay>
      )}

      {canInspectStaff && inspectorState.open && (
        <DeveloperStaffInspectorModal
          isOpen={inspectorState.open}
          onClose={() => setInspectorState({ open: false })}
          businessName={data.instituteName}
          businessCategoryLabel={businessProfile?.businessSubType || data.examFocus || 'Coaching'}
          businessProfile={businessProfile}
          entries={inspectorEntries}
          initialStaffId={inspectorState.staffId}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onOpenCreateStaff={() => openAddStudent()}
          onOpenSyncSandbox={onOpenSyncSandbox}
          onCommitAccountChange={(studentId, updatedAccount, options) => {
            setData((prev) => {
              const next = applyInspectorAccountToCoaching(
                prev,
                studentId,
                updatedAccount,
                options
              );
              saveCoachingWorkspace(next);
              return next;
            });
          }}
          cloudJoinCode={cloudProfileBridge?.activeJoinCode || ''}
          isCloudConnected={Boolean(cloudProfileBridge?.isConnected)}
        />
      )}
    </div>
  );
};
