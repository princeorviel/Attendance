import {
  Account,
  AttendanceStatus,
  BusinessSetupProfile,
  DayEntry,
  MoneyEntry,
  SalaryRule,
} from '../types';
import {
  CoachingWorkspaceData,
  ContractorWorkspaceData,
  HospitalityWorkspaceData,
  LandlordWorkspaceData,
  TransportWorkspaceData,
} from './workspaceStore';
import { calculateMonthSummary, formatRs } from './hazri';

export type InspectorSourceType =
  | 'account'
  | 'hospitality'
  | 'landlord'
  | 'coaching'
  | 'contractor'
  | 'transport';

export interface InspectorStaffEntry {
  id: string;
  name: string;
  roleBadge: string;
  phone?: string;
  subtitle: string;
  todayStatus?: AttendanceStatus;
  sourceType: InspectorSourceType;
  account: Account;
  salaryRule?: SalaryRule;
  stats: {
    presentDays: number;
    halfDays: number;
    absentDays: number;
    baseAmount: number;
    paidOrAdvance: number;
    netAmount: number;
  };
}

function getCurrentMonthKey(year?: number, monthIndex?: number): string {
  const now = new Date();
  const y = year ?? now.getFullYear();
  const m = (monthIndex ?? now.getMonth()) + 1;
  return `${y}-${String(m).padStart(2, '0')}`;
}

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function getProfileLocation(profile?: BusinessSetupProfile | null): string {
  if (!profile) return '';
  return [profile.district, profile.stateName].filter(Boolean).join(', ');
}

/**
 * 1) Shop, Factory, Office, Company, Clinic / Other (uses native Account[])
 */
export function accountsToInspectorEntries(
  accounts: Account[],
  _businessName: string,
  businessProfile: BusinessSetupProfile | null | undefined,
  year: number,
  monthIndex: number,
  todayKey: string,
  upToDate: string,
  options?: { useStaffSelfRecords?: boolean }
): InspectorStaffEntry[] {
  const hasExplicitOwner = accounts.some((a) => a.roleLabel === 'owner');
  const staffOnly = accounts.filter((a) => a.roleLabel !== 'owner');
  const list = hasExplicitOwner
    ? staffOnly
    : staffOnly.length > 0
      ? staffOnly
      : accounts;

  return list.map((acct) => {
    const viewAcct: Account = options?.useStaffSelfRecords
      ? {
          ...acct,
          days: { ...(acct.selfDays || {}) },
          money: Array.isArray(acct.selfMoney) ? [...acct.selfMoney] : [],
          sal:
            acct.selfSal && Object.keys(acct.selfSal).length > 0
              ? { ...(acct.sal || {}), ...acct.selfSal }
              : { ...(acct.sal || {}) },
        }
      : acct;
    const calc = calculateMonthSummary(viewAcct, year, monthIndex, upToDate, todayKey);
    const todayStatus = viewAcct.days?.[todayKey]?.s || '';
    const baseSal = calc.salary || calc.lastKnownSalary || 0;
    const rateLabel =
      calc.salaryRule.customDailyRate && calc.salaryRule.customDailyRate > 0
        ? `${formatRs(calc.salaryRule.customDailyRate)}/day`
        : baseSal > 0
          ? `${formatRs(baseSal)}/mo`
          : 'Salary not set';

    const enrichedAccount: Account = {
      ...viewAcct,
      workplaceType:
        acct.workplaceType ||
        businessProfile?.businessSubType ||
        businessProfile?.businessTypeLabel ||
        '',
      workplaceLocation:
        acct.workplaceLocation || getProfileLocation(businessProfile),
    };

    return {
      id: acct.id,
      name: acct.name,
      roleBadge: acct.post || (acct.roleLabel === 'manager' ? 'Manager' : 'Staff'),
      phone: acct.ph || '',
      subtitle: rateLabel,
      todayStatus,
      sourceType: 'account',
      account: enrichedAccount,
      stats: {
        presentDays: calc.counts.P,
        halfDays: calc.counts.H,
        absentDays: calc.counts.A,
        baseAmount: baseSal,
        paidOrAdvance: calc.totalAdvance + calc.totalPayment,
        netAmount: calc.netBalance,
      },
    };
  });
}

/**
 * 2) Hotel / Lodge / Restaurant / Cafe / Dhaba (HospitalityWorkspace)
 */
export function hospitalityTeamToInspectorEntries(
  data: HospitalityWorkspaceData,
  businessProfile?: BusinessSetupProfile | null
): InspectorStaffEntry[] {
  const mk = getCurrentMonthKey();
  const today = getTodayKey();

  return data.team.map((member, idx) => {
    const days: Record<string, DayEntry> = {};
    let presentDays = 0;
    let halfDays = 0;
    let absentDays = 0;

    for (const [dateKey, st] of Object.entries(member.attendance || {})) {
      days[dateKey] = { s: st };
      if (dateKey.startsWith(mk)) {
        if (st === 'P') presentDays += 1;
        else if (st === 'H') halfDays += 1;
        else if (st === 'A') absentDays += 1;
      }
    }

    const money: MoneyEntry[] = [];
    if (member.advanceTotal > 0) {
      money.push({
        id: 1000 + idx,
        t: 'adv',
        a: member.advanceTotal,
        d: today,
        n: `${member.department} Advance`,
      });
    }
    if (member.tipsEarned > 0) {
      money.push({
        id: 2000 + idx,
        t: 'pay',
        a: member.tipsEarned,
        d: today,
        n: 'Tips / Bonus Paid',
      });
    }

    const monthlySal =
      member.salaryType === 'daily'
        ? Math.round((member.dailyRate || 0) * 26)
        : member.monthlySalary || 0;

    const account: Account = {
      id: member.id,
      name: member.name,
      ph: member.phone || '',
      post: member.post || `${member.department} · ${member.shift} Shift`,
      workplaceType: businessProfile?.businessSubType || data.venueType || 'Hotel / Lodge',
      workplaceLocation: data.city || getProfileLocation(businessProfile),
      roleLabel: 'staff',
      days,
      money,
      sal: monthlySal > 0 ? { [mk]: monthlySal } : {},
    };

    const salaryRule: SalaryRule | undefined =
      member.salaryType === 'daily' && member.dailyRate
        ? { basis: 'custom_days', customDays: 26, customDailyRate: member.dailyRate }
        : undefined;

    const rateLabel =
      member.salaryType === 'daily' && member.dailyRate
        ? `${formatRs(member.dailyRate)}/day`
        : `${formatRs(member.monthlySalary)}/mo`;

    return {
      id: member.id,
      name: member.name,
      roleBadge: `${member.post || member.department} · ${member.shift}`,
      phone: member.phone || '',
      subtitle: rateLabel,
      todayStatus: member.attendance?.[today] || '',
      sourceType: 'hospitality',
      account,
      salaryRule,
      stats: {
        presentDays,
        halfDays,
        absentDays,
        baseAmount: monthlySal,
        paidOrAdvance: member.advanceTotal,
        netAmount: Math.max(0, monthlySal - member.advanceTotal),
      },
    };
  });
}

/**
 * 3) Landlord / PG / Hostel / Rental Lodge (LandlordWorkspace)
 */
export function landlordRoomsToInspectorEntries(
  data: LandlordWorkspaceData,
  businessProfile?: BusinessSetupProfile | null
): InspectorStaffEntry[] {
  const mk = getCurrentMonthKey();

  return data.rooms
    .filter((r) => r.occupied && r.tenantName.trim())
    .map((room, idx) => {
      const roomPayments = data.payments.filter((p) => p.roomId === room.id);
      const monthPaid = roomPayments
        .filter((p) => p.monthKey === mk)
        .reduce((sum, p) => sum + (p.amount || 0), 0);

      const elecUnits = Math.max(0, (room.currMeterReading || 0) - (room.prevMeterReading || 0));
      const elecBill = Math.round(elecUnits * (room.meterRatePerUnit || 0));
      const totalMonthly = (room.monthlyRent || 0) + elecBill + (room.waterOrMaintCharge || 0);

      const money: MoneyEntry[] = roomPayments.map((p, pIdx) => ({
        id: 3000 + idx * 100 + pIdx,
        t: 'pay',
        a: p.amount,
        d: p.date,
        n: `${room.roomNo} Rent (${p.mode})${p.note ? ` · ${p.note}` : ''}`,
      }));

      const account: Account = {
        id: room.id,
        name: room.tenantName,
        ph: room.tenantPhone || '',
        post: `${room.roomNo} · ${room.unitType} (${room.floor})`,
        workplaceType: businessProfile?.businessSubType || data.propertyType || 'PG / Rental Lodge',
        workplaceLocation: data.city || getProfileLocation(businessProfile),
        roleLabel: 'staff',
        days: {},
        money,
        sal: totalMonthly > 0 ? { [mk]: totalMonthly } : {},
      };

      return {
        id: room.id,
        name: room.tenantName,
        roleBadge: `${room.roomNo} · ${room.unitType}`,
        phone: room.tenantPhone || '',
        subtitle: `${formatRs(room.monthlyRent)}/mo Rent`,
        sourceType: 'landlord',
        account,
        stats: {
          presentDays: 0,
          halfDays: 0,
          absentDays: 0,
          baseAmount: totalMonthly,
          paidOrAdvance: monthPaid,
          netAmount: Math.max(0, totalMonthly - monthPaid),
        },
      };
    });
}

/**
 * 4) Coaching / Tuition / Institute / School (CoachingWorkspace)
 */
export function coachingStudentsToInspectorEntries(
  data: CoachingWorkspaceData,
  businessProfile?: BusinessSetupProfile | null
): InspectorStaffEntry[] {
  const mk = getCurrentMonthKey();
  const today = getTodayKey();
  const batchById = new Map(data.batches.map((b) => [b.id, b]));

  return data.students.map((stu, idx) => {
    const batch = batchById.get(stu.batchId);
    const days: Record<string, DayEntry> = {};
    let presentDays = 0;
    let absentDays = 0;

    for (const [dateKey, st] of Object.entries(stu.attendance || {})) {
      days[dateKey] = { s: st };
      if (dateKey.startsWith(mk)) {
        if (st === 'P') presentDays += 1;
        else if (st === 'A') absentDays += 1;
      }
    }

    const stuPayments = data.payments.filter((p) => p.studentId === stu.id);
    const totalPaid = stuPayments.reduce((s, p) => s + (p.amount || 0), 0);
    const money: MoneyEntry[] = stuPayments.map((p, pIdx) => ({
      id: 4000 + idx * 100 + pIdx,
      t: 'pay',
      a: p.amount,
      d: p.date,
      n: `Fee (${p.mode})${p.installmentNo ? ` · EMI #${p.installmentNo}` : ''}`,
    }));

    const account: Account = {
      id: stu.id,
      name: stu.name,
      ph: stu.phone || '',
      post: `${batch?.name || 'Student'} · Roll ${stu.rollNo}`,
      workplaceType: businessProfile?.businessSubType || data.examFocus || 'Coaching / Institute',
      workplaceLocation: data.city || getProfileLocation(businessProfile),
      roleLabel: 'staff',
      days,
      money,
      sal: stu.totalFee > 0 ? { [mk]: stu.totalFee } : {},
    };

    return {
      id: stu.id,
      name: stu.name,
      roleBadge: `${batch?.name || 'Batch'} · #${stu.rollNo}`,
      phone: stu.phone || '',
      subtitle: `${formatRs(stu.totalFee)} (${stu.feeType === 'monthly' ? 'Monthly' : stu.feeType.toUpperCase()})`,
      todayStatus: stu.attendance?.[today] || '',
      sourceType: 'coaching',
      account,
      stats: {
        presentDays,
        halfDays: 0,
        absentDays,
        baseAmount: stu.totalFee,
        paidOrAdvance: totalPaid,
        netAmount: Math.max(0, stu.totalFee - totalPaid),
      },
    };
  });
}

/**
 * 5) Contractor / Construction / Site / Labour (ContractorWorkspace)
 */
export function contractorWorkersToInspectorEntries(
  data: ContractorWorkspaceData,
  businessProfile?: BusinessSetupProfile | null
): InspectorStaffEntry[] {
  const mk = getCurrentMonthKey();
  const today = getTodayKey();
  const siteById = new Map(data.sites.map((s) => [s.id, s]));

  return data.workers.map((worker, idx) => {
    const site = siteById.get(worker.siteId);
    const days: Record<string, DayEntry> = {};
    let presentDays = 0;
    let halfDays = 0;
    let absentDays = 0;

    for (const [dateKey, st] of Object.entries(worker.attendance || {})) {
      days[dateKey] = { s: st };
      if (dateKey.startsWith(mk)) {
        if (st === 'P') presentDays += 1;
        else if (st === 'H') halfDays += 1;
        else if (st === 'A') absentDays += 1;
      }
    }

    const workerLedger = data.entries.filter((e) => e.workerId === worker.id);
    const money: MoneyEntry[] = workerLedger.map((e, eIdx) => ({
      id: 5000 + idx * 100 + eIdx,
      t: e.type === 'kharcha' ? 'adv' : 'pay',
      a: e.amount,
      d: e.date,
      n: e.note || (e.type === 'kharcha' ? 'Site Kharcha' : 'Wage Paid'),
    }));

    if (money.length === 0 && worker.kharchaTotal > 0) {
      money.push({
        id: 5900 + idx,
        t: 'adv',
        a: worker.kharchaTotal,
        d: today,
        n: 'Total Site Kharcha',
      });
    }
    if (money.length === 0 && worker.paidTotal > 0) {
      money.push({
        id: 5950 + idx,
        t: 'pay',
        a: worker.paidTotal,
        d: today,
        n: 'Wages Paid',
      });
    }

    const monthlyBase =
      worker.salaryType === 'monthly' && worker.monthlySalary
        ? worker.monthlySalary
        : Math.round((worker.dailyRate || 0) * 26);

    const account: Account = {
      id: worker.id,
      name: worker.name,
      ph: worker.phone || '',
      post: `${worker.post || worker.trade}${site ? ` · ${site.name}` : ''}`,
      workplaceType: businessProfile?.businessSubType || data.workType || 'Contractor / Site',
      workplaceLocation: site?.location || data.city || getProfileLocation(businessProfile),
      roleLabel: 'staff',
      days,
      money,
      sal: monthlyBase > 0 ? { [mk]: monthlyBase } : {},
    };

    const salaryRule: SalaryRule | undefined =
      worker.salaryType === 'monthly'
        ? undefined
        : { basis: 'custom_days', customDays: 26, customDailyRate: worker.dailyRate };

    const earned = Math.round((presentDays + halfDays * 0.5) * (worker.dailyRate || 0));

    return {
      id: worker.id,
      name: worker.name,
      roleBadge: `${worker.post || worker.trade}${site ? ` · ${site.name}` : ''}`,
      phone: worker.phone || '',
      subtitle:
        worker.salaryType === 'monthly'
          ? `${formatRs(monthlyBase)}/mo`
          : `${formatRs(worker.dailyRate)}/day`,
      todayStatus: worker.attendance?.[today] || '',
      sourceType: 'contractor',
      account,
      salaryRule,
      stats: {
        presentDays,
        halfDays,
        absentDays,
        baseAmount: monthlyBase,
        paidOrAdvance: worker.kharchaTotal + worker.paidTotal,
        netAmount: earned - worker.kharchaTotal - worker.paidTotal,
      },
    };
  });
}

/* ============================================================================
   LIVE SAVE / REVERSE-SYNC ADAPTERS (STAFF LIVE VIEW -> BUSINESS WORKSPACES)
   ============================================================================ */

export function sanitizeDaysMap(
  days: Record<string, DayEntry> | undefined
): Record<string, DayEntry> {
  const out: Record<string, DayEntry> = {};
  if (!days) return out;
  for (const [dateKey, entry] of Object.entries(days)) {
    if (!entry) continue;
    const clean: DayEntry = { s: entry.s || '' };
    if (entry.n && entry.n.trim()) clean.n = entry.n.trim();
    if (entry.inTime && entry.inTime.trim()) clean.inTime = entry.inTime.trim();
    if (entry.outTime && entry.outTime.trim()) clean.outTime = entry.outTime.trim();
    if (entry.gps && entry.gps.trim()) clean.gps = entry.gps.trim();
    if (typeof entry.ta === 'number' && Number.isFinite(entry.ta) && entry.ta > 0) {
      clean.ta = Math.round(entry.ta);
    }
    if (entry.taNote && entry.taNote.trim()) clean.taNote = entry.taNote.trim();
    if (
      clean.s ||
      clean.n ||
      clean.inTime ||
      clean.outTime ||
      (clean.ta && clean.ta > 0)
    ) {
      out[dateKey] = clean;
    }
  }
  return out;
}

export function sanitizeMoneyEntries(money: MoneyEntry[] | undefined): MoneyEntry[] {
  if (!Array.isArray(money)) return [];
  const validTypes = new Set(['adv', 'pay', 'loan_add', 'loan_emi', 'loan_repay']);
  return money
    .filter((m) => m && Number.isFinite(Number(m.a)) && Number(m.a) > 0)
    .map((m, idx) => ({
      id: typeof m.id === 'number' && Number.isFinite(m.id) ? m.id : Date.now() + idx,
      t: validTypes.has(m.t) ? m.t : 'pay',
      a: Math.round(Number(m.a)),
      d: (m.d || (m.noDate ? '' : getTodayKey())).trim(),
      n: (m.n || '').trim(),
      ...(m.ym ? { ym: m.ym } : {}),
      ...(m.noDate ? { noDate: true } : {}),
    }));
}

function resolveSalaryValueFromMap(
  sal: Record<string, number> | undefined,
  preferredMonthKey?: string
): number | null {
  if (!sal) return null;
  if (preferredMonthKey && typeof sal[preferredMonthKey] === 'number' && sal[preferredMonthKey] >= 0) {
    return sal[preferredMonthKey];
  }
  const monthKeys = Object.keys(sal)
    .filter((k) => /^\d{4}-\d{2}$/.test(k))
    .sort();
  if (monthKeys.length === 0) return null;
  const val = sal[monthKeys[monthKeys.length - 1]];
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

/**
 * Reverse-sync Staff Live View changes into HospitalityWorkspaceData (Hotel / Lodge / Restaurant)
 */
export function applyInspectorAccountToHospitality(
  data: HospitalityWorkspaceData,
  staffId: string,
  updated: Account,
  options?: { salaryRule?: SalaryRule; monthKey?: string }
): HospitalityWorkspaceData {
  const prevMember = data.team.find((m) => m.id === staffId);
  if (!prevMember) return data;

  const nextAttendance: Record<string, 'P' | 'A' | 'H' | 'L'> = {};
  for (const [dateKey, entry] of Object.entries(updated.days || {})) {
    if (!entry?.s) continue;
    if (entry.s === 'P' || entry.s === 'A' || entry.s === 'H' || entry.s === 'L') {
      nextAttendance[dateKey] = entry.s;
    } else if (entry.s === 'O') {
      nextAttendance[dateKey] = 'L';
    }
  }

  const cleanMoney = sanitizeMoneyEntries(updated.money);
  const nextAdvanceTotal = cleanMoney
    .filter((m) => m.t === 'adv')
    .reduce((sum, m) => sum + m.a, 0);
  const nextTipsEarned = cleanMoney
    .filter((m) => m.t === 'pay')
    .reduce((sum, m) => sum + m.a, 0);

  let nextSalaryType = prevMember.salaryType || 'monthly';
  let nextMonthlySalary = prevMember.monthlySalary;
  let nextDailyRate = prevMember.dailyRate;

  if (options?.salaryRule?.customDailyRate && options.salaryRule.customDailyRate > 0) {
    nextSalaryType = 'daily';
    nextDailyRate = Math.round(options.salaryRule.customDailyRate);
    nextMonthlySalary = Math.round(nextDailyRate * 26);
  } else {
    const salVal = resolveSalaryValueFromMap(updated.sal, options?.monthKey);
    if (salVal !== null && salVal > 0) {
      nextMonthlySalary = Math.round(salVal);
      if (nextSalaryType === 'daily') {
        nextDailyRate = Math.max(1, Math.round(salVal / 26));
      }
    }
  }

  const nextCashbook = [...data.cashbook];
  const advDiff = nextAdvanceTotal - (prevMember.advanceTotal || 0);
  if (advDiff > 0) {
    nextCashbook.unshift({
      id: `hosp_cash_${Date.now()}`,
      type: 'advance',
      category: 'Staff Advance',
      amount: advDiff,
      mode: 'Cash',
      date: getTodayKey(),
      note: `${updated.name || prevMember.name} advance (Staff Live View)`,
    });
  }

  return {
    ...data,
    team: data.team.map((m) =>
      m.id === staffId
        ? {
            ...m,
            name: (updated.name || m.name).trim(),
            phone: updated.ph !== undefined ? updated.ph.trim() : m.phone,
            post: updated.post !== undefined ? updated.post.trim() : m.post,
            salaryType: nextSalaryType,
            monthlySalary: nextMonthlySalary,
            ...(nextDailyRate !== undefined ? { dailyRate: nextDailyRate } : {}),
            attendance: nextAttendance,
            advanceTotal: nextAdvanceTotal,
            tipsEarned: nextTipsEarned,
          }
        : m
    ),
    cashbook: nextCashbook,
    updatedAt: Date.now(),
  };
}

/**
 * Reverse-sync Staff Live View changes into LandlordWorkspaceData (PG / Hostel / Rental Lodge)
 */
export function applyInspectorAccountToLandlord(
  data: LandlordWorkspaceData,
  roomId: string,
  updated: Account,
  options?: { monthKey?: string }
): LandlordWorkspaceData {
  const prevRoom = data.rooms.find((r) => r.id === roomId);
  if (!prevRoom) return data;

  const elecUnits = Math.max(
    0,
    (prevRoom.currMeterReading || 0) - (prevRoom.prevMeterReading || 0)
  );
  const elecBill = Math.round(elecUnits * (prevRoom.meterRatePerUnit || 0));
  const extraCharges = elecBill + (prevRoom.waterOrMaintCharge || 0);
  const salVal = resolveSalaryValueFromMap(updated.sal, options?.monthKey);
  const nextMonthlyRent =
    salVal !== null && salVal > 0
      ? Math.max(0, Math.round(salVal - extraCharges))
      : prevRoom.monthlyRent;

  const existingRoomPayments = data.payments.filter((p) => p.roomId === roomId);
  const otherPayments = data.payments.filter((p) => p.roomId !== roomId);
  const cleanMoney = sanitizeMoneyEntries(updated.money);

  const rebuiltRoomPayments = cleanMoney.map((m, i) => {
    const matched = existingRoomPayments[i];
    const mk =
      m.d && /^\d{4}-\d{2}/.test(m.d)
        ? m.d.slice(0, 7)
        : options?.monthKey || getCurrentMonthKey();
    const cleanedNote = (m.n || '')
      .replace(new RegExp(`^${prevRoom.roomNo}\\s*Rent\\s*\\([^)]*\\)\\s*·?\\s*`, 'i'), '')
      .trim();
    return {
      id: matched?.id || `ll_pay_${Date.now()}_${i}`,
      roomId,
      monthKey: mk,
      amount: m.a,
      mode: matched?.mode || ('UPI' as const),
      date: m.d || getTodayKey(),
      ...(cleanedNote ? { note: cleanedNote } : {}),
    };
  });

  return {
    ...data,
    rooms: data.rooms.map((r) =>
      r.id === roomId
        ? {
            ...r,
            tenantName: (updated.name || r.tenantName).trim(),
            tenantPhone:
              updated.ph !== undefined ? updated.ph.trim() : r.tenantPhone,
            monthlyRent: nextMonthlyRent,
          }
        : r
    ),
    payments: [...otherPayments, ...rebuiltRoomPayments],
    updatedAt: Date.now(),
  };
}

/**
 * Reverse-sync Staff Live View changes into CoachingWorkspaceData (Coaching / Institute / Tuition)
 */
export function applyInspectorAccountToCoaching(
  data: CoachingWorkspaceData,
  studentId: string,
  updated: Account,
  options?: { monthKey?: string }
): CoachingWorkspaceData {
  const prevStu = data.students.find((s) => s.id === studentId);
  if (!prevStu) return data;

  const nextAttendance: Record<string, 'P' | 'A' | 'L'> = {};
  for (const [dateKey, entry] of Object.entries(updated.days || {})) {
    if (!entry?.s) continue;
    if (entry.s === 'P' || entry.s === 'H') nextAttendance[dateKey] = 'P';
    else if (entry.s === 'A') nextAttendance[dateKey] = 'A';
    else if (entry.s === 'L' || entry.s === 'O') nextAttendance[dateKey] = 'L';
  }

  const salVal = resolveSalaryValueFromMap(updated.sal, options?.monthKey);
  const nextTotalFee =
    salVal !== null && salVal > 0 ? Math.round(salVal) : prevStu.totalFee;

  const existingStuPayments = data.payments.filter(
    (p) => p.studentId === studentId
  );
  const otherPayments = data.payments.filter((p) => p.studentId !== studentId);
  const cleanMoney = sanitizeMoneyEntries(updated.money);

  const rebuiltPayments = cleanMoney.map((m, i) => {
    const matched = existingStuPayments[i];
    const cleanedNote = (m.n || '')
      .replace(/^Fee\s*\([^)]*\)\s*(?:·\s*EMI\s*#\d+)?\s*/i, '')
      .trim();
    return {
      id: matched?.id || `coach_pay_${Date.now()}_${i}`,
      studentId,
      batchId: prevStu.batchId,
      amount: m.a,
      mode: matched?.mode || ('UPI' as const),
      date: m.d || getTodayKey(),
      ...(matched?.installmentNo ? { installmentNo: matched.installmentNo } : {}),
      ...(cleanedNote ? { note: cleanedNote } : {}),
    };
  });

  return {
    ...data,
    students: data.students.map((s) =>
      s.id === studentId
        ? {
            ...s,
            name: (updated.name || s.name).trim(),
            phone: updated.ph !== undefined ? updated.ph.trim() : s.phone,
            totalFee: nextTotalFee,
            attendance: nextAttendance,
          }
        : s
    ),
    payments: [...otherPayments, ...rebuiltPayments],
    updatedAt: Date.now(),
  };
}

/**
 * Reverse-sync Staff Live View changes into ContractorWorkspaceData (Contractor / Construction / Site)
 */
export function applyInspectorAccountToContractor(
  data: ContractorWorkspaceData,
  workerId: string,
  updated: Account,
  options?: { salaryRule?: SalaryRule; monthKey?: string }
): ContractorWorkspaceData {
  const prevWorker = data.workers.find((w) => w.id === workerId);
  if (!prevWorker) return data;

  const nextAttendance: Record<string, 'P' | 'H' | 'A'> = {};
  for (const [dateKey, entry] of Object.entries(updated.days || {})) {
    if (!entry?.s) continue;
    if (entry.s === 'P' || entry.s === 'H' || entry.s === 'A') {
      nextAttendance[dateKey] = entry.s;
    } else if (entry.s === 'L' || entry.s === 'O') {
      nextAttendance[dateKey] = 'A';
    }
  }

  let nextSalaryType = prevWorker.salaryType || 'daily';
  let nextDailyRate = prevWorker.dailyRate;
  let nextMonthlySalary = prevWorker.monthlySalary;

  if (options?.salaryRule?.customDailyRate && options.salaryRule.customDailyRate > 0) {
    nextSalaryType = 'daily';
    nextDailyRate = Math.round(options.salaryRule.customDailyRate);
    nextMonthlySalary = Math.round(nextDailyRate * 26);
  } else {
    const salVal = resolveSalaryValueFromMap(updated.sal, options?.monthKey);
    if (salVal !== null && salVal > 0) {
      if (nextSalaryType === 'monthly') {
        nextMonthlySalary = Math.round(salVal);
        nextDailyRate = Math.max(1, Math.round(salVal / 26));
      } else {
        nextDailyRate = Math.max(1, Math.round(salVal / 26));
      }
    }
  }

  const existingWorkerEntries = data.entries.filter(
    (e) => e.workerId === workerId
  );
  const otherEntries = data.entries.filter((e) => e.workerId !== workerId);
  const cleanMoney = sanitizeMoneyEntries(updated.money);

  const rebuiltWorkerEntries = cleanMoney.map((m, i) => {
    const matched = existingWorkerEntries[i];
    return {
      id: matched?.id || `cont_ent_${Date.now()}_${i}`,
      siteId: prevWorker.siteId,
      workerId,
      type: (m.t === 'adv' ? 'kharcha' : 'wage_paid') as 'kharcha' | 'wage_paid',
      amount: m.a,
      date: m.d || getTodayKey(),
      note: m.n || (m.t === 'adv' ? 'Site Kharcha' : 'Wage Paid'),
    };
  });

  const kharchaTotal = cleanMoney
    .filter((m) => m.t === 'adv')
    .reduce((sum, m) => sum + m.a, 0);
  const paidTotal = cleanMoney
    .filter((m) => m.t === 'pay')
    .reduce((sum, m) => sum + m.a, 0);

  return {
    ...data,
    workers: data.workers.map((w) =>
      w.id === workerId
        ? {
            ...w,
            name: (updated.name || w.name).trim(),
            phone: updated.ph !== undefined ? updated.ph.trim() : w.phone,
            post: updated.post !== undefined ? updated.post.trim() : w.post,
            salaryType: nextSalaryType,
            dailyRate: nextDailyRate,
            ...(nextMonthlySalary !== undefined
              ? { monthlySalary: nextMonthlySalary }
              : {}),
            attendance: nextAttendance,
            kharchaTotal,
            paidTotal,
          }
        : w
    ),
    entries: [...otherEntries, ...rebuiltWorkerEntries],
    updatedAt: Date.now(),
  };
}

/**
 * 6) Transport & Courier Hub (TransportWorkspace)
 */
export function transportStaffToInspectorEntries(
  data: TransportWorkspaceData,
  businessProfile?: BusinessSetupProfile | null
): InspectorStaffEntry[] {
  const mk = getCurrentMonthKey();
  const [mkY, mkM] = mk.split('-').map(Number);
  const daysInCurrentMonth = Math.max(1, new Date(mkY, mkM, 0).getDate());
  const today = getTodayKey();

  return data.staff.map((member, idx) => {
    const days: Record<string, DayEntry> = {};
    let presentDays = 0;
    let halfDays = 0;
    let absentDays = 0;

    for (const [dateKey, st] of Object.entries(member.attendance || {})) {
      days[dateKey] = { s: st };
      if (dateKey.startsWith(mk)) {
        if (st === 'P') presentDays += 1;
        else if (st === 'H') halfDays += 1;
        else if (st === 'A') absentDays += 1;
      }
    }

    const memberLedger = data.ledger.filter((e) => e.staffId === member.id);
    const money: MoneyEntry[] = [];
    let mappedTripTa = 0;

    memberLedger.forEach((e, eIdx) => {
      if (e.type === 'trip_bhatta') {
        const dKey = e.date || today;
        const prevDay = days[dKey] || { s: '' as AttendanceStatus };
        const nextTa = (prevDay.ta || 0) + (Number(e.amount) || 0);
        days[dKey] = {
          ...prevDay,
          ta: Math.round(nextTa),
          ...(e.note ? { taNote: prevDay.taNote ? `${prevDay.taNote}; ${e.note}` : e.note } : {}),
        };
        if (dKey.startsWith(mk)) mappedTripTa += Number(e.amount) || 0;
        return;
      }
      money.push({
        id: 6000 + idx * 100 + eIdx,
        t: e.type === 'advance' ? 'adv' : 'pay',
        a: e.amount,
        d: e.date,
        n: e.note || e.type,
      });
    });

    if (money.length === 0 && member.advanceTotal > 0) {
      money.push({
        id: 6900 + idx,
        t: 'adv',
        a: member.advanceTotal,
        d: today,
        n: 'Driver / Rider Advance',
      });
    }
    if (mappedTripTa === 0 && member.tripTaTotal > 0) {
      const prevToday = days[today] || { s: '' as AttendanceStatus };
      days[today] = {
        ...prevToday,
        ta: (prevToday.ta || 0) + Math.round(member.tripTaTotal),
        taNote: prevToday.taNote || 'Trip TA / Bhatta',
      };
    }

    const monthlyBase =
      member.salaryType === 'daily'
        ? Math.round((member.dailyRate || 0) * daysInCurrentMonth)
        : member.monthlySalary || 0;

    const salMap: Record<string, number> = {};
    if (monthlyBase > 0) {
      salMap[mk] = monthlyBase;
      for (const dateKey of Object.keys(days)) {
        const dYm = dateKey.slice(0, 7);
        if (/^\d{4}-\d{2}$/.test(dYm)) {
          salMap[dYm] = monthlyBase;
        }
      }
    }

    const account: Account = {
      id: member.id,
      name: member.name,
      ph: member.phone || '',
      post: `${member.post}${member.vehicleOrRoute ? ` · ${member.vehicleOrRoute}` : ''}`,
      workplaceType:
        businessProfile?.businessSubType || data.serviceType || 'Transport / Courier',
      workplaceLocation: data.city || getProfileLocation(businessProfile),
      roleLabel: 'staff',
      days,
      money,
      sal: salMap,
    };

    const salaryRule: SalaryRule =
      member.salaryType === 'daily'
        ? {
            basis: 'custom_days',
            customDays: daysInCurrentMonth,
            customDailyRate: member.dailyRate,
            sundayPaid: false,
            holidayPaid: false,
            deductAbsentOnly: false,
          }
        : {
            basis: 'calendar_days',
            sundayPaid: false,
            deductAbsentOnly: false,
          };

    const perDay =
      member.salaryType === 'daily'
        ? member.dailyRate || 0
        : (member.monthlySalary || 0) / daysInCurrentMonth;
    const earned = Math.round((presentDays + halfDays * 0.5) * perDay);

    return {
      id: member.id,
      name: member.name,
      roleBadge: `${member.post}${member.vehicleOrRoute ? ` · ${member.vehicleOrRoute}` : ''}`,
      phone: member.phone || '',
      subtitle:
        member.salaryType === 'daily'
          ? `${formatRs(member.dailyRate)}/day`
          : `${formatRs(member.monthlySalary)}/mo`,
      todayStatus: member.attendance?.[today] || '',
      sourceType: 'transport',
      account,
      salaryRule,
      stats: {
        presentDays,
        halfDays,
        absentDays,
        baseAmount: monthlyBase,
        paidOrAdvance: member.advanceTotal + member.paidTotal,
        netAmount: earned + member.tripTaTotal - member.advanceTotal - member.paidTotal,
      },
    };
  });
}

/**
 * Reverse-sync Staff Live View changes into TransportWorkspaceData
 */
export function applyInspectorAccountToTransport(
  data: TransportWorkspaceData,
  staffId: string,
  updated: Account,
  options?: { salaryRule?: SalaryRule; monthKey?: string }
): TransportWorkspaceData {
  const prevMember = data.staff.find((m) => m.id === staffId);
  if (!prevMember) return data;

  const nextAttendance: Record<string, 'P' | 'H' | 'A' | 'L'> = {};
  for (const [dateKey, entry] of Object.entries(updated.days || {})) {
    if (!entry?.s) continue;
    if (entry.s === 'P' || entry.s === 'H' || entry.s === 'A' || entry.s === 'L') {
      nextAttendance[dateKey] = entry.s;
    } else if (entry.s === 'O') {
      nextAttendance[dateKey] = 'L';
    }
  }

  let nextSalaryType = prevMember.salaryType;
  let nextMonthlySalary = prevMember.monthlySalary;
  let nextDailyRate = prevMember.dailyRate;

  if (options?.salaryRule?.customDailyRate && options.salaryRule.customDailyRate > 0) {
    nextSalaryType = 'daily';
    nextDailyRate = Math.round(options.salaryRule.customDailyRate);
    nextMonthlySalary = Math.round(nextDailyRate * 26);
  } else {
    const salVal = resolveSalaryValueFromMap(updated.sal, options?.monthKey);
    if (salVal !== null && salVal > 0) {
      nextMonthlySalary = Math.round(salVal);
      nextDailyRate = Math.max(1, Math.round(salVal / 26));
    }
  }

  const cleanMoney = sanitizeMoneyEntries(updated.money);
  const advanceTotal = cleanMoney
    .filter((m) => m.t === 'adv')
    .reduce((sum, m) => sum + m.a, 0);
  const paidTotal = cleanMoney
    .filter((m) => m.t === 'pay')
    .reduce((sum, m) => sum + m.a, 0);

  const otherLedgerEntries = data.ledger.filter((e) => e.staffId !== staffId);
  const existingMoneyLedger = data.ledger.filter(
    (e) =>
      e.staffId === staffId &&
      (e.type === 'advance' || e.type === 'salary_paid')
  );
  const existingTaLedger = data.ledger.filter(
    (e) => e.staffId === staffId && e.type === 'trip_bhatta'
  );

  const advPayItems = cleanMoney.filter((m) => m.t === 'adv' || m.t === 'pay');
  const rebuiltMoneyLedger = advPayItems.map((m, i) => {
    const matched = existingMoneyLedger[i];
    return {
      id: matched?.id || `tr_led_${Date.now()}_${i}`,
      type: (m.t === 'adv' ? 'advance' : 'salary_paid') as
        | 'advance'
        | 'salary_paid',
      amount: m.a,
      mode: matched?.mode || ('Cash' as const),
      date: m.d || getTodayKey(),
      staffId,
      note: m.n || (m.t === 'adv' ? 'Staff Advance' : 'Salary Paid'),
    };
  });

  const taDays = Object.entries(updated.days || {}).filter(
    ([, entry]) => typeof entry?.ta === 'number' && entry.ta > 0
  );
  const daysTaSum = taDays.reduce((s, [, entry]) => s + Math.round(entry.ta || 0), 0);
  const existingTaSum = existingTaLedger.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const rebuiltTaLedger =
    daysTaSum === existingTaSum
      ? existingTaLedger
      : taDays.map(([dateKey, entry], i) => ({
          id: existingTaLedger[i]?.id || `tr_ta_${Date.now()}_${i}`,
          type: 'trip_bhatta' as const,
          amount: Math.round(entry.ta || 0),
          mode: existingTaLedger[i]?.mode || ('Cash' as const),
          date: dateKey,
          staffId,
          note: entry.taNote || 'Trip TA / Bhatta',
        }));

  const tripTaTotal = rebuiltTaLedger.reduce(
    (sum, e) => sum + (Number(e.amount) || 0),
    0
  );

  return {
    ...data,
    staff: data.staff.map((m) =>
      m.id === staffId
        ? {
            ...m,
            name: (updated.name || m.name).trim(),
            phone: updated.ph !== undefined ? updated.ph.trim() : m.phone,
            post: updated.post !== undefined ? updated.post.trim() : m.post,
            salaryType: nextSalaryType,
            monthlySalary: nextMonthlySalary,
            dailyRate: nextDailyRate,
            attendance: nextAttendance,
            tripTaTotal,
            advanceTotal,
            paidTotal,
          }
        : m
    ),
    ledger: [...rebuiltMoneyLedger, ...rebuiltTaLedger, ...otherLedgerEntries],
    updatedAt: Date.now(),
  };
}

