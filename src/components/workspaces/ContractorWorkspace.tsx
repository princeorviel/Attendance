import React, { useEffect, useMemo, useState } from 'react';
import {
  HardHat,
  Building2,
  ClipboardCheck,
  BookOpen,
  UserCircle2,
  Plus,
  X,
  Sun,
  Moon,
  ArrowLeftRight,
  LogOut,
  Trash2,
  Edit3,
  CheckCircle2,
  ChevronRight,
  MapPin,
  Wrench,
  IndianRupee,
  Check,
  MonitorSmartphone,
} from 'lucide-react';
import { DeveloperStaffInspectorModal } from '../DeveloperStaffInspectorModal';
import {
  applyInspectorAccountToContractor,
  contractorWorkersToInspectorEntries,
} from '../../utils/staffInspectorAdapter';
import { BusinessSetupProfile } from '../../types';
import {
  ContractorWorkspaceData,
  ContractorSite,
  ContractorWorker,
  ContractorLedgerEntry,
  loadContractorWorkspace,
  saveContractorWorkspace,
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

interface ContractorWorkspaceProps {
  businessProfile: BusinessSetupProfile | null;
  leakedShopNames?: string[];
  initialTab?: ContractorTab;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSwitchBusiness: () => void;
  onSignOut: () => void;
  onUpdateBusinessProfile?: (next: BusinessSetupProfile) => void;
  cloudProfileBridge?: UnifiedCloudProfileBridge | null;
  canInspectStaff?: boolean;
  onOpenSyncSandbox?: () => void;
}

type ContractorTab = 'sites' | 'hajri' | 'ledger' | 'profile';

const TRADES: ContractorWorker['trade'][] = [
  'Mistri',
  'Helper',
  'Painter',
  'Electrician',
  'Plumber',
  'Carpenter',
  'Supervisor',
];

const WORK_TYPES = [
  'Civil / Building Work',
  'Interior / Paint',
  'Electrical / Plumbing',
  'Road / Labour Supply',
];

function formatInr(n: number): string {
  return `₹${Math.round(n || 0).toLocaleString('en-IN')}`;
}

export const ContractorWorkspace: React.FC<ContractorWorkspaceProps> = ({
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
  const [data, setData] = useState<ContractorWorkspaceData>(() =>
    loadContractorWorkspace(businessProfile, leakedShopNames)
  );
  const [inspectorState, setInspectorState] = useState<{
    open: boolean;
    staffId?: string;
  }>({ open: false });
  const inspectorEntries = useMemo(
    () => contractorWorkersToInspectorEntries(data, businessProfile),
    [data, businessProfile]
  );
  const [activeTab, setActiveTab] = useState<ContractorTab>(initialTab || 'sites');
  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);
  const [selectedSiteId, setSelectedSiteId] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>(todayIso());
  const [toast, setToast] = useState<string | null>(null);

  // Site Modal
  const [showSiteModal, setShowSiteModal] = useState(false);
  const [editingSiteId, setEditingSiteId] = useState<string | null>(null);
  const [siteName, setSiteName] = useState('');
  const [siteLocation, setSiteLocation] = useState('');
  const [siteClient, setSiteClient] = useState('');
  const [siteBudget, setSiteBudget] = useState('250000');

  // Worker Modal
  const [showWorkerModal, setShowWorkerModal] = useState(false);
  const [editingWorkerId, setEditingWorkerId] = useState<string | null>(null);
  const [wkName, setWkName] = useState('');
  const [wkPost, setWkPost] = useState('');
  const [wkPhone, setWkPhone] = useState('');
  const [wkTrade, setWkTrade] = useState<ContractorWorker['trade']>('Mistri');
  const [wkSiteId, setWkSiteId] = useState<string>(data.sites[0]?.id || '');
  const [wkSalaryType, setWkSalaryType] = useState<'daily' | 'monthly'>('daily');
  const [wkRate, setWkRate] = useState('650');

  // Worker Kharcha / Wage Payout modal
  const [payoutWorker, setPayoutWorker] = useState<ContractorWorker | null>(null);
  const [payoutKind, setPayoutKind] = useState<'kharcha' | 'wage_paid'>('kharcha');
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutNote, setPayoutNote] = useState('');

  // Ledger Entry modal
  const [showLedgerModal, setShowLedgerModal] = useState(false);
  const [entryType, setEntryType] = useState<ContractorLedgerEntry['type']>('material');
  const [entrySiteId, setEntrySiteId] = useState<string>(data.sites[0]?.id || '');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryNote, setEntryNote] = useState('');

  // Profile Edit Popup
  const [profileEditOpen, setProfileEditOpen] = useState(false);

  useEffect(() => {
    saveContractorWorkspace(data);
  }, [data]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
  };

  const today = todayIso();

  const computeWorkerEarned = (w: ContractorWorker): { days: number; earned: number; netDue: number } => {
    let days = 0;
    Object.values(w.attendance).forEach((st) => {
      if (st === 'P') days += 1;
      else if (st === 'H') days += 0.5;
    });
    const earned = Math.round(days * w.dailyRate);
    const netDue = earned - (w.kharchaTotal || 0) - (w.paidTotal || 0);
    return { days, earned, netDue };
  };

  const stats = useMemo(() => {
    const activeSites = data.sites.filter((s) => s.status === 'active').length;
    const presentToday = data.workers.filter((w) => {
      const st = w.attendance[selectedDate];
      return st === 'P' || st === 'H';
    }).length;
    const todayWageCost = data.workers.reduce((sum, w) => {
      const st = w.attendance[selectedDate];
      if (st === 'P') return sum + w.dailyRate;
      if (st === 'H') return sum + w.dailyRate * 0.5;
      return sum;
    }, 0);

    const scopedEntries =
      selectedSiteId === 'all'
        ? data.entries
        : data.entries.filter((e) => e.siteId === selectedSiteId);

    const clientReceived = scopedEntries
      .filter((e) => e.type === 'client_payment')
      .reduce((s, e) => s + e.amount, 0);
    const materialSpent = scopedEntries
      .filter((e) => e.type === 'material')
      .reduce((s, e) => s + e.amount, 0);
    const labourPaid = scopedEntries
      .filter((e) => e.type === 'kharcha' || e.type === 'wage_paid')
      .reduce((s, e) => s + e.amount, 0);

    return {
      activeSites,
      presentToday,
      todayWageCost,
      clientReceived,
      materialSpent,
      labourPaid,
      netBalance: clientReceived - materialSpent - labourPaid,
    };
  }, [data, selectedDate, selectedSiteId]);

  const filteredWorkers = useMemo(() => {
    if (selectedSiteId === 'all') return data.workers;
    return data.workers.filter((w) => w.siteId === selectedSiteId);
  }, [data.workers, selectedSiteId]);

  const filteredEntries = useMemo(() => {
    if (selectedSiteId === 'all') return data.entries;
    return data.entries.filter((e) => e.siteId === selectedSiteId);
  }, [data.entries, selectedSiteId]);

  const siteNameById = (id: string) =>
    data.sites.find((s) => s.id === id)?.name || 'General Site';

  const complianceSummary = useMemo(() => {
    if (!businessProfile) return null;
    const maxMonthlyWage = Math.max(
      businessProfile.maxStaffSalary || 0,
      ...data.workers.map((w) => (w.dailyRate || 0) * 26)
    );
    const evalRes = evaluateBusinessCompliance({
      businessTypeId: 'contractor',
      businessSubType: businessProfile.businessSubType || data.workType,
      maxStaffCount: Math.max(businessProfile.maxStaffCount || 1, data.workers.length),
      maxStaffSalary: maxMonthlyWage,
      stateCode: businessProfile.stateCode,
    });
    const labels: string[] = [];
    if (businessProfile.enableEsic || evalRes.esicApplies) labels.push('ESIC 0.75%');
    if (businessProfile.enablePf || evalRes.pfApplies) labels.push('EPF 12%');
    if (businessProfile.enablePt || evalRes.ptApplies)
      labels.push(`${businessProfile.stateCode} Prof. Tax`);
    if (businessProfile.enableTds || evalRes.tdsApplies) labels.push('TDS Auto');
    if (businessProfile.enableTa || evalRes.taApplies)
      labels.push(`TA ₹${businessProfile.defaultTaAmount || evalRes.defaultTaAmount}/mo`);
    if (businessProfile.enableDa || evalRes.daApplies)
      labels.push(`DA ${businessProfile.defaultDaPercent || evalRes.defaultDaPercent}%`);
    return {
      stateName: businessProfile.stateName,
      labels,
    };
  }, [businessProfile, data.workers, data.workType]);

  const openAddSite = () => {
    setEditingSiteId(null);
    setSiteName('');
    setSiteLocation(data.city || '');
    setSiteClient('');
    setSiteBudget('250000');
    setShowSiteModal(true);
  };

  const openEditSite = (site: ContractorSite) => {
    setEditingSiteId(site.id);
    setSiteName(site.name);
    setSiteLocation(site.location);
    setSiteClient(site.clientName);
    setSiteBudget(String(site.budget));
    setShowSiteModal(true);
  };

  const handleSaveSite = () => {
    if (!siteName.trim()) {
      showToast('Enter site name');
      return;
    }
    const budgetNum = Math.max(0, Number(siteBudget) || 0);
    if (editingSiteId) {
      setData((prev) => ({
        ...prev,
        sites: prev.sites.map((s) =>
          s.id === editingSiteId
            ? {
                ...s,
                name: siteName.trim(),
                location: siteLocation.trim() || 'Active Site',
                clientName: siteClient.trim() || 'Client',
                budget: budgetNum,
              }
            : s
        ),
      }));
      showToast('Site updated');
    } else {
      const created: ContractorSite = {
        id: `site_${Date.now()}`,
        name: siteName.trim(),
        location: siteLocation.trim() || data.city || 'Site',
        clientName: siteClient.trim() || 'Client Project',
        status: 'active',
        budget: budgetNum,
      };
      setData((prev) => ({ ...prev, sites: [created, ...prev.sites] }));
      showToast(`${created.name} created`);
    }
    setShowSiteModal(false);
  };

  const toggleSiteStatus = (siteId: string) => {
    setData((prev) => ({
      ...prev,
      sites: prev.sites.map((s) =>
        s.id === siteId
          ? { ...s, status: s.status === 'active' ? 'completed' : 'active' }
          : s
      ),
    }));
  };

  const handleDeleteSite = (siteId: string) => {
    setData((prev) => ({
      ...prev,
      sites: prev.sites.filter((s) => s.id !== siteId),
    }));
    if (selectedSiteId === siteId) setSelectedSiteId('all');
    showToast('Site removed');
  };

  const openAddWorker = () => {
    setEditingWorkerId(null);
    setWkName('');
    setWkPost('');
    setWkPhone('');
    setWkTrade('Mistri');
    setWkSiteId(
      selectedSiteId !== 'all' ? selectedSiteId : data.sites[0]?.id || ''
    );
    setWkSalaryType('daily');
    setWkRate('');
    setShowWorkerModal(true);
  };

  const openEditWorker = (w: ContractorWorker) => {
    setEditingWorkerId(w.id);
    setWkName(w.name);
    setWkPost(w.post || w.trade || '');
    setWkPhone(w.phone);
    setWkTrade(w.trade);
    setWkSiteId(w.siteId);
    const mode = w.salaryType || 'daily';
    setWkSalaryType(mode);
    setWkRate(
      mode === 'monthly'
        ? String(w.monthlySalary || Math.round((w.dailyRate || 0) * 26) || '')
        : String(w.dailyRate || '')
    );
    setShowWorkerModal(true);
  };

  const handleSaveWorker = () => {
    if (!wkName.trim()) {
      showToast('Enter worker name');
      return;
    }
    const rawNum = Math.max(0, Number(wkRate) || 0);
    const dailyRate =
      wkSalaryType === 'monthly'
        ? Math.max(100, Math.round(rawNum / 26) || 600)
        : Math.max(100, rawNum || 600);
    const monthlySalary =
      wkSalaryType === 'monthly' ? rawNum || dailyRate * 26 : dailyRate * 26;
    const assignedSite = wkSiteId || data.sites[0]?.id || 'site_1';
    if (editingWorkerId) {
      setData((prev) => ({
        ...prev,
        workers: prev.workers.map((w) =>
          w.id === editingWorkerId
            ? {
                ...w,
                name: wkName.trim(),
                post: wkPost.trim(),
                phone: wkPhone.trim(),
                trade: wkTrade,
                siteId: assignedSite,
                salaryType: wkSalaryType,
                dailyRate,
                monthlySalary,
              }
            : w
        ),
      }));
      showToast('Worker updated');
    } else {
      const created: ContractorWorker = {
        id: `wk_${Date.now()}`,
        name: wkName.trim(),
        post: wkPost.trim(),
        phone: wkPhone.trim(),
        trade: wkTrade,
        siteId: assignedSite,
        salaryType: wkSalaryType,
        dailyRate,
        monthlySalary,
        attendance: {},
        kharchaTotal: 0,
        paidTotal: 0,
      };
      setData((prev) => ({ ...prev, workers: [created, ...prev.workers] }));
      showToast(`${created.name} added`);
    }
    setShowWorkerModal(false);
  };

  const markWorkerHajri = (workerId: string, status: 'P' | 'H' | 'A') => {
    setData((prev) => ({
      ...prev,
      workers: prev.workers.map((w) =>
        w.id === workerId
          ? { ...w, attendance: { ...w.attendance, [selectedDate]: status } }
          : w
      ),
    }));
  };

  const markAllPresent = () => {
    const targetIds = new Set(filteredWorkers.map((w) => w.id));
    setData((prev) => ({
      ...prev,
      workers: prev.workers.map((w) =>
        targetIds.has(w.id)
          ? { ...w, attendance: { ...w.attendance, [selectedDate]: 'P' } }
          : w
      ),
    }));
    showToast(`Marked ${targetIds.size} workers Full Day`);
  };

  const handleDeleteWorker = (workerId: string) => {
    setData((prev) => ({
      ...prev,
      workers: prev.workers.filter((w) => w.id !== workerId),
    }));
    showToast('Worker removed');
  };

  const handleSaveWorkerPayout = () => {
    if (!payoutWorker) return;
    const amt = Math.max(0, Number(payoutAmount) || 0);
    if (amt <= 0) {
      showToast('Enter valid amount');
      return;
    }
    const newEntry: ContractorLedgerEntry = {
      id: `cl_${Date.now()}`,
      siteId: payoutWorker.siteId,
      workerId: payoutWorker.id,
      type: payoutKind,
      amount: amt,
      date: today,
      note:
        payoutNote.trim() ||
        `${payoutWorker.name} (${payoutKind === 'kharcha' ? 'Hafta Kharcha' : 'Dihadi Payment'})`,
    };
    setData((prev) => ({
      ...prev,
      workers: prev.workers.map((w) =>
        w.id === payoutWorker.id
          ? {
              ...w,
              kharchaTotal: payoutKind === 'kharcha' ? w.kharchaTotal + amt : w.kharchaTotal,
              paidTotal: payoutKind === 'wage_paid' ? w.paidTotal + amt : w.paidTotal,
            }
          : w
      ),
      entries: [newEntry, ...prev.entries],
    }));
    showToast(
      payoutKind === 'kharcha'
        ? `Kharcha ${formatInr(amt)} logged for ${payoutWorker.name}`
        : `Paid ${formatInr(amt)} to ${payoutWorker.name}`
    );
    setPayoutWorker(null);
    setPayoutAmount('');
    setPayoutNote('');
  };

  const handleSaveLedgerEntry = () => {
    const amt = Math.max(0, Number(entryAmount) || 0);
    if (amt <= 0) {
      showToast('Enter valid amount');
      return;
    }
    const created: ContractorLedgerEntry = {
      id: `cl_${Date.now()}`,
      siteId: entrySiteId || data.sites[0]?.id || 'site_1',
      type: entryType,
      amount: amt,
      date: today,
      note:
        entryNote.trim() ||
        (entryType === 'client_payment'
          ? 'Client Bill Payment'
          : entryType === 'material'
            ? 'Cement / Sand / Hardware'
            : 'Site Expense'),
    };
    setData((prev) => ({ ...prev, entries: [created, ...prev.entries] }));
    setShowLedgerModal(false);
    setEntryAmount('');
    setEntryNote('');
    showToast('Ledger entry saved');
  };

  const handleDeleteEntry = (id: string) => {
    setData((prev) => ({ ...prev, entries: prev.entries.filter((e) => e.id !== id) }));
    showToast('Entry removed');
  };

  const isDark = theme === 'dark';

  return (
    <div
      className={`min-h-screen pb-24 transition-colors ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-[#F8F7F4] text-slate-900'
      }`}
    >
      {/* Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold shadow-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-orange-400 dark:text-orange-600" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Header */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md ${
          isDark
            ? 'bg-slate-950/90 border-slate-800'
            : 'bg-[#F8F7F4]/90 border-orange-200/70'
        }`}
      >
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <HardHat className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                Site Hajri OS · {businessProfile?.businessSubType || data.workType}
              </div>
              <h1 className="text-base font-extrabold truncate">{data.companyName}</h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canInspectStaff && (
              <button
                type="button"
                onClick={() => setInspectorState({ open: true })}
                title="Worker Live View (Mobile & Desktop)"
                aria-label="Worker Live View (Mobile & Desktop)"
                className="w-10 h-10 rounded-xl flex items-center justify-center border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <MonitorSmartphone className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onSwitchBusiness}
              className={`h-10 px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors ${
                isDark
                  ? 'border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  : 'border-orange-200 bg-white text-slate-700 hover:bg-orange-50'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-orange-500" />
              <span>Switch</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-colors ${
                isDark
                  ? 'border-slate-800 bg-slate-900 text-amber-300'
                  : 'border-orange-200 bg-white text-slate-700'
              }`}
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        {/* ======================== SITES TAB ======================== */}
        {activeTab === 'sites' && (
          <>
            <section className="rounded-3xl p-5 bg-gradient-to-br from-orange-600 via-orange-700 to-slate-900 text-white shadow-lg">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-orange-100/90">Today&apos;s Dihadi Estimate</p>
                  <p className="text-3xl font-black tracking-tight tabular-nums mt-0.5">
                    {formatInr(stats.todayWageCost)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-semibold text-orange-200">On Site Today</p>
                  <p className="text-lg font-extrabold tabular-nums">
                    {stats.presentToday}/{data.workers.length} Workers
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-3.5 border-t border-white/15 grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-lg font-black tabular-nums">{stats.activeSites}</div>
                  <div className="text-[11px] text-orange-100/80">Active Sites</div>
                </div>
                <div>
                  <div className="text-lg font-black tabular-nums">{formatInr(stats.clientReceived)}</div>
                  <div className="text-[11px] text-orange-100/80">Client Recd</div>
                </div>
                <div>
                  <div className="text-lg font-black tabular-nums">
                    {formatInr(stats.materialSpent + stats.labourPaid)}
                  </div>
                  <div className="text-[11px] text-orange-100/80">Total Spent</div>
                </div>
              </div>
            </section>

            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold">Project Sites ({data.sites.length})</h2>
              <button
                type="button"
                onClick={openAddSite}
                className="h-9 px-3.5 rounded-xl bg-orange-600 text-white text-xs font-bold flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Site</span>
              </button>
            </div>

            <div className="space-y-3">
              {data.sites.map((site) => {
                const siteWorkers = data.workers.filter((w) => w.siteId === site.id);
                const siteSpent = data.entries
                  .filter((e) => e.siteId === site.id && e.type !== 'client_payment')
                  .reduce((s, e) => s + e.amount, 0);
                const siteReceived = data.entries
                  .filter((e) => e.siteId === site.id && e.type === 'client_payment')
                  .reduce((s, e) => s + e.amount, 0);
                const pct = site.budget > 0 ? Math.min(100, Math.round((siteSpent / site.budget) * 100)) : 0;

                return (
                  <div
                    key={site.id}
                    className={`p-4 rounded-2xl border space-y-3 ${
                      isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-extrabold truncate">{site.name}</h3>
                          <span
                            className={`text-[11px] font-bold ${
                              site.status === 'active'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-400'
                            }`}
                          >
                            · {site.status === 'active' ? 'Running' : 'Done'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            {site.location} · {site.clientName}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditSite(site)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                        </button>
                        {data.sites.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSite(site.id)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-slate-500 dark:text-slate-400">
                          Budget {formatInr(site.budget)} · {siteWorkers.length} Workers
                        </span>
                        <span className="font-bold tabular-nums">{pct}% used</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-orange-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-semibold mt-1.5 tabular-nums">
                        <span className="text-emerald-600 dark:text-emerald-400">
                          Received {formatInr(siteReceived)}
                        </span>
                        <span className="text-orange-600 dark:text-orange-400">
                          Spent {formatInr(siteSpent)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSiteId(site.id);
                          setActiveTab('hajri');
                        }}
                        className="flex-1 h-10 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-bold"
                      >
                        Mark Site Hajri →
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSiteStatus(site.id)}
                        className={`h-10 px-3 rounded-xl text-xs font-bold border ${
                          isDark
                            ? 'border-slate-700 text-slate-300'
                            : 'border-slate-200 text-slate-700'
                        }`}
                      >
                        {site.status === 'active' ? 'Mark Done' : 'Reopen'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ======================== HAJRI (WORKERS) TAB ======================== */}
        {activeTab === 'hajri' && (
          <>
            <div
              className={`p-4 rounded-2xl border flex items-center justify-between gap-2 ${
                isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
              }`}
            >
              <div>
                <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  Daily Dihadi Date
                </div>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="mt-0.5 text-sm font-extrabold bg-transparent outline-none"
                />
              </div>
              <div className="flex items-center gap-1.5">
                {filteredWorkers.length > 0 && (
                  <button
                    type="button"
                    onClick={markAllPresent}
                    className={`h-10 px-3 rounded-xl text-xs font-bold border ${
                      isDark
                        ? 'border-emerald-700/60 bg-emerald-950/40 text-emerald-300'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    All Full
                  </button>
                )}
                <button
                  type="button"
                  onClick={openAddWorker}
                  className="h-10 px-3.5 rounded-xl bg-orange-600 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  <span>Worker</span>
                </button>
              </div>
            </div>

            {complianceSummary && (
              <div
                className={`px-3.5 py-2.5 rounded-2xl border text-xs ${
                  isDark
                    ? 'bg-slate-900/90 border-slate-800 text-slate-300'
                    : 'bg-orange-50/70 border-orange-200/80 text-slate-700'
                }`}
              >
                <div className="font-extrabold text-slate-900 dark:text-white">
                  Auto-Applied Site Rules · {complianceSummary.stateName}
                </div>
                <div className="mt-0.5 text-[11.5px] font-semibold text-orange-700 dark:text-orange-300">
                  {complianceSummary.labels.length > 0
                    ? complianceSummary.labels.join(' · ')
                    : 'Simple Daily Dihadi · No PF / ESIC / Tax deduction required'}
                </div>
              </div>
            )}

            {/* Site Filter */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedSiteId('all')}
                className={`h-9 px-3 rounded-xl text-xs font-bold whitespace-nowrap ${
                  selectedSiteId === 'all'
                    ? 'bg-orange-600 text-white'
                    : isDark
                      ? 'bg-slate-900 text-slate-300 border border-slate-800'
                      : 'bg-white text-slate-700 border border-slate-200'
                }`}
              >
                All Sites ({data.workers.length})
              </button>
              {data.sites.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSiteId(s.id)}
                  className={`h-9 px-3 rounded-xl text-xs font-bold whitespace-nowrap ${
                    selectedSiteId === s.id
                      ? 'bg-orange-600 text-white'
                      : isDark
                        ? 'bg-slate-900 text-slate-300 border border-slate-800'
                        : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>

            {/* Worker Cards */}
            <div className="space-y-3">
              {filteredWorkers.length === 0 ? (
                <div
                  className={`p-8 rounded-2xl border text-center ${
                    isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <Wrench className="w-8 h-8 mx-auto text-orange-500 mb-2" />
                  <p className="text-sm font-bold">No workers assigned here yet</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Add Mistri, Helper, Painter, Electrician, or Plumber with daily dihadi rate.
                  </p>
                </div>
              ) : (
                filteredWorkers.map((worker) => {
                  const st = worker.attendance[selectedDate];
                  const calc = computeWorkerEarned(worker);
                  return (
                    <div
                      key={worker.id}
                      className={`p-4 rounded-2xl border space-y-3 ${
                        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-extrabold truncate">{worker.name}</span>
                            {(worker.post || worker.trade) && (
                              <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                                {worker.post || worker.trade}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {worker.salaryType === 'monthly'
                              ? `${formatInr(worker.monthlySalary || worker.dailyRate * 26)}/mo (${formatInr(worker.dailyRate)}/day)`
                              : `${formatInr(worker.dailyRate)}/day`}{' '}
                            · {siteNameById(worker.siteId)}
                          </div>
                          <div className="text-[11px] font-semibold mt-1 tabular-nums flex flex-wrap gap-x-2">
                            <span className="text-slate-600 dark:text-slate-300">
                              {calc.days}d = {formatInr(calc.earned)}
                            </span>
                            <span className="text-amber-600 dark:text-amber-400">
                              Kharcha {formatInr(worker.kharchaTotal)}
                            </span>
                            <span
                              className={
                                calc.netDue >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-500'
                              }
                            >
                              Due {formatInr(calc.netDue)}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {canInspectStaff && (
                            <button
                              type="button"
                              onClick={() =>
                                setInspectorState({ open: true, staffId: worker.id })
                              }
                              title={`Live View: ${worker.name} (Mobile & Desktop)`}
                              aria-label={`Live View ${worker.name}`}
                              className="w-8 h-8 rounded-lg flex items-center justify-center border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            >
                              <MonitorSmartphone className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditWorker(worker)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteWorker(worker.id)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            ['P', `Full (${formatInr(worker.dailyRate)})`, 'bg-emerald-600 text-white'],
                            ['H', `Half (${formatInr(worker.dailyRate / 2)})`, 'bg-amber-500 text-white'],
                            ['A', 'Absent', 'bg-rose-600 text-white'],
                          ] as const
                        ).map(([code, label, activeCls]) => (
                          <button
                            key={code}
                            type="button"
                            onClick={() => markWorkerHajri(worker.id, code)}
                            className={`h-10 rounded-xl text-xs font-bold transition-colors ${
                              st === code
                                ? activeCls
                                : isDark
                                  ? 'bg-slate-800 text-slate-300'
                                  : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPayoutWorker(worker);
                            setPayoutKind('kharcha');
                            setPayoutAmount('');
                            setPayoutNote('');
                          }}
                          className={`flex-1 h-9 rounded-xl text-xs font-bold border ${
                            isDark
                              ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                              : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          Give Kharcha
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPayoutWorker(worker);
                            setPayoutKind('wage_paid');
                            setPayoutAmount(calc.netDue > 0 ? String(calc.netDue) : '');
                            setPayoutNote('');
                          }}
                          className="flex-1 h-9 rounded-xl text-xs font-bold bg-orange-600/10 text-orange-700 dark:text-orange-300 border border-orange-500/30"
                        >
                          Pay Dihadi
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* ======================== SITE LEDGER TAB ======================== */}
        {activeTab === 'ledger' && (
          <>
            <section
              className={`p-4 rounded-3xl border space-y-3 ${
                isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Net Site Cash Balance
                  </div>
                  <div className="text-2xl font-black tabular-nums mt-0.5">
                    {formatInr(stats.netBalance)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEntrySiteId(selectedSiteId !== 'all' ? selectedSiteId : data.sites[0]?.id || '');
                    setShowLedgerModal(true);
                  }}
                  className="h-11 px-4 rounded-xl bg-orange-600 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Entry</span>
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-200 dark:border-slate-800 text-center">
                <div>
                  <div className="text-xs text-slate-500">Client Recd</div>
                  <div className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatInr(stats.clientReceived)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Material</div>
                  <div className="text-sm font-extrabold text-orange-600 dark:text-orange-400 tabular-nums">
                    {formatInr(stats.materialSpent)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Labour Paid</div>
                  <div className="text-sm font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                    {formatInr(stats.labourPaid)}
                  </div>
                </div>
              </div>
            </section>

            <div className="space-y-2.5">
              {filteredEntries.length === 0 ? (
                <div
                  className={`p-8 rounded-2xl border text-center ${
                    isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <BookOpen className="w-8 h-8 mx-auto text-orange-500 mb-2" />
                  <p className="text-sm font-bold">No site bills or payments yet</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Log Client Payments, Cement/Sand material bills, or worker kharcha.
                  </p>
                </div>
              ) : (
                filteredEntries.map((entry) => {
                  const isInflow = entry.type === 'client_payment';
                  const typeLabel =
                    entry.type === 'client_payment'
                      ? 'Client Payment'
                      : entry.type === 'material'
                        ? 'Material Bill'
                        : entry.type === 'kharcha'
                          ? 'Worker Kharcha'
                          : 'Dihadi Paid';
                  return (
                    <div
                      key={entry.id}
                      className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate">{entry.note}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {typeLabel} · {siteNameById(entry.siteId)} · {entry.date}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-sm font-black tabular-nums ${
                            isInflow
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isInflow ? '+' : '-'}
                          {formatInr(entry.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(entry.id)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-slate-400" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* ======================== PROFILE TAB ======================== */}
        {activeTab === 'profile' && (
          <div className="space-y-3.5">
            <section
              className={`rounded-[28px] border p-5 shadow-[0_14px_38px_-24px_rgba(15,23,42,0.18)] ${
                isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/90'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-orange-600 text-white ring-4 ring-orange-500/15">
                  <HardHat className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display truncate text-[20px] font-bold tracking-tight">
                    {data.companyName}
                  </h2>
                  <p className="mt-0.5 truncate text-xs font-medium text-slate-500 dark:text-slate-400">
                    {data.workType} · {data.ownerName || 'Contractor'}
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
                  className={`touch-manipulation inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-all active:scale-95 ${
                    isDark
                      ? 'border-slate-700 bg-slate-800 text-slate-100'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <Edit3 className="h-3.5 w-3.5 text-[#ff2b7a]" />
                  <span>Edit</span>
                </button>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800">
                <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Work Category
                    </div>
                    <div className="mt-0.5 truncate text-[13.5px] font-bold">
                      {data.workType || 'Civil / Building Work'}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Location
                    </div>
                    <div className="mt-0.5 truncate text-[13.5px] font-bold">
                      {data.city || 'Tap Edit to add city'}
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800/80">
                  <div className="min-w-0 truncate text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {complianceSummary && complianceSummary.labels.length > 0
                      ? `Applied: ${complianceSummary.labels.join(' · ')}`
                      : 'Sites, Labour Dihadi & Material Kharcha'}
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
                  onClick={() => setActiveTab('sites')}
                  className="touch-manipulation px-1.5"
                >
                  <span className="font-mono-num block text-[15px] font-bold tabular-nums">
                    {data.sites.length}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-slate-500">Sites</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('hajri')}
                  className="touch-manipulation px-1.5"
                >
                  <span className="font-mono-num block text-[15px] font-bold text-orange-600 tabular-nums dark:text-orange-400">
                    {data.workers.length}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-slate-500">Workers</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('ledger')}
                  className="touch-manipulation px-1.5"
                >
                  <span className="font-mono-num block text-[15px] font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                    {formatInr(stats.todayWageCost)}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-slate-500">Today Dihadi</span>
                </button>
              </div>
            </section>

            <FloatingProfileEditPopup
              open={profileEditOpen}
              onClose={() => setProfileEditOpen(false)}
              mode="business"
              businessTypeId="contractor"
              quickSubtypes={WORK_TYPES}
              primaryLabel="Contractor / Firm Name"
              primaryPlaceholder="जैसे: Verma Builders / Shivam Contractors"
              typeLabel="Work Category"
              typePlaceholder="जैसे: Civil / Building Work, Electrical"
              cityLabel="City / District"
              ownerLabel="Contractor Name"
              initialValues={{
                primaryName: data.companyName,
                businessType: data.workType || '',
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
              saveButtonLabel="Save Contractor Profile"
              onSave={(vals) => {
                setData((prev) => ({
                  ...prev,
                  companyName: vals.primaryName || prev.companyName,
                  workType: vals.businessType || prev.workType,
                  city: vals.city || '',
                  ownerName: vals.ownerName || prev.ownerName,
                }));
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
                showToast('Contractor profile saved');
              }}
            />

            <section
              className={`p-4 rounded-3xl border space-y-2.5 ${
                isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
              }`}
            >
              <button
                type="button"
                onClick={onSwitchBusiness}
                className={`w-full h-12 px-4 rounded-2xl flex items-center justify-between font-bold text-sm ${
                  isDark
                    ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                    : 'bg-orange-50 text-orange-800 hover:bg-orange-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <ArrowLeftRight className="w-4 h-4 text-orange-500" />
                  Switch Business System
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className={`w-full h-12 px-4 rounded-2xl flex items-center justify-between font-bold text-sm ${
                  isDark
                    ? 'bg-slate-950 text-rose-400 border border-slate-800'
                    : 'bg-slate-50 text-rose-600 border border-slate-200'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </section>
          </div>
        )}
      </main>

      {/* Bottom Nav */}
      <nav
        className={`fixed bottom-0 inset-x-0 z-30 border-t backdrop-blur-lg ${
          isDark ? 'bg-slate-950/95 border-slate-800' : 'bg-white/95 border-slate-200'
        }`}
      >
        <div className="max-w-lg mx-auto grid grid-cols-4 h-16">
          {(
            [
              ['sites', 'Sites', Building2],
              ['hajri', 'Hajri', ClipboardCheck],
              ['ledger', 'Ledger', BookOpen],
              ['profile', 'Profile', UserCircle2],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col items-center justify-center gap-1 transition-colors ${
                  active
                    ? 'text-orange-600 dark:text-orange-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-bold">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ======================== MODAL: ADD / EDIT SITE ======================== */}
      {showSiteModal && (
        <FloatingPopupOverlay
          onClose={() => setShowSiteModal(false)}
          ariaLabel={editingSiteId ? 'Edit Project Site' : 'New Project Site'}
        >
          <FloatingHeaderRow
            onBack={() => setShowSiteModal(false)}
            title={editingSiteId ? 'Edit Project Site' : 'New Project Site'}
          />

          <FloatingFieldPill label="Site Name *">
            <input
              type="text"
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              placeholder="e.g. Sharma Residency Building"
              className={FLOATING_INPUT_CLASS}
            />
          </FloatingFieldPill>

          <div className="grid w-full grid-cols-2 gap-2">
            <FloatingFieldPill label="Location" compact>
              <input
                type="text"
                value={siteLocation}
                onChange={(e) => setSiteLocation(e.target.value)}
                placeholder="Sector 4"
                className={FLOATING_INPUT_CLASS}
              />
            </FloatingFieldPill>
            <FloatingFieldPill label="Client Name" compact>
              <input
                type="text"
                value={siteClient}
                onChange={(e) => setSiteClient(e.target.value)}
                placeholder="Mr. Gupta"
                className={FLOATING_INPUT_CLASS}
              />
            </FloatingFieldPill>
          </div>

          <FloatingFieldPill
            label="Estimated Budget (₹)"
            icon={<IndianRupee className="h-4 w-4" />}
          >
            <input
              type="number"
              inputMode="numeric"
              value={siteBudget}
              onChange={(e) => setSiteBudget(e.target.value)}
              className={`${FLOATING_INPUT_CLASS} font-mono-num`}
            />
          </FloatingFieldPill>

          <FloatingPrimaryCta
            onClick={handleSaveSite}
            label={editingSiteId ? 'Update Site' : 'Create Site'}
          />

          <FloatingSecondaryPill onClick={() => setShowSiteModal(false)}>
            Cancel
          </FloatingSecondaryPill>
        </FloatingPopupOverlay>
      )}

      {/* ======================== MODAL: ADD / EDIT WORKER ======================== */}
      {showWorkerModal && (
        <FloatingPopupOverlay
          onClose={() => setShowWorkerModal(false)}
          ariaLabel={editingWorkerId ? 'Edit Site Worker' : 'Add Site Worker'}
        >
          <FloatingHeaderRow
            onBack={() => setShowWorkerModal(false)}
            title={editingWorkerId ? 'Edit Site Worker' : 'Add Site Worker'}
          />

          <FloatingFieldPill label="Worker Name *">
            <input
              type="text"
              value={wkName}
              onChange={(e) => setWkName(e.target.value)}
              placeholder="e.g. Raju Kumar"
              className={FLOATING_INPUT_CLASS}
            />
          </FloatingFieldPill>

          <FloatingFieldPill label="Post / Role (Optional)">
            <input
              type="text"
              value={wkPost}
              onChange={(e) => setWkPost(e.target.value)}
              placeholder="e.g. Mistri, Supervisor, Site Engineer, Helper"
              className={FLOATING_INPUT_CLASS}
            />
          </FloatingFieldPill>

          <div className="flex w-full flex-wrap items-center justify-center gap-1.5">
            {TRADES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setWkTrade(t);
                  setWkPost(t);
                }}
                className={floatingPillToggleClass(
                  wkPost.trim().toLowerCase() === t.toLowerCase() ||
                    (!wkPost.trim() && wkTrade === t)
                )}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex min-h-[56px] w-full items-center gap-2.5 rounded-full border border-white/90 bg-white/94 px-3.5 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl focus-within:border-[#ff2b7a] focus-within:ring-2 focus-within:ring-[#ff2b7a]/20">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <IndianRupee className="h-4 w-4" />
            </span>
            <label className="min-w-0 flex-1">
              <span className="block text-[10px] font-semibold leading-tight text-slate-500">
                {wkSalaryType === 'monthly'
                  ? 'Monthly Salary (₹)'
                  : 'Daily Rate (₹ / Day)'}
              </span>
              <input
                type="number"
                inputMode="numeric"
                value={wkRate}
                onChange={(e) => setWkRate(e.target.value)}
                placeholder={wkSalaryType === 'monthly' ? 'e.g. 18000' : 'e.g. 650'}
                className={`${FLOATING_INPUT_CLASS} font-mono-num`}
              />
            </label>
            <div className="flex shrink-0 items-center rounded-full bg-slate-100/95 p-0.5">
              <button
                type="button"
                onClick={() => setWkSalaryType('monthly')}
                className={`touch-manipulation rounded-full px-2.5 py-1.5 text-[11px] font-bold transition-all ${
                  wkSalaryType === 'monthly'
                    ? 'bg-[#ff2b7a] text-white shadow-[0_6px_14px_-4px_rgba(255,43,122,0.55)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setWkSalaryType('daily')}
                className={`touch-manipulation rounded-full px-2.5 py-1.5 text-[11px] font-bold transition-all ${
                  wkSalaryType === 'daily'
                    ? 'bg-[#ff2b7a] text-white shadow-[0_6px_14px_-4px_rgba(255,43,122,0.55)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Daily
              </button>
            </div>
          </div>

          <FloatingFieldPill label="Assigned Site">
            <select
              value={wkSiteId}
              onChange={(e) => setWkSiteId(e.target.value)}
              className={FLOATING_SELECT_CLASS}
            >
              {data.sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </FloatingFieldPill>

          <FloatingFieldPill label="Mobile (Optional)">
            <input
              type="tel"
              inputMode="numeric"
              value={wkPhone}
              onChange={(e) => setWkPhone(e.target.value)}
              placeholder="10-digit mobile"
              className={`${FLOATING_INPUT_CLASS} font-mono-num`}
            />
          </FloatingFieldPill>

          <FloatingPrimaryCta
            onClick={handleSaveWorker}
            label={editingWorkerId ? 'Update Worker' : 'Save Worker'}
          />

          <FloatingSecondaryPill onClick={() => setShowWorkerModal(false)}>
            Cancel
          </FloatingSecondaryPill>
        </FloatingPopupOverlay>
      )}

      {/* ======================== MODAL: WORKER KHARCHA / WAGE ======================== */}
      {payoutWorker && (
        <FloatingPopupOverlay
          onClose={() => setPayoutWorker(null)}
          ariaLabel={
            payoutKind === 'kharcha' ? 'Give Hafta Kharcha' : 'Pay Worker Dihadi'
          }
        >
          <FloatingHeaderRow
            onBack={() => setPayoutWorker(null)}
            title={
              payoutKind === 'kharcha'
                ? 'Give Hafta Kharcha'
                : 'Pay Worker Dihadi'
            }
            subtitle={`${payoutWorker.name} · ${payoutWorker.trade}`}
          />

          <FloatingFieldPill
            label="Amount (₹)"
            icon={<IndianRupee className="h-4 w-4" />}
          >
            <input
              type="number"
              inputMode="numeric"
              value={payoutAmount}
              onChange={(e) => setPayoutAmount(e.target.value)}
              placeholder="1000"
              className={`${FLOATING_INPUT_CLASS} font-mono-num`}
            />
          </FloatingFieldPill>

          <FloatingFieldPill label="Note (Optional)">
            <input
              type="text"
              value={payoutNote}
              onChange={(e) => setPayoutNote(e.target.value)}
              placeholder="e.g. Saturday kharcha / Weekly settlement"
              className={FLOATING_INPUT_CLASS}
            />
          </FloatingFieldPill>

          <FloatingPrimaryCta
            onClick={handleSaveWorkerPayout}
            label="Confirm Payment"
          />

          <FloatingSecondaryPill onClick={() => setPayoutWorker(null)}>
            Cancel
          </FloatingSecondaryPill>
        </FloatingPopupOverlay>
      )}

      {/* ======================== MODAL: ADD SITE LEDGER ENTRY ======================== */}
      {showLedgerModal && (
        <FloatingPopupOverlay
          onClose={() => setShowLedgerModal(false)}
          ariaLabel="Add Site Ledger Entry"
        >
          <FloatingHeaderRow
            onBack={() => setShowLedgerModal(false)}
            title="Add Site Ledger Entry"
          />

          <div className="grid w-full grid-cols-2 gap-2">
            {(
              [
                ['client_payment', 'Client Payment (+)'],
                ['material', 'Material Bill (-)'],
                ['kharcha', 'Site Kharcha (-)'],
                ['wage_paid', 'Labour Paid (-)'],
              ] as const
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                onClick={() => setEntryType(t)}
                className={floatingPillToggleClass(entryType === t)}
              >
                {label}
              </button>
            ))}
          </div>

          <FloatingFieldPill label="Project Site">
            <select
              value={entrySiteId}
              onChange={(e) => setEntrySiteId(e.target.value)}
              className={FLOATING_SELECT_CLASS}
            >
              {data.sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </FloatingFieldPill>

          <FloatingFieldPill
            label="Amount (₹)"
            icon={<IndianRupee className="h-4 w-4" />}
          >
            <input
              type="number"
              inputMode="numeric"
              value={entryAmount}
              onChange={(e) => setEntryAmount(e.target.value)}
              placeholder="15000"
              className={`${FLOATING_INPUT_CLASS} font-mono-num`}
            />
          </FloatingFieldPill>

          <FloatingFieldPill label="Details / Bill Note">
            <input
              type="text"
              value={entryNote}
              onChange={(e) => setEntryNote(e.target.value)}
              placeholder="e.g. 50 Bags Cement / 2nd Running Bill"
              className={FLOATING_INPUT_CLASS}
            />
          </FloatingFieldPill>

          <FloatingPrimaryCta
            onClick={handleSaveLedgerEntry}
            label="Save Entry"
          />

          <FloatingSecondaryPill onClick={() => setShowLedgerModal(false)}>
            Cancel
          </FloatingSecondaryPill>
        </FloatingPopupOverlay>
      )}

      {canInspectStaff && inspectorState.open && (
        <DeveloperStaffInspectorModal
          isOpen={inspectorState.open}
          onClose={() => setInspectorState({ open: false })}
          businessName={data.companyName}
          businessCategoryLabel={businessProfile?.businessSubType || data.workType || 'Contractor / Site'}
          businessProfile={businessProfile}
          entries={inspectorEntries}
          initialStaffId={inspectorState.staffId}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onOpenCreateStaff={() => setActiveTab('hajri')}
          onOpenSyncSandbox={onOpenSyncSandbox}
          onCommitAccountChange={(workerId, updatedAccount, options) => {
            setData((prev) =>
              applyInspectorAccountToContractor(prev, workerId, updatedAccount, options)
            );
          }}
          cloudJoinCode={cloudProfileBridge?.activeJoinCode || ''}
          isCloudConnected={Boolean(cloudProfileBridge?.isConnected)}
        />
      )}
    </div>
  );
};
