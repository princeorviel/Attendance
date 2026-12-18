import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeftRight,
  Banknote,
  Bluetooth,
  Building2,
  Calculator,
  Camera,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  FileText,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  MessageSquareWarning,
  Moon,
  Package,
  PackageCheck,
  PenTool,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Sun,
  Trash2,
  Truck,
  Unlock,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import courierHorizonBanner from '../../assets/images/courier_horizon_banner_1797522504152.jpg';
import { TransportStaffSection } from './TransportStaffSection';
import { TransportGallaSection } from './TransportGallaSection';
import { PodSignaturePad } from './PodSignaturePad';
import { BusinessSetupProfile, ThemeMode } from '../../types';
import {
  ConsignmentStatus,
  TransportCenter,
  TransportComplaint,
  TransportConsignment,
  TransportLedgerEntry,
  TransportStaffMember,
  TransportTrackingCheckpoint,
  TransportWorkspaceData,
  createEmptyTransportWorkspace,
  loadTransportWorkspace,
  saveTransportWorkspace,
  todayIso,
} from '../../utils/workspaceStore';
import {
  PublicTrackingRecord,
  StaffFieldBookingRecord,
  TransportPublicInfoRecord,
  canWriteTransportCloud,
  deleteConsignmentPublicTracking,
  fetchMultiplePublicTrackings,
  fetchOwnStaffFieldBookings,
  fetchPendingCenterInbox,
  fetchPublicCenterInfo,
  fetchStaffSelfTransportRecord,
  loadTransportCenterCloud,
  markPublicTicketResolved,
  markStaffFieldBookingSynced,
  normalizeTrackingDocId,
  resolveTransportCenterId,
  submitPublicTicketToCenter,
  submitStaffFieldBooking,
  syncConsignmentPublicTracking,
  syncTransportCenterCloud,
} from '../../utils/transportCloudService';
import {
  FloatingProfileEditPopup,
  type UnifiedCloudProfileBridge,
} from '../FloatingProfileEditPopup';
import {
  compressBookingPhoto,
  renderBookingReceiptToPng,
} from '../../utils/receiptImage';
import {
  BluetoothDeviceLike,
  buildRawBtUri,
  buildTransportEscPosBytes,
  isRunningInIframe,
  isWebBluetoothAvailable,
  requestBluetoothPrinter,
  sendBytesToBluetoothPrinter,
} from '../../utils/printerSupport';

const WhatsAppLogoIcon: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M12.03 2C6.51 2 2.02 6.48 2.02 12c0 1.77.46 3.5 1.34 5.02L2 22l5.11-1.34A9.96 9.96 0 0 0 12.03 22C17.55 22 22 17.52 22 12S17.55 2 12.03 2Zm5.82 14.12c-.24.69-1.42 1.32-1.97 1.4-.52.08-1.18.11-1.9-.12-.44-.14-1-.33-1.72-.64-3.03-1.31-5.01-4.38-5.16-4.58-.15-.2-1.23-1.64-1.23-3.12 0-1.49.78-2.22 1.05-2.52.27-.3.6-.38.8-.38h.58c.19 0 .44-.07.69.52.25.6.86 2.1.94 2.25.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.54-.15.15-.3.31-.13.61.18.3.78 1.29 1.67 2.08 1.15 1.02 2.12 1.34 2.42 1.49.3.15.48.13.65-.08.18-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.28.1 1.75.83 2.05.98.3.15.5.22.57.35.08.13.08.73-.16 1.42Z" />
  </svg>
);

export type TransportPortalRole = 'public' | 'staff' | 'center_admin';

interface TransportWorkspaceProps {
  businessProfile: BusinessSetupProfile | null;
  leakedShopNames?: string[];
  initialTab?: string;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSwitchBusiness: () => void;
  onSignOut: () => Promise<void> | void;
  onUpdateBusinessProfile?: (next: BusinessSetupProfile) => void;
  cloudProfileBridge?: UnifiedCloudProfileBridge | null;
  canInspectStaff?: boolean;
  onOpenSyncSandbox?: () => void;
  firebaseUser?: FirebaseUser | null;
  activeCloudShopId?: string | null;
  isAppStaff?: boolean;
  initialPublicTrackMode?: boolean;
  initialTrackAwb?: string;
  initialCenterId?: string;
  onExitPublicTrack?: () => void;
  cloudStaffMembers?: Array<{
    uid: string;
    phone?: string;
    email?: string;
    displayName?: string;
    role: string;
  }>;
}

type PortalSection =
  | 'tracking'
  | 'booking'
  | 'network'
  | 'staff'
  | 'galla'
  | 'pickup'
  | 'estimate'
  | 'complain'
  | 'contact';

const CARRIER_NETWORKS = [
  'Own Network',
  'Shree Tirupati Courier',
  'TCI Express',
  'Madhur Courier Services',
  'DTDC / Trackon / Partner',
];

const STATUS_DETAILS: Record<
  ConsignmentStatus,
  {
    label: string;
    next?: ConsignmentStatus;
    nextLabel?: string;
    textTone: string;
  }
> = {
  pickup: {
    label: 'Pickup Requested',
    next: 'booked',
    nextLabel: 'Mark Booked',
    textTone: 'text-amber-700 dark:text-amber-400',
  },
  booked: {
    label: 'Booked at Origin Hub',
    next: 'in_transit',
    nextLabel: 'Dispatch Transit',
    textTone: 'text-sky-700 dark:text-sky-400',
  },
  in_transit: {
    label: 'In Transit to Destination Hub',
    next: 'out_for_delivery',
    nextLabel: 'Out For Delivery',
    textTone: 'text-indigo-700 dark:text-indigo-400',
  },
  out_for_delivery: {
    label: 'Out For Delivery',
    next: 'delivered',
    nextLabel: 'Deliver & Save POD',
    textTone: 'text-amber-700 dark:text-amber-300',
  },
  delivered: {
    label: 'Delivered',
    textTone: 'text-emerald-700 dark:text-emerald-400',
  },
  hold: {
    label: 'On Hold / Service Grievance',
    next: 'out_for_delivery',
    nextLabel: 'Resume Delivery',
    textTone: 'text-rose-700 dark:text-rose-400',
  },
};

function formatInr(n: number): string {
  return `₹${Math.round(n || 0).toLocaleString('en-IN')}`;
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function generateDocNumber(
  kind: TransportConsignment['serviceKind'],
  existingCount: number,
  highEntropy = false
): string {
  const yr = String(new Date().getFullYear()).slice(-2);
  const prefix =
    kind === 'Express Cargo'
      ? 'DWB'
      : kind === 'Truck Bilty (LR)'
        ? 'LRB'
        : kind === 'Pickup Request'
          ? 'PKP'
          : '410';
  if (highEntropy) {
    const tail = `${String(Date.now()).slice(-4)}${String(Math.floor(10 + Math.random() * 89))}`;
    if (prefix === '410') {
      return `410800${tail}`;
    }
    return `${prefix}${yr}${tail}`;
  }
  if (prefix === '410') {
    return `410800${String(4380 + existingCount + Math.floor(Math.random() * 50)).padStart(6, '0')}`;
  }
  return `${prefix}${yr}${String(104201 + existingCount + Math.floor(Math.random() * 90))}`;
}

function parseMultiTokens(raw: string): string[] {
  return raw
    .split(/[,\s]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
}

function findMatchingBranch(
  centers: TransportCenter[],
  locationText?: string,
  pincode?: string
): TransportCenter | undefined {
  const loc = (locationText || '').trim().toLowerCase();
  const pin = (pincode || '').trim().toLowerCase();
  return (
    centers.find(
      (c) =>
        Boolean(c.phone?.trim()) &&
        ((loc &&
          (loc.includes(c.city.toLowerCase()) ||
            loc.includes(c.name.toLowerCase()) ||
            loc.includes(c.code.toLowerCase()))) ||
          (pin && c.pincode.toLowerCase() === pin))
    ) ||
    centers.find(
      (c) =>
        (loc &&
          (loc.includes(c.city.toLowerCase()) ||
            loc.includes(c.name.toLowerCase()))) ||
        (pin && c.pincode.toLowerCase() === pin)
    )
  );
}

function resolveCurrentLocation(c: TransportConsignment): string {
  if (c.currentLocation && c.currentLocation.trim()) return c.currentLocation.trim();
  switch (c.status) {
    case 'pickup':
      return `Pickup Pending · ${c.fromCenter}`;
    case 'booked':
      return `Origin Hub · ${c.fromCenter}`;
    case 'in_transit':
      return `In Transit (${c.fromCenter} → ${c.toCenter})`;
    case 'out_for_delivery':
      return `Destination Hub · ${c.toCenter}`;
    case 'delivered':
      return `Delivered · ${c.toCenter}`;
    case 'hold':
      return `On Hold · ${c.toCenter}`;
  }
}

function resolveCourierQueryContact(
  c: TransportConsignment,
  data: TransportWorkspaceData
): { label: string; phone: string; hasPhone: boolean } {
  const assignedAgent = c.assignedStaffId
    ? data.staff.find((s) => s.id === c.assignedStaffId)
    : undefined;
  const currentLocBranch = findMatchingBranch(
    data.centers,
    c.currentLocation || c.toCenter,
    c.pincode
  );
  const originBranch = findMatchingBranch(data.centers, c.fromCenter);
  const courierServiceName =
    c.partnerNetwork && c.partnerNetwork !== 'Own Network'
      ? c.partnerNetwork
      : data.companyName;

  if (
    (c.status === 'out_for_delivery' || c.status === 'pickup') &&
    assignedAgent?.phone?.trim()
  ) {
    return {
      label: `Delivery Agent ${assignedAgent.name} (${c.currentLocation || c.toCenter})`,
      phone: assignedAgent.phone.trim(),
      hasPhone: true,
    };
  }

  if (c.officeContactPhone?.trim()) {
    return {
      label: `${courierServiceName} Hub Office (${resolveCurrentLocation(c)})`,
      phone: c.officeContactPhone.trim(),
      hasPhone: true,
    };
  }

  if (currentLocBranch?.phone?.trim()) {
    return {
      label: `${currentLocBranch.name} Office (${currentLocBranch.city})`,
      phone: currentLocBranch.phone.trim(),
      hasPhone: true,
    };
  }

  if (assignedAgent?.phone?.trim()) {
    return {
      label: `Delivery Agent / Driver: ${assignedAgent.name}`,
      phone: assignedAgent.phone.trim(),
      hasPhone: true,
    };
  }

  if (originBranch?.phone?.trim()) {
    return {
      label: `${originBranch.name} Office`,
      phone: originBranch.phone.trim(),
      hasPhone: true,
    };
  }

  if (data.tollFreeOrPhone?.trim()) {
    return {
      label: `${courierServiceName} Helpline`,
      phone: data.tollFreeOrPhone.trim(),
      hasPhone: true,
    };
  }

  return {
    label: `${courierServiceName} Office`,
    phone: 'Set Helpline in Contact Us or Hub Phone in Network',
    hasPhone: false,
  };
}

function getEffectiveCheckpoints(
  c: TransportConsignment,
  data: TransportWorkspaceData
): TransportTrackingCheckpoint[] {
  if (Array.isArray(c.trackingHistory) && c.trackingHistory.length > 0) {
    return c.trackingHistory;
  }
  const fallbackBranch = findMatchingBranch(data.centers, c.fromCenter);
  const fallbackPhone =
    c.officeContactPhone || fallbackBranch?.phone || data.tollFreeOrPhone || '';
  const items: TransportTrackingCheckpoint[] = [
    {
      id: `${c.id}_cp_init`,
      statusLabel: c.status === 'pickup' ? 'Pickup Requested' : 'Consignment Booked',
      location: c.fromCenter,
      timestamp: `${c.bookingDate} · ${c.bookingTime}`,
      contactPhone: fallbackPhone || undefined,
      note: `${c.serviceKind} received at origin center`,
    },
  ];
  if (c.status !== 'booked' && c.status !== 'pickup') {
    items.unshift({
      id: `${c.id}_cp_curr`,
      statusLabel: STATUS_DETAILS[c.status].label,
      location: resolveCurrentLocation(c),
      timestamp: c.deliveredAt || `${c.bookingDate} · ${c.bookingTime}`,
      contactPhone: c.officeContactPhone || data.tollFreeOrPhone || undefined,
      note: c.complaintNote || undefined,
    });
  }
  return items;
}

function getTrackingStepIndex(status: ConsignmentStatus): number {
  switch (status) {
    case 'pickup':
    case 'booked':
      return 0;
    case 'in_transit':
      return 1;
    case 'out_for_delivery':
    case 'hold':
      return 2;
    case 'delivered':
      return 3;
  }
}

function consignmentToSanitizedPublicRecord(
  c: TransportConsignment,
  data: TransportWorkspaceData,
  centerId: string
): PublicTrackingRecord {
  const qc = resolveCourierQueryContact(c, data);
  return {
    docNo: normalizeTrackingDocId(c.docNo) || c.docNo,
    centerId: centerId || data.centerId || 'local',
    ownerUid: '',
    companyName: data.companyName || 'Courier Service',
    serviceKind: c.serviceKind,
    partnerNetwork: c.partnerNetwork,
    fromCenter: c.fromCenter,
    toCenter: c.toCenter,
    pincode: c.pincode,
    packages: c.packages,
    weightKg: c.weightKg,
    status: c.status,
    currentLocation: resolveCurrentLocation(c),
    bookingDate: c.bookingDate,
    bookingTime: c.bookingTime,
    deliveredAt: c.deliveredAt,
    podReceiver: c.podReceiver,
    ...(c.podReceiverPost ? { podReceiverPost: c.podReceiverPost } : {}),
    ...(c.podSignature ? { podSignature: c.podSignature } : {}),
    ...(c.podSignedPhoto ? { podSignedPhoto: c.podSignedPhoto } : {}),
    complaintNote: c.complaintNote,
    queryContactLabel: qc.label,
    queryContactPhone: qc.hasPhone ? qc.phone : undefined,
    trackingHistory: getEffectiveCheckpoints(c, data),
  };
}

export const TransportWorkspace: React.FC<TransportWorkspaceProps> = ({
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
  firebaseUser = null,
  activeCloudShopId = null,
  isAppStaff = false,
  initialPublicTrackMode = false,
  initialTrackAwb = '',
  initialCenterId = '',
  onExitPublicTrack,
  cloudStaffMembers = [],
}) => {
  const isDark = theme === 'dark';
  const storageScopeKey = useMemo(() => {
    if (initialPublicTrackMode || isAppStaff) return null;
    return (
      (activeCloudShopId || '').trim() ||
      (firebaseUser?.uid || '').trim() ||
      (businessProfile?.cloudShopId || '').trim() ||
      'local'
    );
  }, [
    initialPublicTrackMode,
    isAppStaff,
    activeCloudShopId,
    firebaseUser?.uid,
    businessProfile?.cloudShopId,
  ]);

  const [data, setData] = useState<TransportWorkspaceData>(() =>
    storageScopeKey === null
      ? createEmptyTransportWorkspace(businessProfile)
      : loadTransportWorkspace(businessProfile, leakedShopNames, storageScopeKey)
  );
  const [portalRole, setPortalRole] = useState<TransportPortalRole>(() => {
    if (initialPublicTrackMode) return 'public';
    if (isAppStaff) return 'staff';
    if (storageScopeKey === null) return 'public';
    const initial = loadTransportWorkspace(businessProfile, leakedShopNames, storageScopeKey);
    if (initial.isPortalLocked) return 'public';
    return 'center_admin';
  });
  const [loggedInStaffId, setLoggedInStaffId] = useState<string | null>(null);
  const [section, setSection] = useState<PortalSection>(
    initialTab === 'profile' && !initialPublicTrackMode && !isAppStaff
      ? 'contact'
      : 'tracking'
  );
  const [toast, setToast] = useState<string | null>(null);
  const awbInputRef = useRef<HTMLInputElement | null>(null);
  const hydratedCloudRef = useRef<string>('');
  const cloudHydrationDoneKeyRef = useRef<string>('');

  const effectiveCenterId = useMemo(
    () =>
      resolveTransportCenterId(
        firebaseUser?.uid,
        activeCloudShopId,
        initialCenterId || data.centerId
      ),
    [firebaseUser?.uid, activeCloudShopId, initialCenterId, data.centerId]
  );

  useEffect(() => {
    if (initialPublicTrackMode || isAppStaff || storageScopeKey === null) return;
    setData(loadTransportWorkspace(businessProfile, leakedShopNames, storageScopeKey));
  }, [businessProfile?.updatedAt, initialPublicTrackMode, isAppStaff, storageScopeKey]);

  useEffect(() => {
    if (isAppStaff) {
      setPortalRole('staff');
    } else if (initialPublicTrackMode) {
      setPortalRole((prev) => (prev === 'center_admin' ? prev : 'public'));
    }
  }, [isAppStaff, initialPublicTrackMode]);

  useEffect(() => {
    if (initialTab === 'profile' && portalRole === 'center_admin') {
      setSection('contact');
    }
  }, [initialTab, portalRole]);

  // Persist local workspace ONLY for the active owner inside their scoped namespace
  useEffect(() => {
    if (
      initialPublicTrackMode ||
      isAppStaff ||
      portalRole !== 'center_admin' ||
      storageScopeKey === null
    ) {
      return;
    }
    saveTransportWorkspace(data, storageScopeKey);
  }, [data, initialPublicTrackMode, isAppStaff, portalRole, storageScopeKey]);

  // Guard restricted sections when role changes
  useEffect(() => {
    if (portalRole === 'public' && (section === 'staff' || section === 'galla' || section === 'booking')) {
      setSection('tracking');
    } else if (portalRole === 'staff' && section === 'galla') {
      setSection('tracking');
    }
  }, [portalRole, section]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2600);
  };

  // ---------------- HEADER SEARCH & SELECTION ----------------
  const [awbSearchInput, setAwbSearchInput] = useState(initialTrackAwb || '');
  const [appliedAwbSearch, setAppliedAwbSearch] = useState(initialTrackAwb || '');
  const [centerSearchInput, setCenterSearchInput] = useState('');
  const [selectedConsignmentId, setSelectedConsignmentId] = useState<string | null>(null);
  const [listFilter, setListFilter] = useState<'all' | 'active' | 'delivered' | 'hold'>('all');

  // ---------------- PUBLIC / STAFF EXACT-AWB SEARCH STATE ----------------
  const [publicSearchResults, setPublicSearchResults] = useState<PublicTrackingRecord[]>([]);
  const [publicSearching, setPublicSearching] = useState(false);
  const [publicCenterInfo, setPublicCenterInfo] = useState<TransportPublicInfoRecord | null>(null);
  const [publicPodTarget, setPublicPodTarget] = useState<PublicTrackingRecord | null>(null);
  const [publicTicketConfirmed, setPublicTicketConfirmed] = useState<string | null>(null);
  const [staffCenterOwnerUid, setStaffCenterOwnerUid] = useState('');
  const [staffFieldBookings, setStaffFieldBookings] = useState<StaffFieldBookingRecord[]>([]);
  const [lastStaffBookedReceipt, setLastStaffBookedReceipt] = useState<TransportConsignment | null>(null);
  const [bookingReceiptTarget, setBookingReceiptTarget] = useState<{
    consignment: TransportConsignment;
    cashChannel?: 'Cash' | 'UPI' | 'Bank';
    bookedByName?: string;
  } | null>(null);
  const [receiptPaperSize, setReceiptPaperSize] = useState<'standard' | 'thermal'>('standard');
  const [sharingReceiptImage, setSharingReceiptImage] = useState(false);
  const [receiptPrintPanelOpen, setReceiptPrintPanelOpen] = useState(false);
  const [btPrintBusy, setBtPrintBusy] = useState(false);
  const [receiptPrintHint, setReceiptPrintHint] = useState<string | null>(null);
  const btReceiptPrinterRef = useRef<BluetoothDeviceLike | null>(null);
  const [syncingInbox, setSyncingInbox] = useState(false);

  // ---------------- CENTRE / STAFF LOGIN & LOCK MODAL ----------------
  const [clientLoginOpen, setClientLoginOpen] = useState(false);
  const [loginTab, setLoginTab] = useState<'staff' | 'admin'>('staff');
  const [staffLoginIdentifier, setStaffLoginIdentifier] = useState('');
  const [staffLoginPin, setStaffLoginPin] = useState('');
  const [adminPinInput, setAdminPinInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [centerPinDraft, setCenterPinDraft] = useState(data.adminLockPin || '');

  // ---------------- SHOW POD / UPDATE STATUS MODAL (TCI + TIRUPATI) ----------------
  const [podModalTarget, setPodModalTarget] = useState<TransportConsignment | null>(null);
  const [podReceiver, setPodReceiver] = useState('');
  const [podReceiverPost, setPodReceiverPost] = useState('');
  const [podPhone, setPodPhone] = useState('');
  const [podRemark, setPodRemark] = useState('');
  const [podCashMode, setPodCashMode] = useState<'Cash' | 'UPI' | 'Bank'>('Cash');
  const [podProofMode, setPodProofMode] = useState<'digital_sign' | 'signed_copy'>('digital_sign');
  const [podSignatureDraft, setPodSignatureDraft] = useState('');
  const [podSignedPhotoDraft, setPodSignedPhotoDraft] = useState('');
  const [podPhotoBusy, setPodPhotoBusy] = useState(false);

  // ---------------- LIVE TRACKING CHECKPOINT UPDATE MODAL ----------------
  const [trackUpdateTarget, setTrackUpdateTarget] =
    useState<TransportConsignment | null>(null);
  const [trStatus, setTrStatus] = useState<ConsignmentStatus>('in_transit');
  const [trLocation, setTrLocation] = useState('');
  const [trAgentId, setTrAgentId] = useState('');
  const [trOfficePhone, setTrOfficePhone] = useState('');
  const [trNote, setTrNote] = useState('');

  // ---------------- NEW BOOKING FORM ----------------
  const [bKind, setBKind] = useState<TransportConsignment['serviceKind']>('Courier Parcel');
  const [bDocNo, setBDocNo] = useState(() =>
    generateDocNumber('Courier Parcel', data.consignments.length)
  );
  const [bPartner, setBPartner] = useState(CARRIER_NETWORKS[0]);
  const [bFrom, setBFrom] = useState(data.city || 'Main Booking Center');
  const [bTo, setBTo] = useState('');
  const [bPincode, setBPincode] = useState('');
  const [bConsignor, setBConsignor] = useState('');
  const [bConsignee, setBConsignee] = useState('');
  const [bConsigneePhone, setBConsigneePhone] = useState('');
  const [bPackages, setBPackages] = useState('1');
  const [bWeight, setBWeight] = useState('1.5');
  const [bFreight, setBFreight] = useState('150');
  const [bPayMode, setBPayMode] = useState<'Paid' | 'To-Pay' | 'Account'>('Paid');
  const [bCashChannel, setBCashChannel] = useState<'Cash' | 'UPI' | 'Bank'>('Cash');
  const [bEwayBill, setBEwayBill] = useState('');
  const [bAssignedStaffId, setBAssignedStaffId] = useState('');
  const [bOfficePhone, setBOfficePhone] = useState('');
  const [bParcelPhoto, setBParcelPhoto] = useState('');
  const [bBillPhoto, setBBillPhoto] = useState('');
  const [bBookingSignature, setBBookingSignature] = useState('');
  const [photoBusySlot, setPhotoBusySlot] = useState<'parcel' | 'bill' | null>(null);
  const [photoPreviewModal, setPhotoPreviewModal] = useState<{
    title: string;
    docNo: string;
    src: string;
  } | null>(null);

  // ---------------- PICKUP REQUEST FORM ----------------
  const [pkSender, setPkSender] = useState('');
  const [pkFromAddress, setPkFromAddress] = useState(data.city || '');
  const [pkPincode, setPkPincode] = useState('');
  const [pkDestCity, setPkDestCity] = useState('');
  const [pkPhone, setPkPhone] = useState('');
  const [pkWeight, setPkWeight] = useState('2');
  const [pkPackages, setPkPackages] = useState('1');

  // ---------------- NETWORK / BRANCH LOCATOR ----------------
  const [ctrName, setCtrName] = useState('');
  const [ctrCode, setCtrCode] = useState('');
  const [ctrCity, setCtrCity] = useState('');
  const [ctrState, setCtrState] = useState('');
  const [ctrPin, setCtrPin] = useState('');
  const [ctrPhone, setCtrPhone] = useState('');
  const [ctrNetwork, setCtrNetwork] = useState(CARRIER_NETWORKS[0]);

  // ---------------- FREIGHT ESTIMATE ----------------
  const [estWeight, setEstWeight] = useState('5');
  const [estZone, setEstZone] = useState<'local' | 'state' | 'national'>('state');
  const [estMode, setEstMode] = useState<'surface' | 'express'>('surface');
  const [estDeclaredVal, setEstDeclaredVal] = useState('12000');

  // ---------------- COMPLAIN / SERVICE GRIEVANCE ----------------
  const [cmpDocNo, setCmpDocNo] = useState('');
  const [cmpCategory, setCmpCategory] =
    useState<TransportComplaint['category']>('Delay');
  const [cmpPhone, setCmpPhone] = useState('');
  const [cmpNote, setCmpNote] = useState('');

  // ---------------- CONTACT / PROFILE MODAL ----------------
  const [profileEditOpen, setProfileEditOpen] = useState(false);
  const [helplineInput, setHelplineInput] = useState(data.tollFreeOrPhone || '');

  useEffect(() => {
    setCenterPinDraft(data.adminLockPin || '');
  }, [data.adminLockPin]);

  useEffect(() => {
    setHelplineInput(data.tollFreeOrPhone || '');
  }, [data.tollFreeOrPhone]);

  // Load public center info when opened via shared ?track=<centerId> link
  useEffect(() => {
    const targetCid = initialCenterId || effectiveCenterId;
    if (!targetCid || (portalRole === 'center_admin' && !initialPublicTrackMode)) return;
    let active = true;
    void fetchPublicCenterInfo(targetCid)
      .then((info) => {
        if (active && info) setPublicCenterInfo(info);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialCenterId, effectiveCenterId, portalRole, initialPublicTrackMode]);

  // Load Transport Center Cloud Data (Owner) & auto-import public pickup/complaint tickets
  useEffect(() => {
    if (
      initialPublicTrackMode ||
      portalRole !== 'center_admin' ||
      !canWriteTransportCloud(firebaseUser) ||
      !effectiveCenterId
    ) {
      return;
    }
    const syncKey = `${firebaseUser.uid}|${effectiveCenterId}`;
    if (hydratedCloudRef.current === syncKey) return;
    hydratedCloudRef.current = syncKey;

    let cancelled = false;
    void (async () => {
      const { workspace, pendingPublicTickets, pendingStaffBookings } =
        await loadTransportCenterCloud(firebaseUser, effectiveCenterId);
      if (cancelled) return;

      let importedCount = 0;
      setData((prev) => {
        const prevMatchesCenter = !prev.centerId || prev.centerId === effectiveCenterId;
        const base = workspace
          ? prevMatchesCenter
            ? {
                ...prev,
                ...workspace,
                centerId: effectiveCenterId,
                companyName: workspace.companyName || prev.companyName,
                consignments:
                  workspace.consignments.length >= prev.consignments.length
                    ? workspace.consignments
                    : prev.consignments,
                centers:
                  workspace.centers.length >= prev.centers.length
                    ? workspace.centers
                    : prev.centers,
                staff:
                  workspace.staff.length >= prev.staff.length
                    ? workspace.staff
                    : prev.staff,
                ledger:
                  workspace.ledger.length >= prev.ledger.length
                    ? workspace.ledger
                    : prev.ledger,
                gallaDays:
                  Object.keys(workspace.gallaDays || {}).length >=
                  Object.keys(prev.gallaDays || {}).length
                    ? workspace.gallaDays
                    : prev.gallaDays,
              }
            : {
                ...workspace,
                centerId: effectiveCenterId,
              }
          : prevMatchesCenter
            ? { ...prev, centerId: effectiveCenterId }
            : {
                ...createEmptyTransportWorkspace(businessProfile),
                centerId: effectiveCenterId,
              };

        cloudHydrationDoneKeyRef.current = syncKey;

        if (pendingPublicTickets.length === 0 && pendingStaffBookings.length === 0) {
          return base;
        }

        const existingCnsIds = new Set(base.consignments.map((c) => c.id));
        const existingDocNos = new Set(base.consignments.map((c) => c.docNo.toUpperCase()));
        const existingCmpIds = new Set((base.complaints || []).map((t) => t.id));
        const existingLedgerIds = new Set((base.ledger || []).map((l) => l.id));
        const newPickups: TransportConsignment[] = [];
        const newStaffBookings: TransportConsignment[] = [];
        const newLedgerEntries: TransportLedgerEntry[] = [];
        const newComplaints: TransportComplaint[] = [];

        for (const tkt of pendingPublicTickets) {
          if (tkt.ticketType === 'pickup') {
            const cnsId = `cns_tkt_${tkt.ticketId}`;
            if (!existingCnsIds.has(cnsId)) {
              existingCnsIds.add(cnsId);
              newPickups.push({
                id: cnsId,
                docNo: tkt.docNo,
                serviceKind: 'Pickup Request',
                partnerNetwork: CARRIER_NETWORKS[0],
                fromCenter: tkt.fromLocation || base.city || 'Customer Doorstep',
                toCenter: tkt.toCity || 'Destination',
                pincode: tkt.pincode || '',
                consignorName: tkt.senderOrCaller,
                consigneeName: `Pickup · ${tkt.toCity || 'Customer'}`,
                consigneePhone: tkt.phone || '',
                packages: tkt.packages || 1,
                weightKg: tkt.weightKg || 1,
                freightAmount: 0,
                paymentMode: 'To-Pay',
                paymentCollected: false,
                currentLocation: tkt.fromLocation || base.city || 'Customer Doorstep',
                officeContactPhone: base.tollFreeOrPhone || undefined,
                trackingHistory: [
                  {
                    id: `cp_${tkt.ticketId}`,
                    statusLabel: 'Pickup Requested',
                    location: tkt.fromLocation || 'Customer Doorstep',
                    timestamp: `${todayIso()} · Online`,
                    contactPhone: base.tollFreeOrPhone || undefined,
                    note: tkt.note || 'Public portal pickup request',
                  },
                ],
                status: 'pickup',
                bookingDate: todayIso(),
                bookingTime: 'Online',
              });
            }
          } else {
            const cmpId = `cmp_tkt_${tkt.ticketId}`;
            if (!existingCmpIds.has(cmpId)) {
              existingCmpIds.add(cmpId);
              const validCategory: TransportComplaint['category'] =
                tkt.category === 'Delay' ||
                tkt.category === 'On Hold' ||
                tkt.category === 'POD Pending' ||
                tkt.category === 'Address Issue' ||
                tkt.category === 'Damaged'
                  ? tkt.category
                  : 'Other';
              newComplaints.push({
                id: cmpId,
                docNo: tkt.docNo,
                category: validCategory,
                callerPhone: tkt.phone || '',
                note: tkt.note || `${tkt.senderOrCaller} reported issue`,
                status: 'open',
                createdAt: `${todayIso()} · Online`,
              });
            }
          }
          void markPublicTicketResolved(effectiveCenterId, tkt.ticketId);
        }

        for (const sb of pendingStaffBookings) {
          const cnsId = `cns_sb_${sb.bookingId}`;
          const docUpper = sb.docNo.toUpperCase();
          if (!existingCnsIds.has(cnsId) && !existingDocNos.has(docUpper)) {
            existingCnsIds.add(cnsId);
            existingDocNos.add(docUpper);
            newStaffBookings.push({
              id: cnsId,
              docNo: docUpper,
              serviceKind: sb.serviceKind,
              partnerNetwork: sb.partnerNetwork || CARRIER_NETWORKS[0],
              fromCenter: sb.fromCenter,
              toCenter: sb.toCenter,
              pincode: sb.pincode || '',
              consignorName: sb.consignorName || 'Field Walk-In',
              consigneeName: sb.consigneeName,
              consigneePhone: sb.consigneePhone || '',
              packages: sb.packages,
              weightKg: sb.weightKg,
              freightAmount: sb.freightAmount,
              paymentMode: sb.paymentMode,
              paymentCollected: sb.paymentCollected,
              ewayBillNo: sb.ewayBillNo,
              assignedStaffId: sb.staffId,
              currentLocation: sb.fromCenter,
              officeContactPhone: sb.officeContactPhone || base.tollFreeOrPhone || undefined,
              trackingHistory: [
                {
                  id: `cp_${sb.bookingId}`,
                  statusLabel: 'Field Booking',
                  location: sb.fromCenter,
                  timestamp: `${sb.bookingDate} · ${sb.bookingTime || 'Field'}`,
                  contactPhone: sb.officeContactPhone || base.tollFreeOrPhone || undefined,
                  note: `Booked in field by ${sb.staffName}`,
                },
              ],
              status: 'booked',
              bookingDate: sb.bookingDate,
              bookingTime: sb.bookingTime,
            });

            const ledId = `led_sb_${sb.bookingId}`;
            if (sb.paymentMode === 'Paid' && sb.freightAmount > 0 && !existingLedgerIds.has(ledId)) {
              existingLedgerIds.add(ledId);
              newLedgerEntries.push({
                id: ledId,
                type: 'booking_cash',
                amount: sb.freightAmount,
                mode: sb.cashChannel,
                date: sb.bookingDate || todayIso(),
                staffId: sb.staffId,
                docNo: docUpper,
                note: `Field Booking (${sb.staffName}): ${sb.fromCenter} → ${sb.toCenter}`,
              });
            }
          }
          void markStaffFieldBookingSynced(effectiveCenterId, sb.bookingId);
        }

        importedCount = newPickups.length + newComplaints.length + newStaffBookings.length;
        if (importedCount > 0) {
          showToast(`${importedCount} online / field staff update(s) synced`);
        }

        return {
          ...base,
          consignments: [...newStaffBookings, ...newPickups, ...base.consignments],
          complaints: [...newComplaints, ...(base.complaints || [])],
          ledger: [...newLedgerEntries, ...(base.ledger || [])],
        };
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [firebaseUser, effectiveCenterId, portalRole, initialPublicTrackMode]);

  // Cloud Staff Self-Service Data Load (strictly isolates own staffPrivate record & own field bookings)
  useEffect(() => {
    if (!isAppStaff || !canWriteTransportCloud(firebaseUser) || !effectiveCenterId) return;
    let active = true;
    void fetchStaffSelfTransportRecord(firebaseUser, effectiveCenterId)
      .then(async (res) => {
        if (!active || !res) return;
        setStaffCenterOwnerUid(res.ownerUid);
        setLoggedInStaffId(res.staffMember.id);
        setPortalRole('staff');
        setData((prev) => ({
          ...prev,
          centerId: effectiveCenterId,
          staff: [res.staffMember],
          ledger: res.ownLedger,
          consignments: [],
          complaints: [],
          gallaDays: {},
        }));
        const ownBookings = await fetchOwnStaffFieldBookings(firebaseUser, effectiveCenterId);
        if (active) setStaffFieldBookings(ownBookings);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAppStaff, firebaseUser, effectiveCenterId]);

  // Auto-link joined cloud staff members (by 10-digit mobile) so their staff account works relatively under THIS owner's transport center
  useEffect(() => {
    if (
      initialPublicTrackMode ||
      isAppStaff ||
      portalRole !== 'center_admin' ||
      !cloudStaffMembers ||
      cloudStaffMembers.length === 0
    ) {
      return;
    }
    const cleanDigits = (raw?: string) => (raw || '').replace(/\D/g, '').slice(-10);
    const staffMembers = cloudStaffMembers.filter(
      (m) => m.role === 'staff' && m.uid && cleanDigits(m.phone).length === 10
    );
    if (staffMembers.length === 0) return;

    setData((prev) => {
      if (!prev.staff || prev.staff.length === 0) return prev;
      let changed = false;
      const nextStaff = prev.staff.map((st) => {
        if (st.linkedUid) return st;
        const stPhone = cleanDigits(st.phone);
        if (stPhone.length !== 10) return st;
        const matched = staffMembers.find((m) => cleanDigits(m.phone) === stPhone);
        if (!matched) return st;
        changed = true;
        return { ...st, linkedUid: matched.uid };
      });
      return changed ? { ...prev, staff: nextStaff } : prev;
    });
  }, [cloudStaffMembers, initialPublicTrackMode, isAppStaff, portalRole]);

  // Debounced Center Cloud Sync (Owner only, strictly AFTER initial hydration completes)
  useEffect(() => {
    if (
      initialPublicTrackMode ||
      isAppStaff ||
      portalRole !== 'center_admin' ||
      !canWriteTransportCloud(firebaseUser) ||
      !effectiveCenterId
    ) {
      return;
    }
    const syncKey = `${firebaseUser.uid}|${effectiveCenterId}`;
    if (cloudHydrationDoneKeyRef.current !== syncKey) {
      return;
    }
    const timer = window.setTimeout(() => {
      void syncTransportCenterCloud(firebaseUser, effectiveCenterId, data);
      // Keep existing consignments synced to sanitized public tracking nodes
      for (const c of data.consignments.slice(0, 40)) {
        const qc = resolveCourierQueryContact(c, data);
        void syncConsignmentPublicTracking(firebaseUser, effectiveCenterId, c, data, qc);
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [data, firebaseUser, effectiveCenterId, portalRole, initialPublicTrackMode, isAppStaff]);

  // Auto-run initial ?awb=... query on load
  useEffect(() => {
    if (!initialTrackAwb) return;
    void performPublicExactSearch(initialTrackAwb);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTrackAwb]);

  const effectivePortalCenters = useMemo(() => {
    if (portalRole !== 'center_admin' && publicCenterInfo?.centers?.length) {
      return publicCenterInfo.centers;
    }
    return data.centers;
  }, [portalRole, publicCenterInfo, data.centers]);

  const displayCompanyName = useMemo(() => {
    if (portalRole !== 'center_admin' && publicCenterInfo?.companyName) {
      return publicCenterInfo.companyName;
    }
    return data.companyName;
  }, [portalRole, publicCenterInfo, data.companyName]);

  const displayHelpline = useMemo(() => {
    if (portalRole !== 'center_admin' && publicCenterInfo?.tollFreeOrPhone) {
      return publicCenterInfo.tollFreeOrPhone;
    }
    return data.tollFreeOrPhone;
  }, [portalRole, publicCenterInfo, data.tollFreeOrPhone]);

  // ---------------- DERIVED LISTS ----------------
  const consignmentCounts = useMemo(() => {
    if (portalRole !== 'center_admin') {
      return { all: 0, active: 0, delivered: 0, hold: 0 };
    }
    let active = 0;
    let delivered = 0;
    let hold = 0;
    for (const c of data.consignments) {
      if (c.status === 'delivered') delivered += 1;
      else if (c.status === 'hold') hold += 1;
      else active += 1;
    }
    return { all: data.consignments.length, active, delivered, hold };
  }, [portalRole, data.consignments]);

  const matchingConsignments = useMemo(() => {
    if (portalRole !== 'center_admin') return [];
    const tokens = parseMultiTokens(appliedAwbSearch);
    return data.consignments.filter((c) => {
      if (listFilter === 'active' && (c.status === 'delivered' || c.status === 'hold')) {
        return false;
      }
      if (listFilter === 'delivered' && c.status !== 'delivered') return false;
      if (listFilter === 'hold' && c.status !== 'hold') return false;

      if (tokens.length === 0) return true;
      const docLower = c.docNo.toLowerCase();
      const consigneeLower = c.consigneeName.toLowerCase();
      const consignorLower = c.consignorName.toLowerCase();
      const phone = (c.consigneePhone || '').toLowerCase();
      return tokens.some(
        (tok) =>
          docLower.includes(tok) ||
          consigneeLower.includes(tok) ||
          consignorLower.includes(tok) ||
          phone.includes(tok)
      );
    });
  }, [portalRole, data.consignments, appliedAwbSearch, listFilter]);

  const activeConsignment = useMemo(() => {
    if (portalRole !== 'center_admin') return null;
    if (selectedConsignmentId) {
      const found = matchingConsignments.find((c) => c.id === selectedConsignmentId);
      if (found) return found;
    }
    return matchingConsignments[0] || null;
  }, [portalRole, matchingConsignments, selectedConsignmentId]);

  const pickupRequests = useMemo(
    () => (portalRole === 'center_admin' ? data.consignments.filter((c) => c.status === 'pickup') : []),
    [portalRole, data.consignments]
  );

  const filteredCenters = useMemo(() => {
    const q = centerSearchInput.trim().toLowerCase();
    if (!q) return effectivePortalCenters;
    return effectivePortalCenters.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        (c.state || '').toLowerCase().includes(q) ||
        c.pincode.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [effectivePortalCenters, centerSearchInput]);

  const complaints = useMemo(
    () => (portalRole === 'center_admin' ? data.complaints || [] : []),
    [portalRole, data.complaints]
  );

  const estimateSummary = useMemo(() => {
    const wt = Math.max(0.5, Number(estWeight) || 0.5);
    const ratePerKg =
      estZone === 'local' ? 35 : estZone === 'state' ? 58 : 88;
    const base = estMode === 'express' ? 95 : 50;
    const mult = estMode === 'express' ? 1.45 : 1;
    const freight = Math.round(base + wt * ratePerKg * mult);
    const fuel = Math.round(freight * 0.1);
    const gst = Math.round((freight + fuel) * 0.18);
    const total = freight + fuel + gst;
    const declared = Number(estDeclaredVal) || 0;
    return {
      freight,
      fuel,
      gst,
      total,
      needsEway: declared >= 50000,
    };
  }, [estWeight, estZone, estMode, estDeclaredVal]);

  // ---------------- EXACT-AWB PUBLIC / STAFF LOOKUP ----------------
  const performPublicExactSearch = async (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    setAppliedAwbSearch(trimmed);
    setSection('tracking');
    if (!trimmed) {
      setPublicSearchResults([]);
      return;
    }

    const tokens = Array.from(
      new Set(
        trimmed
          .split(/[,\s]+/)
          .map((t) => normalizeTrackingDocId(t))
          .filter((t) => t.length >= 4)
      )
    ).slice(0, 10);

    if (tokens.length === 0) {
      setPublicSearchResults([]);
      showToast('Enter complete AWB / Docket No. (min 4 characters)');
      return;
    }

    setPublicSearching(true);
    try {
      const cloudMatches = await fetchMultiplePublicTrackings(trimmed);
      const foundDocNos = new Set(cloudMatches.map((r) => normalizeTrackingDocId(r.docNo)));

      // On same device (locked public view or local staff), allow EXACT normalized docNo match fallback (sanitized, zero PII/price)
      const localSanitized: PublicTrackingRecord[] = [];
      if (!initialPublicTrackMode) {
        for (const tok of tokens) {
          if (foundDocNos.has(tok)) continue;
          const match = data.consignments.find(
            (c) => normalizeTrackingDocId(c.docNo) === tok
          );
          if (match) {
            localSanitized.push(
              consignmentToSanitizedPublicRecord(match, data, effectiveCenterId)
            );
          }
        }
      }

      setPublicSearchResults([...cloudMatches, ...localSanitized]);
    } finally {
      setPublicSearching(false);
    }
  };

  // ---------------- HANDLERS ----------------
  const runAwbSearch = () => {
    if (portalRole !== 'center_admin') {
      void performPublicExactSearch(awbSearchInput);
      return;
    }
    setAppliedAwbSearch(awbSearchInput.trim());
    setSection('tracking');
    setSelectedConsignmentId(null);
  };

  const runCenterSearch = () => {
    setSection('network');
  };

  const handleLockCustomerView = () => {
    setData((prev) => ({ ...prev, isPortalLocked: true }));
    setPortalRole('public');
    setLoggedInStaffId(null);
    setAwbSearchInput('');
    setAppliedAwbSearch('');
    setSelectedConsignmentId(null);
    setPublicSearchResults([]);
    setSection('tracking');
    const pinHint = data.adminLockPin || '0000';
    showToast(`Locked to Customer View (Unlock PIN: ${pinHint})`);
  };

  const handleCopyTrackLink = async () => {
    if (typeof window === 'undefined') return;
    const cid = effectiveCenterId || 'public';
    const url = `${window.location.origin}${window.location.pathname}?track=${encodeURIComponent(cid)}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Public Customer Tracking Link copied!');
    } catch {
      showToast(`Share Link: ?track=${cid}`);
    }
  };

  const handleCopyTrackingSummary = async (summary: {
    docNo: string;
    fromCenter: string;
    toCenter: string;
    statusLabel: string;
    currentLocation: string;
    queryPhone?: string;
  }) => {
    const cid = effectiveCenterId || '';
    const linkPart =
      typeof window !== 'undefined' && cid
        ? `\nTrack: ${window.location.origin}${window.location.pathname}?track=${encodeURIComponent(cid)}&awb=${encodeURIComponent(summary.docNo)}`
        : '';
    const text = [
      `${displayCompanyName} — AWB ${summary.docNo}`,
      `Route: ${summary.fromCenter} → ${summary.toCenter}`,
      `Status: ${summary.statusLabel}`,
      `Location: ${summary.currentLocation}`,
      summary.queryPhone ? `Helpline: ${summary.queryPhone}` : '',
    ]
      .filter(Boolean)
      .join('\n') + linkPart;
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Tracking slip copied for ${summary.docNo}`);
    } catch {
      showToast(`AWB ${summary.docNo}: ${summary.statusLabel}`);
    }
  };

  const buildBookingTrackUrl = (docNo: string) => {
    if (typeof window === 'undefined') return '';
    const cid = effectiveCenterId || '';
    if (!cid) return '';
    return `${window.location.origin}${window.location.pathname}?track=${encodeURIComponent(cid)}&awb=${encodeURIComponent(docNo)}`;
  };

  const buildPublicNonPreviewTrackUrl = (docNo: string) => {
    if (typeof window === 'undefined') return '';
    const host = window.location.hostname || '';
    // Avoid auth-gated dev/preview Cloud Run links that make WhatsApp render an ugly "Cookie check" preview card
    if (host.startsWith('ais-dev-') || host.startsWith('ais-pre-')) {
      return '';
    }
    return buildBookingTrackUrl(docNo);
  };

  const formatBookingReceiptText = (target: {
    consignment: TransportConsignment;
    cashChannel?: 'Cash' | 'UPI' | 'Bank';
    bookedByName?: string;
  }) => {
    const c = target.consignment;
    const publicTrackUrl = buildPublicNonPreviewTrackUrl(c.docNo);
    const helplineText = c.officeContactPhone || displayHelpline || '';
    const payLabel =
      c.paymentMode === 'Paid' && target.cashChannel
        ? `PAID (${target.cashChannel})`
        : c.paymentMode.toUpperCase();
    const companyHeading = (displayCompanyName || 'Courier Service').toUpperCase();
    return [
      `*${companyHeading}*`,
      `_Consignor Booking Receipt_`,
      `────────────────────`,
      `*AWB / Doc No:* \`${c.docNo}\``,
      `*Date:* ${c.bookingDate} · ${c.bookingTime}`,
      `*Service:* ${c.serviceKind}${c.partnerNetwork ? ` (${c.partnerNetwork})` : ''}`,
      ``,
      `*Route:* ${c.fromCenter} ➔ ${c.toCenter}${c.pincode ? ` (${c.pincode})` : ''}`,
      `*Sender:* ${c.consignorName}`,
      `*Receiver:* ${c.consigneeName}${c.consigneePhone ? ` · ${c.consigneePhone}` : ''}`,
      ``,
      `*Load:* ${c.packages} Pkg · ${c.weightKg} kg`,
      `*Freight:* ${formatInr(c.freightAmount)} · *${payLabel}*`,
      c.ewayBillNo ? `*E-Way Bill:* ${c.ewayBillNo}` : '',
      target.bookedByName ? `*Booked By:* ${target.bookedByName}` : '',
      helplineText ? `*Helpline:* ${helplineText}` : '',
      publicTrackUrl
        ? `\n*Track Live:* ${publicTrackUrl}`
        : `\n_Use AWB *${c.docNo}* to check live status & POD._`,
    ]
      .filter((line) => line !== undefined)
      .join('\n')
      .replace(/\n{3,}/g, '\n\n');
  };

  const normalizeWaPhone = (raw?: string): string => {
    const digits = (raw || '').replace(/\D/g, '');
    if (digits.length === 10) return `91${digits}`;
    if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
    if (digits.length >= 11 && digits.length <= 15) return digits;
    return '';
  };

  const buildBookingWhatsAppUrl = (
    target: {
      consignment: TransportConsignment;
      cashChannel?: 'Cash' | 'UPI' | 'Bank';
      bookedByName?: string;
    },
    phoneRaw?: string
  ) => {
    const encoded = encodeURIComponent(formatBookingReceiptText(target));
    const targetPhone = normalizeWaPhone(phoneRaw);
    return targetPhone
      ? `https://wa.me/${targetPhone}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
  };

  const triggerReceiptPngDownload = (dataUrl: string, filename: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const generateReceiptPngForTarget = async (target: {
    consignment: TransportConsignment;
    cashChannel?: 'Cash' | 'UPI' | 'Bank';
    bookedByName?: string;
  }) => {
    return renderBookingReceiptToPng({
      companyName: displayCompanyName,
      serviceType: data.serviceType,
      city: data.city,
      helpline: target.consignment.officeContactPhone || displayHelpline || '',
      consignment: target.consignment,
      cashChannel: target.cashChannel,
      bookedByName: target.bookedByName,
      trackUrl: buildPublicNonPreviewTrackUrl(target.consignment.docNo),
    });
  };

  const handleDownloadReceiptImage = async (target: {
    consignment: TransportConsignment;
    cashChannel?: 'Cash' | 'UPI' | 'Bank';
    bookedByName?: string;
  }) => {
    setSharingReceiptImage(true);
    try {
      const { dataUrl, filename } = await generateReceiptPngForTarget(target);
      triggerReceiptPngDownload(dataUrl, filename);
      showToast(`Receipt image saved (${filename})`);
    } catch {
      showToast('Could not generate receipt image');
    } finally {
      setSharingReceiptImage(false);
    }
  };

  const handleShareReceiptImage = async (target: {
    consignment: TransportConsignment;
    cashChannel?: 'Cash' | 'UPI' | 'Bank';
    bookedByName?: string;
  }) => {
    setSharingReceiptImage(true);
    try {
      const { file, dataUrl, filename } = await generateReceiptPngForTarget(target);
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
        try {
          await nav.share({
            files: [file],
            title: `${displayCompanyName} · AWB ${target.consignment.docNo}`,
            text: `Booking Receipt — AWB ${target.consignment.docNo} (${target.consignment.fromCenter} → ${target.consignment.toCenter})`,
          });
          return;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            return;
          }
          // Fall through to PNG download if iframe/browser restricts Web Share
        }
      }
      triggerReceiptPngDownload(dataUrl, filename);
      showToast('Receipt PNG saved — attach & send in WhatsApp!');
    } catch {
      showToast('Could not prepare receipt image');
    } finally {
      setSharingReceiptImage(false);
    }
  };

  const handleCopyFullBookingReceipt = async (target: {
    consignment: TransportConsignment;
    cashChannel?: 'Cash' | 'UPI' | 'Bank';
    bookedByName?: string;
  }) => {
    const c = target.consignment;
    const text = formatBookingReceiptText(target);
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Booking receipt copied for ${c.docNo}`);
    } catch {
      showToast(`Receipt ready for AWB ${c.docNo}`);
    }
  };

  const handlePickBookingPhoto = async (
    slot: 'parcel' | 'bill',
    file?: File | null
  ) => {
    if (!file) return;
    setPhotoBusySlot(slot);
    try {
      const compressed = await compressBookingPhoto(file);
      if (slot === 'parcel') {
        setBParcelPhoto(compressed);
        showToast('Goods / parcel photo attached');
      } else {
        setBBillPhoto(compressed);
        showToast('Bill / invoice photo attached');
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not attach selected photo'
      );
    } finally {
      setPhotoBusySlot(null);
    }
  };

  const handlePickPodSignedPhoto = async (file?: File | null) => {
    if (!file) return;
    setPodPhotoBusy(true);
    try {
      const compressed = await compressBookingPhoto(file);
      setPodSignedPhotoDraft(compressed);
      showToast('Signed POD copy attached');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not attach signed POD copy'
      );
    } finally {
      setPodPhotoBusy(false);
    }
  };

  const handleShareAttachmentPhoto = async (item: {
    title: string;
    docNo: string;
    src: string;
  }) => {
    try {
      const res = await fetch(item.src);
      const blob = await res.blob();
      const safeDoc = item.docNo.replace(/[^a-zA-Z0-9_-]/g, '_') || 'awb';
      const lower = item.title.toLowerCase();
      const isBookingSign =
        lower.includes('clerk') || lower.includes('receiving');
      const isSign =
        !isBookingSign && lower.includes('sign') && !lower.includes('copy');
      const isPodCopy = lower.includes('pod') && !isSign;
      const safeKind = isBookingSign
        ? 'Booking-Sign'
        : isSign
          ? 'POD-Sign'
          : isPodCopy
            ? 'POD-Copy'
            : lower.includes('bill')
              ? 'Bill'
              : 'Goods';
      const isPng = item.src.startsWith('data:image/png');
      const filename = `${safeKind}-${safeDoc}.${isPng ? 'png' : 'jpg'}`;
      const file = new File([blob], filename, {
        type: isPng ? 'image/png' : 'image/jpeg',
      });
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
        try {
          await nav.share({
            files: [file],
            title: `${item.title} · AWB ${item.docNo}`,
          });
          return;
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') return;
        }
      }
      triggerReceiptPngDownload(item.src, filename);
      showToast(`${item.title} saved (${filename})`);
    } catch {
      showToast('Could not share photo');
    }
  };

  const handlePrintBookingReceipt = () => {
    try {
      document.body.classList.add('printing-salary-slip');
      if (receiptPaperSize === 'thermal') {
        document.body.classList.add('print-receipt');
      } else {
        document.body.classList.remove('print-receipt');
      }
      const cleanup = () => {
        document.body.classList.remove('printing-salary-slip', 'print-receipt');
      };
      window.addEventListener('afterprint', cleanup, { once: true });
      window.setTimeout(cleanup, 60000);
      window.print();
    } catch {
      document.body.classList.remove('printing-salary-slip', 'print-receipt');
      showToast('Print dialog could not open on this device');
    }
  };

  const getReceiptEscPosBytes = (target: {
    consignment: TransportConsignment;
    cashChannel?: 'Cash' | 'UPI' | 'Bank';
    bookedByName?: string;
  }) => {
    const c = target.consignment;
    const payLabel =
      c.paymentMode === 'Paid' && target.cashChannel
        ? `PAID (${target.cashChannel.toUpperCase()})`
        : c.paymentMode.toUpperCase();
    return buildTransportEscPosBytes({
      companyName: displayCompanyName,
      city: data.city,
      helpline: c.officeContactPhone || displayHelpline || '',
      docNo: c.docNo,
      bookingDate: c.bookingDate,
      bookingTime: c.bookingTime,
      serviceKind: c.serviceKind,
      partnerNetwork: c.partnerNetwork,
      fromCenter: c.fromCenter,
      toCenter: c.toCenter,
      pincode: c.pincode,
      consignorName: c.consignorName,
      consigneeName: c.consigneeName,
      consigneePhone: c.consigneePhone,
      packages: c.packages,
      weightKg: c.weightKg,
      freightAmount: c.freightAmount,
      paymentLabel: payLabel,
      ewayBillNo: c.ewayBillNo,
      bookedByName: c.bookingSignerName
        ? `${c.bookingSignerName}${c.bookingSignerPost ? ` (${c.bookingSignerPost})` : ''}`
        : target.bookedByName || 'Centre Desk',
    });
  };

  const handleBluetoothReceiptPrint = async (target: {
    consignment: TransportConsignment;
    cashChannel?: 'Cash' | 'UPI' | 'Bank';
    bookedByName?: string;
  }) => {
    setReceiptPrintHint(null);
    if (isRunningInIframe() || !isWebBluetoothAvailable()) {
      setReceiptPrintHint(
        'Direct Bluetooth print live Chrome/installed app me chalta hai (preview frame me blocked rehta hai). Niche RawBT App ya System Print use karein.'
      );
      return;
    }
    setBtPrintBusy(true);
    try {
      let device = btReceiptPrinterRef.current;
      if (!device) {
        const picked = await requestBluetoothPrinter();
        device = picked.device;
        btReceiptPrinterRef.current = device;
      }
      const bytes = getReceiptEscPosBytes(target);
      await sendBytesToBluetoothPrinter(device, bytes);
      showToast(`✓ Thermal receipt printed (${device.name || 'Bluetooth Printer'})`);
    } catch (err) {
      const e = err as Error;
      if (e?.name !== 'NotFoundError' && e?.name !== 'AbortError') {
        btReceiptPrinterRef.current = null;
        setReceiptPrintHint(
          e?.message ||
            'Bluetooth printer connect nahi ho paya — RawBT Thermal App ya System Print try karein.'
        );
      }
    } finally {
      setBtPrintBusy(false);
    }
  };

  const handleRefreshCenterInbox = async () => {
    if (
      portalRole !== 'center_admin' ||
      !canWriteTransportCloud(firebaseUser) ||
      !effectiveCenterId
    ) {
      return;
    }
    setSyncingInbox(true);
    try {
      const { pendingPublicTickets, pendingStaffBookings } =
        await fetchPendingCenterInbox(firebaseUser, effectiveCenterId);
      if (pendingPublicTickets.length === 0 && pendingStaffBookings.length === 0) {
        showToast('All online & field staff bookings are up to date');
        return;
      }
      setData((prev) => {
        const existingCnsIds = new Set(prev.consignments.map((c) => c.id));
        const existingDocNos = new Set(prev.consignments.map((c) => c.docNo.toUpperCase()));
        const existingCmpIds = new Set((prev.complaints || []).map((t) => t.id));
        const existingLedgerIds = new Set((prev.ledger || []).map((l) => l.id));
        const newPickups: TransportConsignment[] = [];
        const newStaffBookings: TransportConsignment[] = [];
        const newLedgerEntries: TransportLedgerEntry[] = [];
        const newComplaints: TransportComplaint[] = [];

        for (const tkt of pendingPublicTickets) {
          if (tkt.ticketType === 'pickup') {
            const cnsId = `cns_tkt_${tkt.ticketId}`;
            if (!existingCnsIds.has(cnsId)) {
              existingCnsIds.add(cnsId);
              newPickups.push({
                id: cnsId,
                docNo: tkt.docNo,
                serviceKind: 'Pickup Request',
                partnerNetwork: CARRIER_NETWORKS[0],
                fromCenter: tkt.fromLocation || prev.city || 'Customer Doorstep',
                toCenter: tkt.toCity || 'Destination',
                pincode: tkt.pincode || '',
                consignorName: tkt.senderOrCaller,
                consigneeName: `Pickup · ${tkt.toCity || 'Customer'}`,
                consigneePhone: tkt.phone || '',
                packages: tkt.packages || 1,
                weightKg: tkt.weightKg || 1,
                freightAmount: 0,
                paymentMode: 'To-Pay',
                paymentCollected: false,
                currentLocation: tkt.fromLocation || prev.city || 'Customer Doorstep',
                officeContactPhone: prev.tollFreeOrPhone || undefined,
                trackingHistory: [
                  {
                    id: `cp_${tkt.ticketId}`,
                    statusLabel: 'Pickup Requested',
                    location: tkt.fromLocation || 'Customer Doorstep',
                    timestamp: `${todayIso()} · Online`,
                    contactPhone: prev.tollFreeOrPhone || undefined,
                    note: tkt.note || 'Public portal pickup request',
                  },
                ],
                status: 'pickup',
                bookingDate: todayIso(),
                bookingTime: 'Online',
              });
            }
          } else {
            const cmpId = `cmp_tkt_${tkt.ticketId}`;
            if (!existingCmpIds.has(cmpId)) {
              existingCmpIds.add(cmpId);
              const validCategory: TransportComplaint['category'] =
                tkt.category === 'Delay' ||
                tkt.category === 'On Hold' ||
                tkt.category === 'POD Pending' ||
                tkt.category === 'Address Issue' ||
                tkt.category === 'Damaged'
                  ? tkt.category
                  : 'Other';
              newComplaints.push({
                id: cmpId,
                docNo: tkt.docNo,
                category: validCategory,
                callerPhone: tkt.phone || '',
                note: tkt.note || `${tkt.senderOrCaller} reported issue`,
                status: 'open',
                createdAt: `${todayIso()} · Online`,
              });
            }
          }
          void markPublicTicketResolved(effectiveCenterId, tkt.ticketId);
        }

        for (const sb of pendingStaffBookings) {
          const cnsId = `cns_sb_${sb.bookingId}`;
          const docUpper = sb.docNo.toUpperCase();
          if (!existingCnsIds.has(cnsId) && !existingDocNos.has(docUpper)) {
            existingCnsIds.add(cnsId);
            existingDocNos.add(docUpper);
            newStaffBookings.push({
              id: cnsId,
              docNo: docUpper,
              serviceKind: sb.serviceKind,
              partnerNetwork: sb.partnerNetwork || CARRIER_NETWORKS[0],
              fromCenter: sb.fromCenter,
              toCenter: sb.toCenter,
              pincode: sb.pincode || '',
              consignorName: sb.consignorName || 'Field Walk-In',
              consigneeName: sb.consigneeName,
              consigneePhone: sb.consigneePhone || '',
              packages: sb.packages,
              weightKg: sb.weightKg,
              freightAmount: sb.freightAmount,
              paymentMode: sb.paymentMode,
              paymentCollected: sb.paymentCollected,
              ewayBillNo: sb.ewayBillNo,
              assignedStaffId: sb.staffId,
              currentLocation: sb.fromCenter,
              officeContactPhone: sb.officeContactPhone || prev.tollFreeOrPhone || undefined,
              ...(sb.parcelPhoto ? { parcelPhoto: sb.parcelPhoto } : {}),
              ...(sb.billPhoto ? { billPhoto: sb.billPhoto } : {}),
              ...(sb.bookingSignature ? { bookingSignature: sb.bookingSignature } : {}),
              ...(sb.bookingSignerName ? { bookingSignerName: sb.bookingSignerName } : {}),
              ...(sb.bookingSignerPost ? { bookingSignerPost: sb.bookingSignerPost } : {}),
              trackingHistory: [
                {
                  id: `cp_${sb.bookingId}`,
                  statusLabel: 'Field Booking',
                  location: sb.fromCenter,
                  timestamp: `${sb.bookingDate} · ${sb.bookingTime || 'Field'}`,
                  contactPhone: sb.officeContactPhone || prev.tollFreeOrPhone || undefined,
                  note: `Booked in field by ${sb.staffName}`,
                },
              ],
              status: 'booked',
              bookingDate: sb.bookingDate,
              bookingTime: sb.bookingTime,
            });
            const ledId = `led_sb_${sb.bookingId}`;
            if (sb.paymentMode === 'Paid' && sb.freightAmount > 0 && !existingLedgerIds.has(ledId)) {
              existingLedgerIds.add(ledId);
              newLedgerEntries.push({
                id: ledId,
                type: 'booking_cash',
                amount: sb.freightAmount,
                mode: sb.cashChannel,
                date: sb.bookingDate || todayIso(),
                staffId: sb.staffId,
                docNo: docUpper,
                note: `Field Booking (${sb.staffName}): ${sb.fromCenter} → ${sb.toCenter}`,
              });
            }
          }
          void markStaffFieldBookingSynced(effectiveCenterId, sb.bookingId);
        }

        const totalNew = newPickups.length + newComplaints.length + newStaffBookings.length;
        showToast(
          totalNew > 0
            ? `Synced ${totalNew} new field booking / request(s)`
            : 'All online & field staff bookings are up to date'
        );

        return {
          ...prev,
          consignments: [...newStaffBookings, ...newPickups, ...prev.consignments],
          complaints: [...newComplaints, ...(prev.complaints || [])],
          ledger: [...newLedgerEntries, ...(prev.ledger || [])],
        };
      });
    } finally {
      setSyncingInbox(false);
    }
  };

  const openBookingForm = (
    presetKind: TransportConsignment['serviceKind'] = 'Courier Parcel',
    prefillDocNo?: string,
    prefillFreight?: string,
    prefillWeight?: string
  ) => {
    if (portalRole === 'public') {
      showToast('Centre Admin or Staff Login required for booking');
      setClientLoginOpen(true);
      setLoginTab('staff');
      return;
    }
    const useHighEntropy = portalRole === 'staff';
    setBKind(presetKind);
    setBDocNo(
      prefillDocNo?.trim()
        ? prefillDocNo.trim().toUpperCase()
        : generateDocNumber(presetKind, data.consignments.length, useHighEntropy)
    );
    setBFrom(publicCenterInfo?.city || data.city || 'Main Booking Center');
    if (portalRole === 'staff' && loggedInStaffId) {
      setBAssignedStaffId(loggedInStaffId);
    }
    if (prefillFreight) setBFreight(prefillFreight);
    if (prefillWeight) setBWeight(prefillWeight);
    setBParcelPhoto('');
    setBBillPhoto('');
    setBBookingSignature('');
    setSection('booking');
  };

  const handleSaveConsignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (portalRole === 'public') return;
    if (!bTo.trim() || !bConsignee.trim()) {
      showToast('Please enter Destination Center and Consignee Name');
      return;
    }
    const isStaffBooking = portalRole === 'staff';
    const doc = (
      bDocNo.trim() ||
      generateDocNumber(bKind, data.consignments.length, isStaffBooking)
    ).toUpperCase();
    const originCenter = bFrom.trim() || publicCenterInfo?.city || data.city || 'Field Pickup';
    const destCenter = bTo.trim();
    const originBranch = findMatchingBranch(effectivePortalCenters, originCenter);
    const destBranch = findMatchingBranch(effectivePortalCenters, destCenter, bPincode);
    const staffIdToAssign = isStaffBooking
      ? loggedInStaffId || bAssignedStaffId || ''
      : bAssignedStaffId;
    const assignedAgent = staffIdToAssign
      ? data.staff.find((s) => s.id === staffIdToAssign)
      : undefined;
    const resolvedPhone =
      bOfficePhone.trim() ||
      destBranch?.phone ||
      originBranch?.phone ||
      assignedAgent?.phone ||
      displayHelpline ||
      '';
    const dateNow = todayIso();
    const timeNow = nowTimeLabel();

    const initialCheckpoint: TransportTrackingCheckpoint = {
      id: `cp_${Date.now()}`,
      statusLabel: isStaffBooking ? 'Field Booking' : 'Consignment Booked',
      location: originCenter,
      timestamp: `${dateNow} · ${timeNow}`,
      contactPhone:
        originBranch?.phone || displayHelpline || resolvedPhone || undefined,
      note: isStaffBooking
        ? `${bKind} booked in field by ${assignedAgent?.name || 'Staff'} (${originCenter} → ${destCenter})`
        : `${bKind} booked at ${originCenter} for ${destCenter}`,
    };

    const resolvedClerkName =
      assignedAgent?.name ||
      activeStaffUser?.name ||
      (isStaffBooking ? 'Field Staff' : data.ownerName?.trim() || 'Centre Owner');
    const resolvedClerkPost =
      assignedAgent?.post ||
      activeStaffUser?.post ||
      (isStaffBooking ? 'Field Staff' : 'Hub Manager');

    const newEntry: TransportConsignment = {
      id: `cns_${Date.now()}`,
      docNo: doc,
      serviceKind: bKind,
      partnerNetwork: bPartner,
      fromCenter: originCenter,
      toCenter: destCenter,
      pincode: bPincode.trim(),
      consignorName: bConsignor.trim() || 'Counter Walk-In',
      consigneeName: bConsignee.trim(),
      consigneePhone: bConsigneePhone.trim(),
      packages: Math.max(1, Math.round(Number(bPackages) || 1)),
      weightKg: Math.max(0.1, Number(bWeight) || 1),
      freightAmount: Math.max(0, Math.round(Number(bFreight) || 0)),
      paymentMode: bPayMode,
      paymentCollected: bPayMode === 'Paid',
      ewayBillNo: bEwayBill.trim() || undefined,
      assignedStaffId: staffIdToAssign || undefined,
      currentLocation: originCenter,
      officeContactPhone: resolvedPhone || undefined,
      ...(bParcelPhoto ? { parcelPhoto: bParcelPhoto } : {}),
      ...(bBillPhoto ? { billPhoto: bBillPhoto } : {}),
      ...(bBookingSignature ? { bookingSignature: bBookingSignature } : {}),
      bookingSignerName: resolvedClerkName,
      bookingSignerPost: resolvedClerkPost,
      trackingHistory: [initialCheckpoint],
      status: 'booked',
      bookingDate: dateNow,
      bookingTime: timeNow,
    };

    if (isStaffBooking) {
      const resetStaffBookingForm = () => {
        setBTo('');
        setBPincode('');
        setBConsignor('');
        setBConsignee('');
        setBConsigneePhone('');
        setBEwayBill('');
        setBOfficePhone('');
        setBParcelPhoto('');
        setBBillPhoto('');
        setBBookingSignature('');
        setBDocNo(generateDocNumber(bKind, data.consignments.length + 1, true));
        setLastStaffBookedReceipt(newEntry);
      };

      if (isAppStaff) {
        const ownerUid = staffCenterOwnerUid || publicCenterInfo?.ownerUid || '';
        if (!canWriteTransportCloud(firebaseUser) || !effectiveCenterId || !staffIdToAssign || !ownerUid) {
          showToast('Cloud staff link missing — ask Centre Admin to sync staff profile');
          return;
        }
        const saved = await submitStaffFieldBooking(firebaseUser, {
          centerId: effectiveCenterId,
          ownerUid,
          staffId: staffIdToAssign,
          staffName: assignedAgent?.name || 'Field Staff',
          companyName: displayCompanyName,
          cashChannel: bCashChannel,
          consignment: newEntry,
          queryContact: resolveCourierQueryContact(newEntry, {
            ...data,
            companyName: displayCompanyName,
            tollFreeOrPhone: displayHelpline || data.tollFreeOrPhone,
            centers: effectivePortalCenters,
          }),
        });
        if (!saved) {
          showToast('Could not submit field booking — check connection');
          return;
        }
        setStaffFieldBookings((prev) => [saved, ...prev]);
        resetStaffBookingForm();
        setBookingReceiptTarget({
          consignment: newEntry,
          cashChannel: bPayMode === 'Paid' ? bCashChannel : undefined,
          bookedByName: resolvedClerkName,
        });
        showToast(`Field booking ${doc} synced & receipt ready!`);
        return;
      }

      // Local PIN Staff on centre device (writes directly into local store + optional owner cloud tracking)
      const paidLedgerEntry: TransportLedgerEntry | null =
        bPayMode === 'Paid' && newEntry.freightAmount > 0
          ? {
              id: `led_bk_${Date.now()}`,
              type: 'booking_cash',
              amount: newEntry.freightAmount,
              mode: bCashChannel,
              date: dateNow,
              ...(staffIdToAssign ? { staffId: staffIdToAssign } : {}),
              docNo: doc,
              note: `Field Booking (${assignedAgent?.name || 'Staff'}): ${originCenter} → ${destCenter}`,
            }
          : null;

      const nextState: TransportWorkspaceData = {
        ...data,
        consignments: [newEntry, ...data.consignments],
        ledger: paidLedgerEntry ? [paidLedgerEntry, ...data.ledger] : data.ledger,
      };
      setData(nextState);
      if (
        !initialPublicTrackMode &&
        canWriteTransportCloud(firebaseUser) &&
        effectiveCenterId
      ) {
        void syncConsignmentPublicTracking(
          firebaseUser,
          effectiveCenterId,
          newEntry,
          nextState,
          resolveCourierQueryContact(newEntry, nextState)
        );
      }
      resetStaffBookingForm();
      setBookingReceiptTarget({
        consignment: newEntry,
        cashChannel: bPayMode === 'Paid' ? bCashChannel : undefined,
        bookedByName: resolvedClerkName,
      });
      showToast(`AWB ${doc} booked & receipt ready!`);
      return;
    }

    const paidLedgerEntry: TransportLedgerEntry | null =
      bPayMode === 'Paid' && newEntry.freightAmount > 0
        ? {
            id: `led_bk_${Date.now()}`,
            type: 'booking_cash',
            amount: newEntry.freightAmount,
            mode: bCashChannel,
            date: dateNow,
            ...(staffIdToAssign ? { staffId: staffIdToAssign } : {}),
            docNo: doc,
            note: `Paid Booking: ${originCenter} → ${destCenter} (${newEntry.consignorName})`,
          }
        : null;

    const nextState: TransportWorkspaceData = {
      ...data,
      consignments: [newEntry, ...data.consignments],
      ledger: paidLedgerEntry ? [paidLedgerEntry, ...data.ledger] : data.ledger,
    };
    setData(nextState);
    if (canWriteTransportCloud(firebaseUser) && effectiveCenterId) {
      void syncConsignmentPublicTracking(
        firebaseUser,
        effectiveCenterId,
        newEntry,
        nextState,
        resolveCourierQueryContact(newEntry, nextState)
      );
    }
    setAwbSearchInput('');
    setAppliedAwbSearch('');
    setListFilter('all');
    setSelectedConsignmentId(newEntry.id);
    setBTo('');
    setBPincode('');
    setBConsignee('');
    setBConsigneePhone('');
    setBEwayBill('');
    setBAssignedStaffId('');
    setBOfficePhone('');
    setBParcelPhoto('');
    setBBillPhoto('');
    setBBookingSignature('');
    setBDocNo(generateDocNumber(bKind, data.consignments.length + 1));
    setSection('tracking');
    setBookingReceiptTarget({
      consignment: newEntry,
      cashChannel: bPayMode === 'Paid' ? bCashChannel : undefined,
      bookedByName: resolvedClerkName,
    });
    showToast(`AWB / Doc No. ${doc} booked`);
  };

  const handleSavePickupRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkSender.trim() || !pkDestCity.trim()) {
      showToast('Enter Sender Name and Destination City');
      return;
    }
    const doc = generateDocNumber('Pickup Request', data.consignments.length);
    const pickupLoc = pkFromAddress.trim() || data.city || 'Customer Doorstep';
    const dateNow = todayIso();
    const timeNow = nowTimeLabel();

    if (portalRole !== 'center_admin') {
      const targetCid = initialCenterId || effectiveCenterId;
      if (targetCid) {
        await submitPublicTicketToCenter(targetCid, {
          ticketType: 'pickup',
          docNo: doc,
          senderOrCaller: pkSender.trim(),
          phone: pkPhone.trim(),
          fromLocation: pickupLoc,
          toCity: pkDestCity.trim(),
          pincode: pkPincode.trim(),
          packages: Math.max(1, Math.round(Number(pkPackages) || 1)),
          weightKg: Math.max(0.5, Number(pkWeight) || 1),
          note: `Customer portal pickup request`,
        });
      }
      if (!initialPublicTrackMode) {
        const req: TransportConsignment = {
          id: `cns_${Date.now()}`,
          docNo: doc,
          serviceKind: 'Pickup Request',
          partnerNetwork: CARRIER_NETWORKS[0],
          fromCenter: pickupLoc,
          toCenter: pkDestCity.trim(),
          pincode: pkPincode.trim(),
          consignorName: pkSender.trim(),
          consigneeName: `Pickup · ${pkDestCity.trim()}`,
          consigneePhone: pkPhone.trim(),
          packages: Math.max(1, Math.round(Number(pkPackages) || 1)),
          weightKg: Math.max(0.5, Number(pkWeight) || 1),
          freightAmount: 0,
          paymentMode: 'To-Pay',
          paymentCollected: false,
          currentLocation: pickupLoc,
          officeContactPhone: data.tollFreeOrPhone || undefined,
          trackingHistory: [
            {
              id: `cp_${Date.now()}`,
              statusLabel: 'Pickup Requested',
              location: pickupLoc,
              timestamp: `${dateNow} · ${timeNow}`,
              contactPhone: data.tollFreeOrPhone || undefined,
              note: `Pickup request logged for ${pkDestCity.trim()}`,
            },
          ],
          status: 'pickup',
          bookingDate: dateNow,
          bookingTime: timeNow,
        };
        setData((prev) => ({
          ...prev,
          consignments: [req, ...prev.consignments],
        }));
      }
      setPkSender('');
      setPkDestCity('');
      setPkPincode('');
      setPkPhone('');
      setPublicTicketConfirmed(`Pickup request ${doc} sent to Courier Centre!`);
      showToast(`Pickup request ${doc} submitted`);
      return;
    }

    const req: TransportConsignment = {
      id: `cns_${Date.now()}`,
      docNo: doc,
      serviceKind: 'Pickup Request',
      partnerNetwork: CARRIER_NETWORKS[0],
      fromCenter: pickupLoc,
      toCenter: pkDestCity.trim(),
      pincode: pkPincode.trim(),
      consignorName: pkSender.trim(),
      consigneeName: `Pickup · ${pkDestCity.trim()}`,
      consigneePhone: pkPhone.trim(),
      packages: Math.max(1, Math.round(Number(pkPackages) || 1)),
      weightKg: Math.max(0.5, Number(pkWeight) || 1),
      freightAmount: 0,
      paymentMode: 'To-Pay',
      paymentCollected: false,
      currentLocation: pickupLoc,
      officeContactPhone: data.tollFreeOrPhone || undefined,
      trackingHistory: [
        {
          id: `cp_${Date.now()}`,
          statusLabel: 'Pickup Requested',
          location: pickupLoc,
          timestamp: `${dateNow} · ${timeNow}`,
          contactPhone: data.tollFreeOrPhone || undefined,
          note: `Pickup request logged for ${pkDestCity.trim()}`,
        },
      ],
      status: 'pickup',
      bookingDate: dateNow,
      bookingTime: timeNow,
    };
    setData((prev) => ({
      ...prev,
      consignments: [req, ...prev.consignments],
    }));
    setPkSender('');
    setPkDestCity('');
    setPkPincode('');
    setPkPhone('');
    showToast(`Pickup Request ${doc} logged`);
  };

  const handleAdvanceStatus = (item: TransportConsignment) => {
    const meta = STATUS_DETAILS[item.status];
    if (!meta.next) return;
    if (meta.next === 'delivered') {
      openPodModal(item);
      return;
    }
    const nextStatus = meta.next;
    const nextLoc =
      nextStatus === 'booked'
        ? item.fromCenter
        : nextStatus === 'in_transit'
          ? `In Transit → ${item.toCenter}`
          : item.toCenter;
    const destBranch = findMatchingBranch(data.centers, nextLoc, item.pincode);
    const agent = item.assignedStaffId
      ? data.staff.find((s) => s.id === item.assignedStaffId)
      : undefined;
    const nextContact =
      (nextStatus === 'out_for_delivery' && agent?.phone) ||
      destBranch?.phone ||
      item.officeContactPhone ||
      data.tollFreeOrPhone ||
      undefined;

    const cp: TransportTrackingCheckpoint = {
      id: `cp_${Date.now()}`,
      statusLabel: STATUS_DETAILS[nextStatus].label,
      location: nextLoc,
      timestamp: `${todayIso()} · ${nowTimeLabel()}`,
      contactPhone: nextContact,
      note:
        nextStatus === 'out_for_delivery' && agent
          ? `Out for delivery with ${agent.name}`
          : undefined,
    };

    const updatedItem: TransportConsignment = {
      ...item,
      status: nextStatus,
      currentLocation: nextLoc,
      officeContactPhone: nextContact || item.officeContactPhone,
      trackingHistory: [cp, ...getEffectiveCheckpoints(item, data)],
    };

    setData((prev) => ({
      ...prev,
      consignments: prev.consignments.map((c) =>
        c.id === item.id ? updatedItem : c
      ),
    }));
    if (canWriteTransportCloud(firebaseUser) && effectiveCenterId) {
      void syncConsignmentPublicTracking(
        firebaseUser,
        effectiveCenterId,
        updatedItem,
        data,
        resolveCourierQueryContact(updatedItem, data)
      );
    }
    showToast(`${item.docNo} updated to ${STATUS_DETAILS[nextStatus].label}`);
  };

  const openLiveTrackModal = (item: TransportConsignment) => {
    const resolved = resolveCourierQueryContact(item, data);
    setTrackUpdateTarget(item);
    setTrStatus(item.status);
    setTrLocation(resolveCurrentLocation(item));
    setTrAgentId(item.assignedStaffId || '');
    setTrOfficePhone(
      item.officeContactPhone || (resolved.hasPhone ? resolved.phone : '')
    );
    setTrNote('');
  };

  const handleSaveLiveTrackingUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackUpdateTarget) return;
    const loc = trLocation.trim() || resolveCurrentLocation(trackUpdateTarget);
    const agent = trAgentId
      ? data.staff.find((s) => s.id === trAgentId)
      : undefined;
    const matchedBranch = findMatchingBranch(
      data.centers,
      loc,
      trackUpdateTarget.pincode
    );
    const contact =
      trOfficePhone.trim() ||
      agent?.phone ||
      matchedBranch?.phone ||
      data.tollFreeOrPhone ||
      '';
    const stamped = `${todayIso()} · ${nowTimeLabel()}`;
    const cp: TransportTrackingCheckpoint = {
      id: `cp_${Date.now()}`,
      statusLabel: STATUS_DETAILS[trStatus].label,
      location: loc,
      timestamp: stamped,
      contactPhone: contact || undefined,
      note:
        trNote.trim() ||
        (agent ? `Handled by ${agent.name} (${agent.post})` : undefined),
    };

    const updatedItem: TransportConsignment = {
      ...trackUpdateTarget,
      status: trStatus,
      currentLocation: loc,
      assignedStaffId: trAgentId || undefined,
      officeContactPhone: contact || trackUpdateTarget.officeContactPhone,
      deliveredAt:
        trStatus === 'delivered'
          ? trackUpdateTarget.deliveredAt || stamped
          : trackUpdateTarget.deliveredAt,
      complaintNote:
        trStatus === 'hold'
          ? trNote.trim() || trackUpdateTarget.complaintNote || 'Held at hub'
          : trStatus === 'delivered'
            ? undefined
            : trackUpdateTarget.complaintNote,
      trackingHistory: [cp, ...getEffectiveCheckpoints(trackUpdateTarget, data)],
    };

    setData((prev) => ({
      ...prev,
      consignments: prev.consignments.map((c) =>
        c.id === trackUpdateTarget.id ? updatedItem : c
      ),
    }));
    if (canWriteTransportCloud(firebaseUser) && effectiveCenterId) {
      void syncConsignmentPublicTracking(
        firebaseUser,
        effectiveCenterId,
        updatedItem,
        data,
        resolveCourierQueryContact(updatedItem, data)
      );
    }
    showToast(`Live tracking updated for ${trackUpdateTarget.docNo}`);
    setTrackUpdateTarget(null);
  };

  const openPodModal = (item: TransportConsignment) => {
    setPodModalTarget(item);
    setPodReceiver(item.podReceiver || item.consigneeName || '');
    setPodReceiverPost(item.podReceiverPost || '');
    setPodPhone(item.podPhone || item.consigneePhone || '');
    setPodRemark(item.complaintNote || '');
    setPodCashMode('Cash');
    setPodSignatureDraft(item.podSignature || '');
    setPodSignedPhotoDraft(item.podSignedPhoto || '');
    setPodProofMode(
      item.podSignedPhoto && !item.podSignature ? 'signed_copy' : 'digital_sign'
    );
  };

  const handleSavePodDelivered = () => {
    if (!podModalTarget) return;
    const stamped = `${todayIso()} · ${nowTimeLabel()}`;
    const destBranch = findMatchingBranch(
      data.centers,
      podModalTarget.toCenter,
      podModalTarget.pincode
    );
    const agent = podModalTarget.assignedStaffId
      ? data.staff.find((s) => s.id === podModalTarget.assignedStaffId)
      : undefined;
    const contact =
      agent?.phone ||
      destBranch?.phone ||
      podModalTarget.officeContactPhone ||
      data.tollFreeOrPhone ||
      undefined;
    const signerName = podReceiver.trim() || podModalTarget.consigneeName;
    const signerPost = podReceiverPost.trim();
    const cp: TransportTrackingCheckpoint = {
      id: `cp_${Date.now()}`,
      statusLabel: 'Delivered (POD)',
      location: podModalTarget.toCenter,
      timestamp: stamped,
      contactPhone: contact,
      note: `Received by ${signerName}${signerPost ? ` (${signerPost})` : ''}`,
    };

    const shouldCollectToPay =
      podModalTarget.paymentMode === 'To-Pay' &&
      !podModalTarget.paymentCollected &&
      podModalTarget.freightAmount > 0;

    const toPayLedgerEntry: TransportLedgerEntry | null = shouldCollectToPay
      ? {
          id: `led_pod_${Date.now()}`,
          type: 'to_pay_collected',
          amount: podModalTarget.freightAmount,
          mode: podCashMode,
          date: todayIso(),
          ...(podModalTarget.assignedStaffId
            ? { staffId: podModalTarget.assignedStaffId }
            : {}),
          docNo: podModalTarget.docNo,
          note: `To-Pay / COD on POD (${podModalTarget.consigneeName})`,
        }
      : null;

    const updatedItem: TransportConsignment = {
      ...podModalTarget,
      status: 'delivered',
      currentLocation: podModalTarget.toCenter,
      deliveredAt: stamped,
      paymentCollected: shouldCollectToPay ? true : podModalTarget.paymentCollected,
      podReceiver: signerName,
      podReceiverPost: signerPost || undefined,
      podPhone: podPhone.trim() || podModalTarget.consigneePhone,
      podSignature: podSignatureDraft || undefined,
      podSignedPhoto: podSignedPhotoDraft || undefined,
      complaintNote: undefined,
      trackingHistory: [cp, ...getEffectiveCheckpoints(podModalTarget, data)],
    };

    setData((prev) => ({
      ...prev,
      consignments: prev.consignments.map((c) =>
        c.id === podModalTarget.id ? updatedItem : c
      ),
      ledger: toPayLedgerEntry ? [toPayLedgerEntry, ...prev.ledger] : prev.ledger,
    }));
    if (canWriteTransportCloud(firebaseUser) && effectiveCenterId) {
      void syncConsignmentPublicTracking(
        firebaseUser,
        effectiveCenterId,
        updatedItem,
        data,
        resolveCourierQueryContact(updatedItem, data)
      );
    }
    showToast(
      shouldCollectToPay
        ? `POD saved & ${formatInr(podModalTarget.freightAmount)} added to Cash Galla`
        : `POD saved for ${podModalTarget.docNo}`
    );
    setPodModalTarget(null);
  };

  const handleMarkHold = () => {
    if (!podModalTarget) return;
    const holdLoc = podModalTarget.currentLocation || podModalTarget.toCenter;
    const holdNote = podRemark.trim() || 'Held for receiver confirmation';
    const cp: TransportTrackingCheckpoint = {
      id: `cp_${Date.now()}`,
      statusLabel: 'On Hold',
      location: holdLoc,
      timestamp: `${todayIso()} · ${nowTimeLabel()}`,
      contactPhone:
        podModalTarget.officeContactPhone || data.tollFreeOrPhone || undefined,
      note: holdNote,
    };

    const updatedItem: TransportConsignment = {
      ...podModalTarget,
      status: 'hold',
      complaintNote: holdNote,
      trackingHistory: [cp, ...getEffectiveCheckpoints(podModalTarget, data)],
    };

    setData((prev) => ({
      ...prev,
      consignments: prev.consignments.map((c) =>
        c.id === podModalTarget.id ? updatedItem : c
      ),
    }));
    if (canWriteTransportCloud(firebaseUser) && effectiveCenterId) {
      void syncConsignmentPublicTracking(
        firebaseUser,
        effectiveCenterId,
        updatedItem,
        data,
        resolveCourierQueryContact(updatedItem, data)
      );
    }
    showToast(`${podModalTarget.docNo} marked On Hold`);
    setPodModalTarget(null);
  };

  const handleDeleteConsignment = (id: string) => {
    const target = data.consignments.find((c) => c.id === id);
    setData((prev) => ({
      ...prev,
      consignments: prev.consignments.filter((c) => c.id !== id),
    }));
    if (target && canWriteTransportCloud(firebaseUser)) {
      void deleteConsignmentPublicTracking(firebaseUser, target.docNo);
    }
    if (selectedConsignmentId === id) setSelectedConsignmentId(null);
    showToast('Consignment removed');
  };

  const handleAddBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (portalRole !== 'center_admin') return;
    if (!ctrName.trim() || !ctrCity.trim()) {
      showToast('Enter Branch Name and City');
      return;
    }
    const nextBranch: TransportCenter = {
      id: `ctr_${Date.now()}`,
      name: ctrName.trim(),
      code: (ctrCode.trim() || `${ctrCity.trim().slice(0, 3)}-${data.centers.length + 1}`).toUpperCase(),
      city: ctrCity.trim(),
      state: ctrState.trim(),
      pincode: ctrPin.trim() || '000000',
      phone: ctrPhone.trim(),
      network: ctrNetwork,
    };
    setData((prev) => ({ ...prev, centers: [nextBranch, ...prev.centers] }));
    setCtrName('');
    setCtrCode('');
    setCtrCity('');
    setCtrState('');
    setCtrPin('');
    setCtrPhone('');
    showToast(`Branch ${nextBranch.code} added`);
  };

  const handleDeleteBranch = (id: string) => {
    if (portalRole !== 'center_admin') return;
    setData((prev) => ({
      ...prev,
      centers: prev.centers.filter((c) => c.id !== id),
    }));
    showToast('Branch removed');
  };

  const handleSaveComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmpDocNo.trim() || !cmpNote.trim()) {
      showToast('Enter AWB / Docket No. and Grievance details');
      return;
    }
    const cleanDoc = cmpDocNo.trim().toUpperCase();
    if (portalRole !== 'center_admin') {
      const targetCid = initialCenterId || effectiveCenterId;
      if (targetCid) {
        await submitPublicTicketToCenter(targetCid, {
          ticketType: 'complaint',
          docNo: cleanDoc,
          senderOrCaller: cmpPhone.trim() || 'Customer',
          phone: cmpPhone.trim(),
          category: cmpCategory,
          note: cmpNote.trim(),
        });
      }
      if (!initialPublicTrackMode) {
        const nextTicket: TransportComplaint = {
          id: `cmp_${Date.now()}`,
          docNo: cleanDoc,
          category: cmpCategory,
          callerPhone: cmpPhone.trim(),
          note: cmpNote.trim(),
          status: 'open',
          createdAt: `${todayIso()} · ${nowTimeLabel()}`,
        };
        setData((prev) => ({
          ...prev,
          complaints: [nextTicket, ...(prev.complaints || [])],
        }));
      }
      setCmpDocNo('');
      setCmpPhone('');
      setCmpNote('');
      setPublicTicketConfirmed(`Grievance logged for ${cleanDoc}. Our support team will contact you.`);
      showToast(`Grievance logged for ${cleanDoc}`);
      return;
    }

    const nextTicket: TransportComplaint = {
      id: `cmp_${Date.now()}`,
      docNo: cleanDoc,
      category: cmpCategory,
      callerPhone: cmpPhone.trim(),
      note: cmpNote.trim(),
      status: 'open',
      createdAt: `${todayIso()} · ${nowTimeLabel()}`,
    };
    setData((prev) => ({
      ...prev,
      complaints: [nextTicket, ...(prev.complaints || [])],
    }));
    setCmpDocNo('');
    setCmpPhone('');
    setCmpNote('');
    showToast(`Grievance logged for ${nextTicket.docNo}`);
  };

  const handleToggleComplaintStatus = (id: string) => {
    if (portalRole !== 'center_admin') return;
    setData((prev) => ({
      ...prev,
      complaints: (prev.complaints || []).map((t) =>
        t.id === id
          ? { ...t, status: t.status === 'open' ? 'resolved' : 'open' }
          : t
      ),
    }));
  };

  const activeStaffUser: TransportStaffMember | null = useMemo(() => {
    if (!loggedInStaffId) return null;
    return data.staff.find((s) => s.id === loggedInStaffId) || null;
  }, [loggedInStaffId, data.staff]);

  const resolvedBookingSigner = useMemo(() => {
    if (portalRole === 'staff' && activeStaffUser) {
      return {
        name: activeStaffUser.name,
        post: activeStaffUser.post || 'Field Staff',
        phone: activeStaffUser.phone || '',
        fromStaffManagement: true,
      };
    }
    const selectedStaff = bAssignedStaffId
      ? data.staff.find((s) => s.id === bAssignedStaffId)
      : undefined;
    if (selectedStaff) {
      return {
        name: selectedStaff.name,
        post: selectedStaff.post || 'Booking Clerk',
        phone: selectedStaff.phone || '',
        fromStaffManagement: true,
      };
    }
    return {
      name: data.ownerName?.trim() || 'Centre Owner',
      post: 'Hub Manager',
      phone: displayHelpline || data.tollFreeOrPhone || '',
      fromStaffManagement: false,
    };
  }, [
    portalRole,
    activeStaffUser,
    bAssignedStaffId,
    data.staff,
    data.ownerName,
    displayHelpline,
    data.tollFreeOrPhone,
  ]);

  const handleStaffLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const idTrim = staffLoginIdentifier.trim().toLowerCase();
    const pinTrim = staffLoginPin.trim();
    if (!idTrim || !pinTrim) {
      setLoginError('Enter Registered Mobile / Name and Staff PIN.');
      return;
    }
    const cleanPhoneInput = idTrim.replace(/\D/g, '');
    const matched = data.staff.find((s) => {
      const sName = s.name.trim().toLowerCase();
      const sPhone = (s.phone || '').replace(/\D/g, '');
      const idMatches =
        sName === idTrim ||
        (cleanPhoneInput.length >= 6 &&
          (sPhone === cleanPhoneInput || sPhone.endsWith(cleanPhoneInput.slice(-10))));
      if (!idMatches) return false;
      const expectedPin =
        (s.accessPin || '').trim() ||
        (sPhone.length >= 4 ? sPhone.slice(-4) : '1234');
      return pinTrim === expectedPin;
    });

    if (!matched) {
      setLoginError(
        'Invalid Staff Mobile/Name or PIN. Default PIN is last 4 digits of staff mobile (or 1234).'
      );
      return;
    }

    setLoggedInStaffId(matched.id);
    setPortalRole('staff');
    setLoginError('');
    setStaffLoginPin('');
    setClientLoginOpen(false);
    setSection('staff');
    showToast(`Logged in as ${matched.name} (${matched.post})`);
  };

  const canUnlockAdminInThisBrowser = useMemo(() => {
    if (!initialPublicTrackMode) return true;
    if (!canWriteTransportCloud(firebaseUser)) return false;
    if (publicCenterInfo?.ownerUid) {
      return firebaseUser.uid === publicCenterInfo.ownerUid;
    }
    if (initialCenterId) {
      return (
        resolveTransportCenterId(firebaseUser.uid, activeCloudShopId) ===
        initialCenterId
      );
    }
    return false;
  }, [
    initialPublicTrackMode,
    firebaseUser,
    publicCenterInfo?.ownerUid,
    initialCenterId,
    activeCloudShopId,
  ]);

  const handleAdminUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUnlockAdminInThisBrowser) {
      setLoginError(
        'Sign in with the registered Service Centre Owner Google Account first.'
      );
      return;
    }
    const expectedPin = (data.adminLockPin || '0000').trim();
    if (adminPinInput.trim() !== expectedPin) {
      setLoginError(`Incorrect Centre Lock PIN. (Default PIN is 0000 if not set)`);
      return;
    }
    setData((prev) => ({ ...prev, isPortalLocked: false }));
    setPortalRole('center_admin');
    setLoggedInStaffId(null);
    setLoginError('');
    setAdminPinInput('');
    setClientLoginOpen(false);
    showToast('Service Centre Admin unlocked');
  };

  const bannerInfo = useMemo(() => {
    switch (section) {
      case 'booking':
        return {
          title: portalRole === 'staff' ? 'Outdoor Field Booking' : 'New AWB / Docket Booking',
          crumb: 'Home / New Booking',
        };
      case 'network':
        return { title: 'Branch & Pincode Network', crumb: 'Home / Network Directory' };
      case 'pickup':
      case 'estimate':
        return { title: 'Pickup & Freight Rate', crumb: 'Home / Pickup & Estimate' };
      case 'complain':
      case 'contact':
        return { title: 'Support & Hub Contact', crumb: 'Home / Support & Contact' };
      case 'staff':
        return {
          title: portalRole === 'staff' ? 'My Attendance & Salary' : 'Staff Management & Payroll',
          crumb: portalRole === 'staff' ? 'Home / My Staff Data' : 'Home / Staff Management',
        };
      case 'galla':
        return { title: 'Daily Cash Galla', crumb: 'Home / Cash Galla' };
      default:
        return { title: 'Live AWB Tracking', crumb: 'Home / Shipment Status' };
    }
  }, [section, portalRole]);

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold shadow-lg flex items-center gap-2 border border-slate-700"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* ======================== TOP BAR (CONCISE WORKSPACE CONTROLS) ======================== */}
      <div
        className={`border-b text-xs ${
          isDark
            ? 'bg-slate-950 border-slate-800 text-slate-300'
            : 'bg-white border-slate-200 text-slate-700'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 py-2 flex items-center justify-between gap-3">
          {/* Left: Brand Title & Active Role Status */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSection('tracking')}
              className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-md"
            >
              <Truck className="w-4 h-4 sm:w-5 sm:h-5 text-[#e6680c] shrink-0" />
              <span className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-white font-display truncate max-w-[170px] sm:max-w-none">
                {displayCompanyName}
              </span>
            </button>
            <span
              className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border whitespace-nowrap ${
                portalRole === 'center_admin'
                  ? 'border-amber-300/70 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                  : portalRole === 'staff'
                    ? 'border-emerald-300/70 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
              }`}
            >
              {portalRole === 'center_admin'
                ? 'Centre Admin'
                : portalRole === 'staff'
                  ? `Staff · ${activeStaffUser?.name || 'Field Desk'}`
                  : 'Customer Tracking'}
            </span>
          </div>

          {/* Right: Focused Primary Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {portalRole === 'center_admin' && (
              <>
                <button
                  type="button"
                  onClick={handleLockCustomerView}
                  title="Lock portal for customers (hides Staff, Galla & AWB List)"
                  className={`h-8 px-2.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                    isDark
                      ? 'border-amber-800 bg-amber-950/40 text-amber-300 hover:bg-amber-950/70'
                      : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Lock View</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyTrackLink()}
                  title="Copy customer tracking link"
                  className={`h-8 px-2.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                    isDark
                      ? 'border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Copy className="w-3.5 h-3.5 text-[#e6680c]" />
                  <span className="hidden md:inline">Track Link</span>
                </button>
                <button
                  type="button"
                  onClick={onSwitchBusiness}
                  className={`h-8 px-2.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                    isDark
                      ? 'border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-[#e6680c]" />
                  <span className="hidden sm:inline">Switch</span>
                </button>
              </>
            )}

            {portalRole === 'staff' && (
              <button
                type="button"
                onClick={() => {
                  if (isAppStaff) {
                    void onSignOut();
                    return;
                  }
                  setLoggedInStaffId(null);
                  setPortalRole('public');
                  setSection('tracking');
                  showToast('Logged out from Staff view');
                }}
                className={`h-8 px-2.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                  isDark
                    ? 'border-rose-900/60 bg-slate-900 text-rose-400 hover:bg-rose-950/40'
                    : 'border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100'
                }`}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            )}

            {portalRole === 'public' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setLoginError('');
                    setClientLoginOpen(true);
                  }}
                  className={`h-8 px-2.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                    isDark
                      ? 'border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#e6680c]" />
                  <span>Centre / Staff Login</span>
                </button>
                {initialPublicTrackMode && onExitPublicTrack && (
                  <button
                    type="button"
                    onClick={onExitPublicTrack}
                    className={`h-8 px-2.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 ${
                      isDark
                        ? 'border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 text-[#e6680c]" />
                    <span className="hidden sm:inline">Setup</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className={`w-8 h-8 rounded-md flex items-center justify-center border transition-colors shrink-0 ${
                isDark
                  ? 'border-slate-800 bg-slate-900 text-amber-300 hover:bg-slate-800'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* ======================== SAFFRON PORTAL HEADER ======================== */}
      <header className="bg-[#e6680c] dark:bg-[#9a4206] text-white">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold tracking-wider text-amber-100 uppercase">
              {publicCenterInfo?.serviceType || data.serviceType}
              {(publicCenterInfo?.city || data.city)
                ? ` · ${publicCenterInfo?.city || data.city}`
                : ''}
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight leading-tight">
              {displayCompanyName}
            </h1>
          </div>

          {/* Single Branch / Pincode Quick Finder (no duplicate AWB bar) */}
          <div className="flex items-center gap-2">
            <div className="flex items-stretch rounded-md overflow-hidden shadow-sm bg-white text-slate-900 flex-1 sm:flex-initial">
              <input
                type="text"
                value={centerSearchInput}
                onChange={(e) => setCenterSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') runCenterSearch();
                }}
                placeholder="Find Branch / Pincode / City"
                className="w-full sm:w-56 px-3 py-1.5 text-xs font-semibold focus:outline-none placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={runCenterSearch}
                className="px-3 bg-slate-100 hover:bg-slate-200 border-l border-slate-200 text-slate-800 text-xs font-extrabold whitespace-nowrap transition-colors"
              >
                Find
              </button>
            </div>
          </div>
        </div>

        {/* Amber Sub-Menu Bar: Core sections first, Staff Management & Cash Galla strictly LAST */}
        <nav
          aria-label="Portal Navigation"
          className="bg-[#f5a017] dark:bg-amber-900/95 text-slate-950 dark:text-amber-50 border-t border-amber-400/40"
        >
          <div className="max-w-6xl mx-auto px-4 flex items-center justify-between gap-2 overflow-x-auto">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'tracking' as const, label: 'Home', match: ['tracking'] },
                  ...(portalRole === 'center_admin' || portalRole === 'staff'
                    ? [{ id: 'booking' as const, label: 'New Booking', match: ['booking'] }]
                    : []),
                  { id: 'network' as const, label: 'Network', match: ['network'] },
                  { id: 'pickup' as const, label: 'Pickup & Rate', match: ['pickup', 'estimate'] },
                  {
                    id: 'complain' as const,
                    label: 'Support & Contact',
                    match: ['complain', 'contact'],
                  },
                ]
              ).map((item) => {
                const active = item.match.includes(section);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`px-3.5 py-2.5 text-xs sm:text-[13px] whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                      active
                        ? 'font-extrabold border-slate-950 dark:border-amber-200 bg-black/10'
                        : 'font-semibold border-transparent hover:bg-black/5'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {(portalRole === 'center_admin' || portalRole === 'staff') && (
              <div className="flex items-center gap-1 pl-2 border-l border-amber-600/30 dark:border-amber-700/60 shrink-0">
                <button
                  type="button"
                  onClick={() => setSection('staff')}
                  className={`px-3.5 py-2.5 text-xs sm:text-[13px] whitespace-nowrap shrink-0 transition-colors border-b-2 inline-flex items-center gap-1.5 ${
                    section === 'staff'
                      ? 'font-extrabold border-slate-950 dark:border-amber-200 bg-black/10'
                      : 'font-semibold border-transparent hover:bg-black/5'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{portalRole === 'staff' ? 'My Staff Data' : 'Staff Management'}</span>
                </button>
                {portalRole === 'center_admin' && (
                  <button
                    type="button"
                    onClick={() => setSection('galla')}
                    className={`px-3.5 py-2.5 text-xs sm:text-[13px] whitespace-nowrap shrink-0 transition-colors border-b-2 inline-flex items-center gap-1.5 ${
                      section === 'galla'
                        ? 'font-extrabold border-slate-950 dark:border-amber-200 bg-black/10'
                        : 'font-semibold border-transparent hover:bg-black/5'
                    }`}
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    <span>Cash Galla</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </nav>
      </header>

      {/* ======================== COMPACT LOGISTICS HORIZON HEADER ======================== */}
      <div className="relative h-20 sm:h-24 w-full overflow-hidden bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <img
          src={courierHorizonBanner}
          alt="Express courier and freight logistics hub at golden hour"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-[50%_72%]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-900/70 to-amber-950/45" />
        <div className="relative max-w-6xl mx-auto h-full px-4 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-amber-300 font-display">
              {bannerInfo.title}
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-200 mt-0.5 font-medium">
              {bannerInfo.crumb}
            </p>
          </div>
          {displayHelpline && (
            <a
              href={`tel:${displayHelpline.replace(/[^+\d]/g, '')}`}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-mono font-semibold text-white transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-amber-300" />
              <span>{displayHelpline}</span>
            </a>
          )}
        </div>
      </div>

      {/* ======================== MAIN PORTAL CONTENT ======================== */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6">
        {/* ==================== VIEW 1: AWB TRACKING DETAIL (HOME) ==================== */}
        {section === 'tracking' && (
          <div className="space-y-6">
            {/* Single Primary AWB Tracking Bar */}
            <div
              className={`p-4 sm:p-5 rounded-lg border flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                isDark
                  ? 'bg-slate-900 border-slate-800'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex-1 max-w-xl">
                <div className="flex items-stretch gap-2">
                  <input
                    ref={awbInputRef}
                    type="text"
                    value={awbSearchInput}
                    onChange={(e) => setAwbSearchInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') runAwbSearch();
                    }}
                    placeholder="Enter AWB / Docket No. (comma-separated for multiple)"
                    className={`flex-1 px-3.5 py-2.5 text-sm rounded border focus:outline-none focus:ring-2 focus:ring-[#e6680c] ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={runAwbSearch}
                    className="px-5 py-2.5 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-extrabold whitespace-nowrap transition-colors"
                  >
                    Track
                  </button>
                  {appliedAwbSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setAwbSearchInput('');
                        setAppliedAwbSearch('');
                        setPublicSearchResults([]);
                      }}
                      className={`px-3 py-2.5 rounded border text-xs font-semibold ${
                        isDark
                          ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                          : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Clear
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                  Example: 410800004382, DWB26104202
                </p>
              </div>

              {/* Concise Quick Actions */}
              <div className="flex flex-wrap lg:flex-col lg:items-end gap-x-5 gap-y-1 text-xs">
                <div className="font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                  Helpline:{' '}
                  {displayHelpline ? (
                    <a
                      href={`tel:${displayHelpline.replace(/[^+\d]/g, '')}`}
                      className="text-sky-700 dark:text-sky-400 font-mono hover:underline"
                    >
                      {displayHelpline}
                    </a>
                  ) : (
                    <span className="text-slate-500 font-normal">See Support &amp; Contact</span>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setSection('pickup')}
                    className="text-sky-700 dark:text-sky-400 hover:underline font-semibold"
                  >
                    Pickup &amp; Rate
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('complain')}
                    className="text-sky-700 dark:text-sky-400 hover:underline font-semibold"
                  >
                    Report Issue
                  </button>
                </div>
              </div>
            </div>

            {portalRole !== 'center_admin' ? (
              <div className="space-y-4">
                {!appliedAwbSearch ? (
                  <div
                    className={`border rounded-lg p-7 sm:p-10 text-center space-y-3 ${
                      isDark
                        ? 'bg-slate-900 border-slate-800'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <ShieldCheck className="w-9 h-9 mx-auto text-[#e6680c]" />
                    <h3 className="text-base font-extrabold">
                      Enter Your Exact AWB / Docket Number Above
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                      For customer privacy and parcel security, other AWB numbers, sender/receiver
                      mobile numbers, and internal hub data remain hidden.
                    </p>
                    {isAppStaff && !activeStaffUser && (
                      <div
                        className={`max-w-md mx-auto px-3 py-2 rounded border text-[11px] font-semibold ${
                          isDark
                            ? 'bg-amber-950/40 border-amber-800 text-amber-200'
                            : 'bg-amber-50 border-amber-200 text-amber-900'
                        }`}
                      >
                        Apna Staff Account active karne ke liye Centre Owner se Staff Management me apna 10-digit mobile number add/sync karwayein.
                      </div>
                    )}
                    <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
                      {portalRole === 'staff' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => openBookingForm('Courier Parcel')}
                            className="px-4 py-2 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>New Field Booking</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSection('staff')}
                            className={`px-4 py-2 rounded border text-xs font-bold inline-flex items-center gap-1.5 ${
                              isDark
                                ? 'border-emerald-700 text-emerald-300 hover:bg-emerald-950/40'
                                : 'border-emerald-300 text-emerald-800 hover:bg-emerald-50'
                            }`}
                          >
                            <User className="w-3.5 h-3.5" />
                            <span>My Staff Data</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setSection('pickup')}
                            className="px-4 py-2 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <Package className="w-3.5 h-3.5" />
                            <span>Schedule Pickup / Rate</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setLoginError('');
                              setClientLoginOpen(true);
                            }}
                            className={`px-4 py-2 rounded border text-xs font-bold inline-flex items-center gap-1.5 ${
                              isDark
                                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <KeyRound className="w-3.5 h-3.5 text-[#e6680c]" />
                            <span>Centre / Staff Login</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ) : publicSearching ? (
                  <div
                    className={`border rounded-lg p-10 text-center text-xs font-semibold text-slate-500 ${
                      isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    Fetching live consignment tracking details...
                  </div>
                ) : publicSearchResults.length === 0 ? (
                  <div
                    className={`border rounded-lg p-8 text-center space-y-2 ${
                      isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <Package className="w-9 h-9 mx-auto text-slate-400" />
                    <h3 className="text-sm font-extrabold">
                      No Shipment Found for &ldquo;{appliedAwbSearch}&rdquo;
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                      Please check the exact AWB / Docket number on your receipt, or contact helpline{' '}
                      <span className="font-mono font-bold text-sky-700 dark:text-sky-400">
                        {displayHelpline || 'in Contact Us'}
                      </span>
                      .
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {publicSearchResults.map((rec) => {
                      const stepIdx = getTrackingStepIndex(rec.status);
                      const steps = ['Booked', 'In Transit', 'Out For Delivery', 'Delivered'];
                      return (
                        <section
                          key={rec.docNo}
                          className={`border rounded-lg overflow-hidden p-4 sm:p-6 space-y-5 ${
                            isDark
                              ? 'bg-slate-900 border-slate-800'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="border border-slate-300 dark:border-slate-700 rounded overflow-hidden">
                            <div className="bg-[#eab286] dark:bg-amber-900/70 text-slate-950 dark:text-amber-50 px-4 py-2 flex items-center justify-between">
                              <span className="text-xs font-extrabold tracking-wide">
                                Tracking Summary · {rec.companyName}
                              </span>
                              <span className="text-[11px] font-semibold">
                                {rec.serviceKind}
                                {rec.partnerNetwork ? ` · ${rec.partnerNetwork}` : ''}
                              </span>
                            </div>

                            <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs sm:text-sm">
                              <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5">
                                <span className="font-bold text-slate-700 dark:text-slate-300">
                                  Doc No. :
                                </span>
                                <span className="font-mono font-extrabold tabular-nums text-slate-900 dark:text-white">
                                  {rec.docNo}
                                </span>
                              </div>
                              <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5">
                                <span className="font-bold text-slate-700 dark:text-slate-300">
                                  From Center :
                                </span>
                                <span>{rec.fromCenter}</span>
                              </div>
                              <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5">
                                <span className="font-bold text-slate-700 dark:text-slate-300">
                                  To Center :
                                </span>
                                <span>
                                  {rec.toCenter}
                                  {rec.pincode ? ` · PIN ${rec.pincode}` : ''}
                                </span>
                              </div>
                              <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5">
                                <span className="font-bold text-slate-700 dark:text-slate-300">
                                  Date / Time :
                                </span>
                                <span className="tabular-nums">
                                  {rec.bookingDate} {rec.bookingTime ? `· ${rec.bookingTime}` : ''}
                                </span>
                              </div>
                              <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5">
                                <span className="font-bold text-slate-700 dark:text-slate-300">
                                  Packages / Wt :
                                </span>
                                <span className="tabular-nums">
                                  {rec.packages || 1} Pkg · {rec.weightKg || 1} kg
                                </span>
                              </div>
                              <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5 bg-amber-50/60 dark:bg-amber-950/20">
                                <span className="font-bold text-slate-700 dark:text-slate-300">
                                  Current Location :
                                </span>
                                <span className="font-bold text-[#c2410c] dark:text-amber-300">
                                  {rec.currentLocation}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div
                            className={`border rounded p-4 space-y-3 ${
                              isDark
                                ? 'border-slate-800 bg-slate-950/60'
                                : 'border-slate-200 bg-slate-50/70'
                            }`}
                          >
                            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                              Live Tracking Progress
                            </div>
                            <div className="grid grid-cols-4 gap-2">
                              {steps.map((label, idx) => {
                                const done = idx <= stepIdx && rec.status !== 'hold';
                                const current = idx === stepIdx;
                                return (
                                  <div key={label} className="space-y-1.5">
                                    <div
                                      className={`h-2 rounded-full transition-colors ${
                                        rec.status === 'hold' && idx === 2
                                          ? 'bg-rose-600'
                                          : done
                                            ? 'bg-emerald-600'
                                            : isDark
                                              ? 'bg-slate-800'
                                              : 'bg-slate-200'
                                      }`}
                                    />
                                    <div
                                      className={`text-[11px] leading-tight ${
                                        current
                                          ? 'font-extrabold text-slate-900 dark:text-white'
                                          : done
                                            ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                                            : 'text-slate-500 dark:text-slate-400'
                                      }`}
                                    >
                                      {label}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {rec.trackingHistory.length > 0 && (
                              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                  Scan & Hub Movement History ({rec.trackingHistory.length})
                                </div>
                                <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                                  {rec.trackingHistory.map((cp) => (
                                    <div
                                      key={cp.id}
                                      className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                                    >
                                      <div>
                                        <span className="font-bold">{cp.location}</span>
                                        <span className="text-slate-400 mx-1.5">·</span>
                                        <span className="font-semibold text-sky-700 dark:text-sky-400">
                                          {cp.statusLabel}
                                        </span>
                                        {cp.note && (
                                          <span className="text-slate-500 dark:text-slate-400">
                                            {' '}
                                            ({cp.note})
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                                        {cp.timestamp}
                                        {cp.contactPhone ? ` · Ph: ${cp.contactPhone}` : ''}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="flex-1 text-xs sm:text-sm space-y-1.5">
                              <div className={`font-bold ${STATUS_DETAILS[rec.status].textTone}`}>
                                {rec.status === 'delivered'
                                  ? `Delivered On Dated ${rec.deliveredAt || rec.bookingDate} By ${rec.toCenter.toUpperCase()}${rec.podReceiver ? ` (${rec.podReceiver}${rec.podReceiverPost ? ` · ${rec.podReceiverPost}` : ''})` : ''}`
                                  : `${STATUS_DETAILS[rec.status].label} · Currently at ${rec.currentLocation}`}
                              </div>
                              {rec.complaintNote && (
                                <div className="text-rose-600 dark:text-rose-400 font-medium">
                                  Note: {rec.complaintNote}
                                </div>
                              )}
                              <div className="text-slate-600 dark:text-slate-300 text-xs font-semibold">
                                For Any Query, Contact — {rec.queryContactLabel || `${rec.companyName} Helpline`}:{' '}
                                {rec.queryContactPhone || displayHelpline ? (
                                  <a
                                    href={`tel:${(rec.queryContactPhone || displayHelpline || '').replace(/[^+\d]/g, '')}`}
                                    className="font-mono text-sky-700 dark:text-sky-400 hover:underline"
                                  >
                                    {rec.queryContactPhone || displayHelpline}
                                  </a>
                                ) : (
                                  <span className="text-slate-500">Check Support &amp; Contact</span>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopyTrackingSummary({
                                    docNo: rec.docNo,
                                    fromCenter: rec.fromCenter,
                                    toCenter: rec.toCenter,
                                    statusLabel: STATUS_DETAILS[rec.status].label,
                                    currentLocation: rec.currentLocation,
                                    queryPhone: rec.queryContactPhone || displayHelpline,
                                  })
                                }
                                className={`px-3.5 py-2 rounded border text-xs font-bold inline-flex items-center gap-1.5 ${
                                  isDark
                                    ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                    : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                <Copy className="w-3.5 h-3.5 text-[#e6680c]" />
                                <span>Copy Slip</span>
                              </button>
                              {rec.status === 'delivered' && (
                                <button
                                  type="button"
                                  onClick={() => setPublicPodTarget(rec)}
                                  className="px-5 py-2 rounded bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs font-extrabold"
                                >
                                  Show POD
                                </button>
                              )}
                            </div>
                          </div>
                        </section>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
              {/* LEFT SIDEBAR: AWB No List (Centre Admin ONLY) */}
              <aside
                className={`border rounded-lg overflow-hidden ${
                  isDark
                    ? 'bg-slate-900 border-slate-800'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="bg-[#e8c528] dark:bg-amber-700 text-slate-950 dark:text-white px-3.5 py-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold tracking-wide">
                    AWB No List
                  </span>
                  <div className="flex items-center gap-2">
                    {canWriteTransportCloud(firebaseUser) && effectiveCenterId && (
                      <button
                        type="button"
                        onClick={() => void handleRefreshCenterInbox()}
                        disabled={syncingInbox}
                        title="Sync field staff bookings & online requests"
                        className="p-1 rounded hover:bg-black/10 transition-colors disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncingInbox ? 'animate-spin' : ''}`} />
                      </button>
                    )}
                    <span className="text-[11px] font-bold tabular-nums">
                      {matchingConsignments.length}
                    </span>
                  </div>
                </div>

                {/* Filter Segmented Strip with live status counts */}
                <div
                  className={`grid grid-cols-4 border-b text-[11px] ${
                    isDark ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  {(
                    [
                      ['all', `All (${consignmentCounts.all})`],
                      ['active', `Active (${consignmentCounts.active})`],
                      ['delivered', `POD (${consignmentCounts.delivered})`],
                      ['hold', `Hold (${consignmentCounts.hold})`],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setListFilter(id)}
                      className={`py-1.5 font-semibold tabular-nums transition-colors ${
                        listFilter === id
                          ? 'bg-white dark:bg-slate-800 text-[#e6680c] dark:text-amber-300 font-bold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {matchingConsignments.length === 0 ? (
                  <div className="p-4 text-center space-y-2.5">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {appliedAwbSearch
                        ? `No booking found for "${appliedAwbSearch}".`
                        : 'No AWB / Docket records yet.'}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        openBookingForm(
                          'Courier Parcel',
                          appliedAwbSearch.split(',')[0]?.trim()
                        )
                      }
                      className="w-full py-2 px-3 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        {appliedAwbSearch ? 'Book This AWB' : 'New Booking'}
                      </span>
                    </button>
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-200 dark:divide-slate-800 max-h-96 overflow-y-auto">
                    {matchingConsignments.map((item) => {
                      const isSelected = activeConsignment?.id === item.id;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedConsignmentId(item.id)}
                            className={`w-full px-3.5 py-2.5 text-left transition-colors flex items-center justify-between gap-2 ${
                              isSelected
                                ? 'bg-amber-50 dark:bg-amber-950/40 text-[#c2410c] dark:text-amber-300 font-bold'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-mono text-xs tabular-nums truncate">
                                {item.docNo}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {item.toCenter}
                              </div>
                            </div>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </aside>

              {/* RIGHT PANEL: Booking Detail + STATUS + Show POD */}
              <section
                className={`border rounded-lg overflow-hidden ${
                  isDark
                    ? 'bg-slate-900 border-slate-800'
                    : 'bg-white border-slate-200'
                }`}
              >
                {!activeConsignment ? (
                  <div className="p-8 sm:p-12 text-center space-y-3">
                    <Truck className="w-10 h-10 mx-auto text-slate-400" />
                    <h3 className="text-base font-bold">
                      Ready for AWB / Docket Tracking & Booking
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                      Book your first Courier Parcel, Express Cargo (DWB), or Truck
                      Bilty (LR) to track status, center routing, and Proof of Delivery (POD).
                    </p>
                    <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => openBookingForm('Courier Parcel')}
                        className="px-4 py-2 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>New AWB Booking</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSection('pickup')}
                        className={`px-4 py-2 rounded border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                          isDark
                            ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                            : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Package className="w-4 h-4" />
                        <span>Log Pickup Request</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 sm:p-6 space-y-5">
                    {/* Booking Detail Table (Shree Tirupati Photo 2 & 4 faithful structure) */}
                    <div className="border border-slate-300 dark:border-slate-700 rounded overflow-hidden">
                      <div className="bg-[#eab286] dark:bg-amber-900/70 text-slate-950 dark:text-amber-50 px-4 py-2 flex items-center justify-between">
                        <span className="text-xs font-extrabold tracking-wide">
                          Booking Detail
                        </span>
                        <span className="text-[11px] font-semibold">
                          {activeConsignment.serviceKind}
                          {activeConsignment.partnerNetwork
                            ? ` · ${activeConsignment.partnerNetwork}`
                            : ''}
                        </span>
                      </div>

                      <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs sm:text-sm">
                        <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5">
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            Doc No. :
                          </span>
                          <span className="font-mono font-extrabold tabular-nums text-slate-900 dark:text-white">
                            {activeConsignment.docNo}
                          </span>
                        </div>
                        <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5">
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            From Center :
                          </span>
                          <span>{activeConsignment.fromCenter}</span>
                        </div>
                        <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5">
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            To Center :
                          </span>
                          <span>
                            {activeConsignment.toCenter}
                            {activeConsignment.pincode
                              ? ` · PIN ${activeConsignment.pincode}`
                              : ''}
                          </span>
                        </div>
                        <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5">
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            Date / Time :
                          </span>
                          <span className="tabular-nums">
                            {activeConsignment.bookingDate} · {activeConsignment.bookingTime}
                          </span>
                        </div>
                        <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5">
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            Consignee :
                          </span>
                          <span className="font-semibold">
                            {activeConsignment.consigneeName}
                            {activeConsignment.consigneePhone
                              ? ` (${activeConsignment.consigneePhone})`
                              : ''}
                          </span>
                        </div>
                        <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5">
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            Consignor :
                          </span>
                          <span>{activeConsignment.consignorName}</span>
                        </div>
                        <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5">
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            Weight & Freight :
                          </span>
                          <span className="tabular-nums">
                            {activeConsignment.packages} Pkg · {activeConsignment.weightKg} kg ·{' '}
                            <strong>{formatInr(activeConsignment.freightAmount)}</strong> (
                            {activeConsignment.paymentMode})
                            {activeConsignment.ewayBillNo
                              ? ` · E-Way: ${activeConsignment.ewayBillNo}`
                              : ''}
                          </span>
                        </div>
                        <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5 bg-amber-50/60 dark:bg-amber-950/20">
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            Current Location :
                          </span>
                          <span className="font-bold text-[#c2410c] dark:text-amber-300">
                            {resolveCurrentLocation(activeConsignment)}
                          </span>
                        </div>
                        {(activeConsignment.parcelPhoto || activeConsignment.billPhoto) && (
                          <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5 items-center">
                            <span className="font-bold text-slate-700 dark:text-slate-300">
                              Booking Pics :
                            </span>
                            <div className="flex flex-wrap items-center gap-2.5">
                              {activeConsignment.parcelPhoto && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPhotoPreviewModal({
                                      title: 'Goods / Parcel Photo',
                                      docNo: activeConsignment.docNo,
                                      src: activeConsignment.parcelPhoto || '',
                                    })
                                  }
                                  className="inline-flex items-center gap-2 pr-2.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:border-[#e6680c] transition-colors overflow-hidden"
                                >
                                  <img
                                    src={activeConsignment.parcelPhoto}
                                    alt="Goods parcel"
                                    className="w-10 h-10 object-cover shrink-0"
                                  />
                                  <span className="text-[11px] font-bold">
                                    Goods Pic
                                  </span>
                                </button>
                              )}
                              {activeConsignment.billPhoto && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPhotoPreviewModal({
                                      title: 'Bill / Invoice Photo',
                                      docNo: activeConsignment.docNo,
                                      src: activeConsignment.billPhoto || '',
                                    })
                                  }
                                  className="inline-flex items-center gap-2 pr-2.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:border-[#e6680c] transition-colors overflow-hidden"
                                >
                                  <img
                                    src={activeConsignment.billPhoto}
                                    alt="Customer bill"
                                    className="w-10 h-10 object-cover shrink-0"
                                  />
                                  <span className="text-[11px] font-bold">
                                    Bill Pic
                                  </span>
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                        {(activeConsignment.bookingSignature ||
                          activeConsignment.bookingSignerName) && (
                          <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5 items-center bg-orange-50/40 dark:bg-orange-950/15">
                            <span className="font-bold text-slate-700 dark:text-slate-300">
                              Receiving Sign :
                            </span>
                            <div className="flex flex-wrap items-center gap-3">
                              {activeConsignment.bookingSignature && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPhotoPreviewModal({
                                      title: 'Booking Clerk Receiving Signature',
                                      docNo: activeConsignment.docNo,
                                      src: activeConsignment.bookingSignature || '',
                                    })
                                  }
                                  className="inline-flex items-center gap-2 pr-2.5 rounded border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-950 hover:border-[#e6680c] transition-colors overflow-hidden"
                                >
                                  <img
                                    src={activeConsignment.bookingSignature}
                                    alt="Booking clerk receiving signature"
                                    className="w-16 h-10 object-contain bg-white shrink-0 p-0.5"
                                  />
                                  <span className="text-[11px] font-bold text-[#c2410c] dark:text-amber-300">
                                    Clerk Sign
                                  </span>
                                </button>
                              )}
                              <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                                Accepted By:{' '}
                                <strong>
                                  {activeConsignment.bookingSignerName || 'Booking Clerk'}
                                </strong>
                                {activeConsignment.bookingSignerPost
                                  ? ` (${activeConsignment.bookingSignerPost})`
                                  : ''}
                              </div>
                            </div>
                          </div>
                        )}
                        {(activeConsignment.podSignature ||
                          activeConsignment.podSignedPhoto ||
                          activeConsignment.podReceiverPost) && (
                          <div className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] px-4 py-2.5 items-center bg-emerald-50/50 dark:bg-emerald-950/20">
                            <span className="font-bold text-slate-700 dark:text-slate-300">
                              POD Sign / Copy :
                            </span>
                            <div className="space-y-2">
                              {(activeConsignment.podReceiver ||
                                activeConsignment.podReceiverPost) && (
                                <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                                  Signed By:{' '}
                                  <strong>
                                    {activeConsignment.podReceiver ||
                                      activeConsignment.consigneeName}
                                  </strong>
                                  {activeConsignment.podReceiverPost
                                    ? ` · Post: ${activeConsignment.podReceiverPost}`
                                    : ''}
                                </div>
                              )}
                              <div className="flex flex-wrap items-center gap-2.5">
                              {activeConsignment.podSignature && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPhotoPreviewModal({
                                      title: 'Receiver Digital Signature',
                                      docNo: activeConsignment.docNo,
                                      src: activeConsignment.podSignature || '',
                                    })
                                  }
                                  className="inline-flex items-center gap-2 pr-2.5 rounded border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-950 hover:border-emerald-600 transition-colors overflow-hidden"
                                >
                                  <img
                                    src={activeConsignment.podSignature}
                                    alt="Receiver digital signature"
                                    className="w-16 h-10 object-contain bg-white shrink-0 p-0.5"
                                  />
                                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                    Digital Sign
                                  </span>
                                </button>
                              )}
                              {activeConsignment.podSignedPhoto && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPhotoPreviewModal({
                                      title: 'Signed POD Copy',
                                      docNo: activeConsignment.docNo,
                                      src: activeConsignment.podSignedPhoto || '',
                                    })
                                  }
                                  className="inline-flex items-center gap-2 pr-2.5 rounded border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-950 hover:border-emerald-600 transition-colors overflow-hidden"
                                >
                                  <img
                                    src={activeConsignment.podSignedPhoto}
                                    alt="Signed POD copy"
                                    className="w-10 h-10 object-cover shrink-0"
                                  />
                                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                    Signed Copy
                                  </span>
                                </button>
                              )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* LIVE PARCEL TRACKING STEPPER + CHECKPOINT HISTORY */}
                    {(() => {
                      const stepIdx = getTrackingStepIndex(activeConsignment.status);
                      const checkpoints = getEffectiveCheckpoints(activeConsignment, data);
                      const queryContact = resolveCourierQueryContact(activeConsignment, data);
                      const assignedAgent = activeConsignment.assignedStaffId
                        ? data.staff.find((s) => s.id === activeConsignment.assignedStaffId)
                        : undefined;
                      const steps = ['Booked', 'In Transit', 'Out For Delivery', 'Delivered'];

                      return (
                        <>
                          {/* Live Route Progress Bar */}
                          <div
                            className={`border rounded p-4 space-y-3 ${
                              isDark
                                ? 'border-slate-800 bg-slate-950/60'
                                : 'border-slate-200 bg-slate-50/70'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                                Live Tracking Progress
                              </span>
                              <button
                                type="button"
                                onClick={() => openLiveTrackModal(activeConsignment)}
                                className="text-xs font-bold text-[#e6680c] hover:underline"
                              >
                                + Update Live Location / Scan
                              </button>
                            </div>

                            <div className="grid grid-cols-4 gap-2">
                              {steps.map((label, idx) => {
                                const done = idx <= stepIdx && activeConsignment.status !== 'hold';
                                const current = idx === stepIdx;
                                return (
                                  <div key={label} className="space-y-1.5">
                                    <div
                                      className={`h-2 rounded-full transition-colors ${
                                        activeConsignment.status === 'hold' && idx === 2
                                          ? 'bg-rose-600'
                                          : done
                                            ? 'bg-emerald-600'
                                            : isDark
                                              ? 'bg-slate-800'
                                              : 'bg-slate-200'
                                      }`}
                                    />
                                    <div
                                      className={`text-[11px] leading-tight ${
                                        current
                                          ? 'font-extrabold text-slate-900 dark:text-white'
                                          : done
                                            ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                                            : 'text-slate-500 dark:text-slate-400'
                                      }`}
                                    >
                                      {label}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Live Movement Checkpoints Table */}
                            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                Scan & Hub Movement History ({checkpoints.length})
                              </div>
                              <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                                {checkpoints.map((cp) => (
                                  <div
                                    key={cp.id}
                                    className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                                  >
                                    <div>
                                      <span className="font-bold">{cp.location}</span>
                                      <span className="text-slate-400 mx-1.5">·</span>
                                      <span className="font-semibold text-sky-700 dark:text-sky-400">
                                        {cp.statusLabel}
                                      </span>
                                      {cp.note && (
                                        <span className="text-slate-500 dark:text-slate-400">
                                          {' '}
                                          ({cp.note})
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                                      {cp.timestamp}
                                      {cp.contactPhone ? ` · Ph: ${cp.contactPhone}` : ''}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>

                          {/* STATUS Section (Fixed: For Any Query shows Courier Office / Delivery Agent / Helpline — NEVER receiver's mobile!) */}
                          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-start gap-3">
                            <div className="w-32 shrink-0 text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                              STATUS
                            </div>
                            <div className="flex-1 text-xs sm:text-sm space-y-1.5">
                              <div
                                className={`font-bold ${
                                  STATUS_DETAILS[activeConsignment.status].textTone
                                }`}
                              >
                                {activeConsignment.status === 'delivered'
                                  ? `Delivered On Dated ${activeConsignment.deliveredAt || activeConsignment.bookingDate} By ${activeConsignment.toCenter.toUpperCase()} (${activeConsignment.podReceiver || activeConsignment.consigneeName}${activeConsignment.podReceiverPost ? ` · ${activeConsignment.podReceiverPost}` : ''})`
                                  : `${STATUS_DETAILS[activeConsignment.status].label} · Currently at ${resolveCurrentLocation(activeConsignment)}`}
                              </div>
                              {assignedAgent && (
                                <div className="text-xs text-slate-700 dark:text-slate-300">
                                  Delivery Agent / Driver:{' '}
                                  <strong>{assignedAgent.name}</strong> ({assignedAgent.post}
                                  {assignedAgent.phone ? ` · Ph: ${assignedAgent.phone}` : ''})
                                </div>
                              )}
                              {activeConsignment.complaintNote && (
                                <div className="text-rose-600 dark:text-rose-400 font-medium">
                                  Note: {activeConsignment.complaintNote}
                                </div>
                              )}
                              <div className="text-slate-600 dark:text-slate-300 text-xs font-semibold">
                                For Any Query, Contact — {queryContact.label}:{' '}
                                {queryContact.hasPhone ? (
                                  <a
                                    href={`tel:${queryContact.phone.replace(/[^+\d]/g, '')}`}
                                    className="font-mono text-sky-700 dark:text-sky-400 hover:underline"
                                  >
                                    {queryContact.phone}
                                  </a>
                                ) : (
                                  <span className="font-mono text-slate-500">
                                    {queryContact.phone}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </>
                      );
                    })()}

                    {/* Show POD + Update Live Location + Copy Slip + Operational Updates */}
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openPodModal(activeConsignment)}
                          className="px-5 py-2.5 rounded bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs font-extrabold shadow-sm transition-colors"
                        >
                          Show POD
                        </button>
                        <button
                          type="button"
                          onClick={() => openLiveTrackModal(activeConsignment)}
                          className="px-4 py-2.5 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-bold transition-colors"
                        >
                          Update Live Location
                        </button>
                        {STATUS_DETAILS[activeConsignment.status].next && (
                          <button
                            type="button"
                            onClick={() => handleAdvanceStatus(activeConsignment)}
                            className="px-4 py-2.5 rounded bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold transition-colors"
                          >
                            {STATUS_DETAILS[activeConsignment.status].nextLabel}
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const matchedChannel = data.ledger.find(
                              (l) =>
                                l.type === 'booking_cash' &&
                                l.docNo === activeConsignment.docNo
                            )?.mode;
                            const bookedStaff = activeConsignment.assignedStaffId
                              ? data.staff.find(
                                  (s) => s.id === activeConsignment.assignedStaffId
                                )
                              : undefined;
                            setBookingReceiptTarget({
                              consignment: activeConsignment,
                              cashChannel:
                                activeConsignment.paymentMode === 'Paid'
                                  ? matchedChannel
                                  : undefined,
                              bookedByName:
                                bookedStaff?.name || data.ownerName || 'Counter Desk',
                            });
                          }}
                          className="px-3.5 py-2 rounded bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm transition-colors"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Receipt</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyTrackingSummary({
                              docNo: activeConsignment.docNo,
                              fromCenter: activeConsignment.fromCenter,
                              toCenter: activeConsignment.toCenter,
                              statusLabel: STATUS_DETAILS[activeConsignment.status].label,
                              currentLocation: resolveCurrentLocation(activeConsignment),
                              queryPhone:
                                resolveCourierQueryContact(activeConsignment, data).hasPhone
                                  ? resolveCourierQueryContact(activeConsignment, data).phone
                                  : undefined,
                            })
                          }
                          className={`px-3 py-2 rounded border text-xs font-bold inline-flex items-center gap-1.5 ${
                            isDark
                              ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                              : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <Copy className="w-3.5 h-3.5 text-[#e6680c]" />
                          <span>Copy Slip</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openBookingForm('Courier Parcel')}
                          className={`px-3.5 py-2 rounded border text-xs font-bold inline-flex items-center gap-1.5 ${
                            isDark
                              ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                              : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>New Booking</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteConsignment(activeConsignment.id)}
                          aria-label="Delete consignment"
                          className="p-2 rounded border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            </div>
            )}
          </div>
        )}

        {/* ==================== VIEW 2: NEW AWB / DOCKET BOOKING (CENTRE ADMIN & FIELD STAFF) ==================== */}
        {section === 'booking' && (portalRole === 'center_admin' || portalRole === 'staff') && (
          <div className="max-w-3xl mx-auto space-y-5">
            {portalRole === 'staff' && lastStaffBookedReceipt && (
              <div
                className={`border rounded-lg p-4 space-y-2.5 ${
                  isDark
                    ? 'bg-emerald-950/35 border-emerald-800 text-emerald-100'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      AWB {lastStaffBookedReceipt.docNo} Booked &amp; Synced to Centre!
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLastStaffBookedReceipt(null)}
                    aria-label="Close booking receipt"
                    className="p-1 rounded hover:bg-black/10"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      Route
                    </span>
                    <span className="font-bold">
                      {lastStaffBookedReceipt.fromCenter} → {lastStaffBookedReceipt.toCenter}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      Consignee
                    </span>
                    <span className="font-bold">{lastStaffBookedReceipt.consigneeName}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      Pkg / Wt
                    </span>
                    <span className="font-bold tabular-nums">
                      {lastStaffBookedReceipt.packages} Pkg · {lastStaffBookedReceipt.weightKg} kg
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      Freight ({lastStaffBookedReceipt.paymentMode})
                    </span>
                    <span className="font-bold tabular-nums">
                      {formatInr(lastStaffBookedReceipt.freightAmount)}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setBookingReceiptTarget({
                        consignment: lastStaffBookedReceipt,
                        cashChannel:
                          lastStaffBookedReceipt.paymentMode === 'Paid'
                            ? bCashChannel
                            : undefined,
                        bookedByName:
                          lastStaffBookedReceipt.bookingSignerName ||
                          activeStaffUser?.name ||
                          'Field Staff',
                      })
                    }
                    className="px-3.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>View / Print Receipt</span>
                  </button>
                  <button
                    type="button"
                    disabled={sharingReceiptImage}
                    onClick={() =>
                      void handleShareReceiptImage({
                        consignment: lastStaffBookedReceipt,
                        cashChannel:
                          lastStaffBookedReceipt.paymentMode === 'Paid'
                            ? bCashChannel
                            : undefined,
                        bookedByName:
                          lastStaffBookedReceipt.bookingSignerName ||
                          activeStaffUser?.name ||
                          'Field Staff',
                      })
                    }
                    className="px-3.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share Receipt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const doc = lastStaffBookedReceipt.docNo;
                      setAwbSearchInput(doc);
                      void performPublicExactSearch(doc);
                    }}
                    className="px-3.5 py-1.5 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Track This AWB</span>
                  </button>
                </div>
              </div>
            )}

          <form
            onSubmit={handleSaveConsignment}
            className={`p-5 sm:p-6 rounded-lg border space-y-4 ${
              isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-extrabold">
                  {portalRole === 'staff'
                    ? 'Outdoor / Field AWB & Parcel Booking'
                    : 'Consignment / AWB / Bilty Entry'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {portalRole === 'staff'
                    ? 'Book parcel directly in field — synced to Courier Centre & Live Customer Tracking'
                    : 'Create a new Courier Parcel (AWB), Express Cargo (DWB), or Truck LR'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSection('tracking')}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                Back to Tracking
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  Service Type
                </span>
                <select
                  value={bKind}
                  onChange={(e) => {
                    const nextK = e.target.value as TransportConsignment['serviceKind'];
                    setBKind(nextK);
                    setBDocNo(generateDocNumber(nextK, data.consignments.length));
                  }}
                  className={`w-full px-3 py-2 rounded border text-sm ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                >
                  <option value="Courier Parcel">Courier Parcel (AWB)</option>
                  <option value="Express Cargo">Express Cargo (DWB)</option>
                  <option value="Truck Bilty (LR)">Truck Bilty (LR)</option>
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  AWB / Docket No.*
                </span>
                <input
                  type="text"
                  value={bDocNo}
                  onChange={(e) => setBDocNo(e.target.value)}
                  required
                  className={`w-full px-3 py-2 rounded border text-sm font-mono ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  Carrier / Network
                </span>
                <select
                  value={bPartner}
                  onChange={(e) => setBPartner(e.target.value)}
                  className={`w-full px-3 py-2 rounded border text-sm ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                >
                  {CARRIER_NETWORKS.map((net) => (
                    <option key={net} value={net}>
                      {net}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  From Center
                </span>
                <input
                  type="text"
                  value={bFrom}
                  onChange={(e) => setBFrom(e.target.value)}
                  placeholder="Origin Center / City"
                  className={`w-full px-3 py-2 rounded border text-sm ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  To Center / Destination*
                </span>
                <input
                  type="text"
                  value={bTo}
                  onChange={(e) => setBTo(e.target.value)}
                  placeholder="e.g. AHMEDABAD-KANKARIA"
                  required
                  className={`w-full px-3 py-2 rounded border text-sm ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  Delivery Pincode
                </span>
                <input
                  type="text"
                  value={bPincode}
                  onChange={(e) => setBPincode(e.target.value)}
                  placeholder="e.g. 380022"
                  className={`w-full px-3 py-2 rounded border text-sm font-mono ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  Consignor (Sender)
                </span>
                <input
                  type="text"
                  value={bConsignor}
                  onChange={(e) => setBConsignor(e.target.value)}
                  placeholder="Sender / Party Name"
                  className={`w-full px-3 py-2 rounded border text-sm ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  Consignee (Receiver)*
                </span>
                <input
                  type="text"
                  value={bConsignee}
                  onChange={(e) => setBConsignee(e.target.value)}
                  placeholder="Receiver Name"
                  required
                  className={`w-full px-3 py-2 rounded border text-sm ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  Receiver Mobile
                </span>
                <input
                  type="tel"
                  value={bConsigneePhone}
                  onChange={(e) => setBConsigneePhone(e.target.value)}
                  placeholder="10-digit Mobile"
                  className={`w-full px-3 py-2 rounded border text-sm font-mono ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  Packages
                </span>
                <input
                  type="number"
                  min="1"
                  value={bPackages}
                  onChange={(e) => setBPackages(e.target.value)}
                  className={`w-full px-3 py-2 rounded border text-sm tabular-nums ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  Weight (kg)
                </span>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={bWeight}
                  onChange={(e) => setBWeight(e.target.value)}
                  className={`w-full px-3 py-2 rounded border text-sm tabular-nums ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  Freight (₹)
                </span>
                <input
                  type="number"
                  min="0"
                  value={bFreight}
                  onChange={(e) => setBFreight(e.target.value)}
                  className={`w-full px-3 py-2 rounded border text-sm tabular-nums ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  Payment
                </span>
                <select
                  value={bPayMode}
                  onChange={(e) =>
                    setBPayMode(e.target.value as 'Paid' | 'To-Pay' | 'Account')
                  }
                  className={`w-full px-3 py-2 rounded border text-sm ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                >
                  <option value="Paid">Paid</option>
                  <option value="To-Pay">To-Pay</option>
                  <option value="Account">Account</option>
                </select>
              </label>

              <label className="block space-y-1 text-xs col-span-2 sm:col-span-1">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  E-Way Bill
                </span>
                <input
                  type="text"
                  value={bEwayBill}
                  onChange={(e) => setBEwayBill(e.target.value)}
                  placeholder="Optional"
                  className={`w-full px-3 py-2 rounded border text-sm font-mono ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>
            </div>

            <div
              className={`grid grid-cols-1 gap-3 ${
                bPayMode === 'Paid' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
              }`}
            >
              {bPayMode === 'Paid' && (
                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    {portalRole === 'staff'
                      ? 'Payment Mode (Sent to Cash Galla)'
                      : 'Received In (Cash Galla)'}
                  </span>
                  <select
                    value={bCashChannel}
                    onChange={(e) =>
                      setBCashChannel(e.target.value as 'Cash' | 'UPI' | 'Bank')
                    }
                    className={`w-full px-3 py-2 rounded border text-sm ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  >
                    <option value="Cash">Cash (Galla)</option>
                    <option value="UPI">UPI / QR</option>
                    <option value="Bank">Bank / Card</option>
                  </select>
                </label>
              )}

              {portalRole === 'staff' ? (
                <div className="block space-y-1 text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    Booked By Staff
                  </span>
                  <div
                    className={`w-full px-3 py-2 rounded border text-sm font-semibold flex items-center gap-2 ${
                      isDark
                        ? 'bg-slate-950 border-slate-800 text-emerald-300'
                        : 'bg-slate-50 border-slate-200 text-emerald-800'
                    }`}
                  >
                    <User className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {activeStaffUser?.name || 'Field Staff'}
                      {activeStaffUser?.post ? ` (${activeStaffUser.post})` : ''}
                    </span>
                  </div>
                </div>
              ) : (
                <label className="block space-y-1 text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    Booking / Delivery Staff (Staff Management)
                  </span>
                  <select
                    value={bAssignedStaffId}
                    onChange={(e) => setBAssignedStaffId(e.target.value)}
                    className={`w-full px-3 py-2 rounded border text-sm ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  >
                    <option value="">
                      Centre Owner / Desk ({data.ownerName?.trim() || 'Hub Manager'})
                    </option>
                    {data.staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.post}{s.phone ? ` · ${s.phone}` : ''})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block space-y-1 text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  Destination / Express Office Phone (For Query)
                </span>
                <input
                  type="tel"
                  value={bOfficePhone}
                  onChange={(e) => setBOfficePhone(e.target.value)}
                  placeholder={displayHelpline || 'Courier Hub / Office Phone'}
                  className={`w-full px-3 py-2 rounded border text-sm font-mono ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>
            </div>

            {/* Optional Goods / Parcel & Bill Photo Attachments */}
            <div
              className={`p-3.5 rounded-lg border space-y-2.5 ${
                isDark
                  ? 'bg-slate-950/60 border-slate-800'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                  Goods &amp; Bill Photos (Optional)
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Camera ya gallery se parcel / bill pic jodein
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Goods / Parcel Photo */}
                <div
                  className={`rounded-lg border p-2.5 ${
                    isDark
                      ? 'bg-slate-900 border-slate-700'
                      : 'bg-white border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                      <Camera className="w-3.5 h-3.5 text-[#e6680c]" />
                      <span>Maal / Parcel Pic</span>
                    </span>
                    {bParcelPhoto && (
                      <button
                        type="button"
                        onClick={() => setBParcelPhoto('')}
                        className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-0.5"
                      >
                        <X className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                  {bParcelPhoto ? (
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoPreviewModal({
                            title: 'Goods / Parcel Photo',
                            docNo: bDocNo || 'New Booking',
                            src: bParcelPhoto,
                          })
                        }
                        className="shrink-0 rounded overflow-hidden border border-slate-300 dark:border-slate-700"
                      >
                        <img
                          src={bParcelPhoto}
                          alt="Goods preview"
                          className="w-16 h-16 object-cover"
                        />
                      </button>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                          Parcel photo attached
                        </div>
                        <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
                          <Camera className="w-3 h-3" />
                          <span>Change Pic</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              void handlePickBookingPhoto('parcel', f);
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  ) : (
                    <label
                      className={`flex items-center justify-center gap-2 py-3 px-3 rounded border border-dashed text-xs font-bold cursor-pointer transition-colors ${
                        isDark
                          ? 'border-slate-700 text-slate-300 hover:border-[#e6680c] hover:bg-slate-950'
                          : 'border-slate-300 text-slate-700 hover:border-[#e6680c] hover:bg-orange-50/40'
                      }`}
                    >
                      <Camera className="w-4 h-4 text-[#e6680c] shrink-0" />
                      <span>
                        {photoBusySlot === 'parcel'
                          ? 'Compressing photo...'
                          : 'Add Goods / Parcel Photo'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={photoBusySlot !== null}
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          void handlePickBookingPhoto('parcel', f);
                        }}
                      />
                    </label>
                  )}
                </div>

                {/* Bill / Invoice Photo */}
                <div
                  className={`rounded-lg border p-2.5 ${
                    isDark
                      ? 'bg-slate-900 border-slate-700'
                      : 'bg-white border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                      <FileText className="w-3.5 h-3.5 text-[#e6680c]" />
                      <span>Bill / Invoice Pic</span>
                    </span>
                    {bBillPhoto && (
                      <button
                        type="button"
                        onClick={() => setBBillPhoto('')}
                        className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-0.5"
                      >
                        <X className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                  {bBillPhoto ? (
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoPreviewModal({
                            title: 'Bill / Invoice Photo',
                            docNo: bDocNo || 'New Booking',
                            src: bBillPhoto,
                          })
                        }
                        className="shrink-0 rounded overflow-hidden border border-slate-300 dark:border-slate-700"
                      >
                        <img
                          src={bBillPhoto}
                          alt="Bill preview"
                          className="w-16 h-16 object-cover"
                        />
                      </button>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                          Bill photo attached
                        </div>
                        <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
                          <FileText className="w-3 h-3" />
                          <span>Change Bill</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              void handlePickBookingPhoto('bill', f);
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  ) : (
                    <label
                      className={`flex items-center justify-center gap-2 py-3 px-3 rounded border border-dashed text-xs font-bold cursor-pointer transition-colors ${
                        isDark
                          ? 'border-slate-700 text-slate-300 hover:border-[#e6680c] hover:bg-slate-950'
                          : 'border-slate-300 text-slate-700 hover:border-[#e6680c] hover:bg-orange-50/40'
                      }`}
                    >
                      <FileText className="w-4 h-4 text-[#e6680c] shrink-0" />
                      <span>
                        {photoBusySlot === 'bill'
                          ? 'Compressing photo...'
                          : 'Add Bill / Invoice Photo'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={photoBusySlot !== null}
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          void handlePickBookingPhoto('bill', f);
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>
            </div>

            {/* Booking Clerk / Staff Receiving Signature (Name & Post auto-filled from Staff Management) */}
            <div
              className={`p-3.5 rounded-lg border space-y-2.5 ${
                isDark
                  ? 'bg-slate-950/60 border-slate-800'
                  : 'bg-orange-50/40 border-orange-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
                  <PenTool className="w-3.5 h-3.5 text-[#e6680c]" />
                  <span>Booking Clerk Receiving Signature</span>
                </span>
                {bBookingSignature && (
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                    Signed ✓
                  </span>
                )}
              </div>

              <div
                className={`px-3 py-2 rounded-md border flex flex-wrap items-center justify-between gap-2 ${
                  isDark
                    ? 'bg-slate-900 border-slate-800 text-slate-100'
                    : 'bg-white border-orange-200/80 text-slate-900'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <User className="w-4 h-4 text-[#e6680c] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">
                      {resolvedBookingSigner.name}
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        {' '}· {resolvedBookingSigner.post}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {resolvedBookingSigner.fromStaffManagement
                        ? 'Staff Management se auto-filled'
                        : 'Centre Profile se auto-filled'}
                      {resolvedBookingSigner.phone
                        ? ` · ${resolvedBookingSigner.phone}`
                        : ''}
                    </div>
                  </div>
                </div>

                {portalRole !== 'staff' && data.staff.length > 0 && (
                  <select
                    aria-label="Select Signing Staff"
                    value={bAssignedStaffId}
                    onChange={(e) => setBAssignedStaffId(e.target.value)}
                    className={`px-2 py-1 rounded border text-[11px] font-semibold max-w-[190px] ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-slate-50 border-slate-300 text-slate-800'
                    }`}
                  >
                    <option value="">
                      Owner ({data.ownerName?.trim() || 'Hub Manager'})
                    </option>
                    {data.staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.post})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <PodSignaturePad
                value={bBookingSignature}
                onChange={setBBookingSignature}
                isDark={isDark}
                hint="Name aur Post auto-filled hain — bas yahan receiving sign karein"
                savedLabel="Booking Clerk Receiving Sign Saved"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSection('tracking')}
                className={`px-4 py-2.5 rounded border text-xs font-bold ${
                  isDark
                    ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-extrabold transition-colors"
              >
                {portalRole === 'staff'
                  ? 'Save Booking & Sync to Centre'
                  : 'Save Booking & View AWB'}
              </button>
            </div>
          </form>

          {portalRole === 'staff' && (() => {
            const ownBookings = isAppStaff
              ? staffFieldBookings.map((b) => {
                  const reconstructed: TransportConsignment = {
                    id: b.bookingId,
                    docNo: b.docNo,
                    serviceKind: b.serviceKind,
                    partnerNetwork: b.partnerNetwork,
                    fromCenter: b.fromCenter,
                    toCenter: b.toCenter,
                    pincode: b.pincode || '',
                    consignorName: b.consignorName || 'Field Pickup',
                    consigneeName: b.consigneeName,
                    consigneePhone: b.consigneePhone || '',
                    packages: b.packages,
                    weightKg: b.weightKg,
                    freightAmount: b.freightAmount,
                    paymentMode: b.paymentMode,
                    paymentCollected: b.paymentCollected,
                    ewayBillNo: b.ewayBillNo,
                    assignedStaffId: b.staffId,
                    currentLocation: b.fromCenter,
                    officeContactPhone: b.officeContactPhone,
                    ...(b.parcelPhoto ? { parcelPhoto: b.parcelPhoto } : {}),
                    ...(b.billPhoto ? { billPhoto: b.billPhoto } : {}),
                    ...(b.bookingSignature ? { bookingSignature: b.bookingSignature } : {}),
                    ...(b.bookingSignerName ? { bookingSignerName: b.bookingSignerName } : {}),
                    ...(b.bookingSignerPost ? { bookingSignerPost: b.bookingSignerPost } : {}),
                    trackingHistory: [
                      {
                        id: `cp_${b.bookingId}`,
                        statusLabel: 'Field Booking',
                        location: b.fromCenter,
                        timestamp: `${b.bookingDate} · ${b.bookingTime}`,
                      },
                    ],
                    status: 'booked',
                    bookingDate: b.bookingDate,
                    bookingTime: b.bookingTime,
                  };
                  return {
                    id: b.bookingId,
                    docNo: b.docNo,
                    fromCenter: b.fromCenter,
                    toCenter: b.toCenter,
                    consigneeName: b.consigneeName,
                    freightAmount: b.freightAmount,
                    paymentMode: b.paymentMode,
                    bookingDate: b.bookingDate,
                    bookingTime: b.bookingTime,
                    syncStatus: b.status,
                    consignment: reconstructed,
                    cashChannel: b.paymentMode === 'Paid' ? b.cashChannel : undefined,
                    bookedByName:
                      b.bookingSignerName ||
                      b.staffName ||
                      activeStaffUser?.name ||
                      'Field Staff',
                  };
                })
              : data.consignments
                  .filter((c) => loggedInStaffId && c.assignedStaffId === loggedInStaffId)
                  .slice(0, 25)
                  .map((c) => {
                    const matchedChannel = data.ledger.find(
                      (l) => l.type === 'booking_cash' && l.docNo === c.docNo
                    )?.mode;
                    return {
                      id: c.id,
                      docNo: c.docNo,
                      fromCenter: c.fromCenter,
                      toCenter: c.toCenter,
                      consigneeName: c.consigneeName,
                      freightAmount: c.freightAmount,
                      paymentMode: c.paymentMode,
                      bookingDate: c.bookingDate,
                      bookingTime: c.bookingTime,
                      syncStatus: 'synced' as const,
                      consignment: c,
                      cashChannel: c.paymentMode === 'Paid' ? matchedChannel : undefined,
                      bookedByName: activeStaffUser?.name || 'Field Staff',
                    };
                  });

            return (
              <div
                className={`border rounded-lg overflow-hidden ${
                  isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h4 className="text-xs sm:text-sm font-extrabold">
                    My Field Bookings ({ownBookings.length})
                  </h4>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Showing only bookings created by you
                  </span>
                </div>
                {ownBookings.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    No outdoor bookings logged by you yet. Use the form above to book a parcel in the field.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {ownBookings.map((b) => (
                      <div
                        key={b.id}
                        className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 font-bold">
                            <span className="font-mono text-[#e6680c] dark:text-amber-400">
                              {b.docNo}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span>
                              {b.fromCenter} → {b.toCenter}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                b.syncStatus === 'synced'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              }`}
                            >
                              {b.syncStatus === 'synced' ? 'Synced to Hub' : 'Sent to Hub'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Receiver: {b.consigneeName} · {formatInr(b.freightAmount)} ({b.paymentMode}) · {b.bookingDate} {b.bookingTime}
                          </div>
                          {(b.consignment.parcelPhoto || b.consignment.billPhoto) && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              {b.consignment.parcelPhoto && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPhotoPreviewModal({
                                      title: 'Goods / Parcel Photo',
                                      docNo: b.docNo,
                                      src: b.consignment.parcelPhoto || '',
                                    })
                                  }
                                  className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-[10px] font-bold inline-flex items-center gap-1 hover:border-[#e6680c]"
                                >
                                  <Camera className="w-3 h-3 text-[#e6680c]" />
                                  <span>Goods Pic</span>
                                </button>
                              )}
                              {b.consignment.billPhoto && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPhotoPreviewModal({
                                      title: 'Bill / Invoice Photo',
                                      docNo: b.docNo,
                                      src: b.consignment.billPhoto || '',
                                    })
                                  }
                                  className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-[10px] font-bold inline-flex items-center gap-1 hover:border-[#e6680c]"
                                >
                                  <FileText className="w-3 h-3 text-[#e6680c]" />
                                  <span>Bill Pic</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setBookingReceiptTarget({
                                consignment: b.consignment,
                                cashChannel: b.cashChannel,
                                bookedByName: b.bookedByName,
                              })
                            }
                            className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-extrabold inline-flex items-center gap-1"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Receipt</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAwbSearchInput(b.docNo);
                              void performPublicExactSearch(b.docNo);
                            }}
                            className={`px-3 py-1.5 rounded border text-xs font-bold shrink-0 ${
                              isDark
                                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                                : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            Track AWB
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
          </div>
        )}

        {/* ==================== VIEW 3: NETWORK (BRANCH LOCATOR & PINCODE ENQUIRY) ==================== */}
        {section === 'network' && (
          <div
            className={`grid grid-cols-1 gap-6 items-start ${
              portalRole === 'center_admin' ? 'lg:grid-cols-[1fr_340px]' : ''
            }`}
          >
            <div
              className={`border rounded-lg overflow-hidden ${
                isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
              }`}
            >
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-4 h-4 text-[#e6680c] shrink-0" />
                  <div>
                    <h3 className="text-sm font-extrabold">
                      Branch Locator &amp; Pincode Directory ({filteredCenters.length})
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Search hubs and delivery centers by city, pincode, state, or code
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={centerSearchInput}
                    onChange={(e) => setCenterSearchInput(e.target.value)}
                    placeholder="Filter City / Pincode / Code..."
                    className={`px-3 py-2 text-xs rounded border w-full sm:w-56 ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  />
                  {centerSearchInput && (
                    <button
                      type="button"
                      onClick={() => setCenterSearchInput('')}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {filteredCenters.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <MapPin className="w-8 h-8 mx-auto text-slate-400" />
                  <p className="text-sm font-bold">
                    {centerSearchInput
                      ? `No branch found for "${centerSearchInput}"`
                      : 'No delivery branches added yet'}
                  </p>
                  {portalRole === 'center_admin' && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Add your booking hubs or delivery centers using the form on the right.
                    </p>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead
                      className={`border-b ${
                        isDark
                          ? 'bg-slate-950 border-slate-800 text-slate-400'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      <tr>
                        <th className="py-2.5 px-4 font-bold">Code</th>
                        <th className="py-2.5 px-4 font-bold">Branch / Center</th>
                        <th className="py-2.5 px-4 font-bold">City / State</th>
                        <th className="py-2.5 px-4 font-bold">Pincode</th>
                        <th className="py-2.5 px-4 font-bold">Phone</th>
                        {portalRole === 'center_admin' && (
                          <th className="py-2.5 px-4 font-bold text-right">Action</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {filteredCenters.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-4 font-mono font-bold text-[#e6680c] dark:text-amber-400">
                            {c.code}
                          </td>
                          <td className="py-2.5 px-4 font-semibold">
                            <div>{c.name}</div>
                            <div className="text-[11px] text-slate-500">{c.network}</div>
                          </td>
                          <td className="py-2.5 px-4">
                            {c.city}
                            {c.state ? `, ${c.state}` : ''}
                          </td>
                          <td className="py-2.5 px-4 font-mono tabular-nums">{c.pincode}</td>
                          <td className="py-2.5 px-4 font-mono tabular-nums">
                            {c.phone ? (
                              <a
                                href={`tel:${c.phone.replace(/[^+\d]/g, '')}`}
                                className="text-sky-700 dark:text-sky-400 hover:underline"
                              >
                                {c.phone}
                              </a>
                            ) : (
                              '—'
                            )}
                          </td>
                          {portalRole === 'center_admin' && (
                            <td className="py-2.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteBranch(c.id)}
                                aria-label="Delete branch"
                                className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {portalRole === 'center_admin' && (
            <form
              onSubmit={handleAddBranch}
              className={`border rounded-lg p-4 space-y-3 ${
                isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
              }`}
            >
              <h3 className="text-sm font-extrabold border-b border-slate-200 dark:border-slate-800 pb-2">
                Add Branch / Pincode Center
              </h3>
              <label className="block space-y-1 text-xs">
                <span className="font-bold">Center Name*</span>
                <input
                  type="text"
                  value={ctrName}
                  onChange={(e) => setCtrName(e.target.value)}
                  placeholder="e.g. Ahmedabad Kankaria Hub"
                  required
                  className={`w-full px-3 py-2 rounded border text-xs ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1 text-xs">
                  <span className="font-bold">City*</span>
                  <input
                    type="text"
                    value={ctrCity}
                    onChange={(e) => setCtrCity(e.target.value)}
                    placeholder="City"
                    required
                    className={`w-full px-3 py-2 rounded border text-xs ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-bold">State</span>
                  <input
                    type="text"
                    value={ctrState}
                    onChange={(e) => setCtrState(e.target.value)}
                    placeholder="State"
                    className={`w-full px-3 py-2 rounded border text-xs ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1 text-xs">
                  <span className="font-bold">Pincode</span>
                  <input
                    type="text"
                    value={ctrPin}
                    onChange={(e) => setCtrPin(e.target.value)}
                    placeholder="380022"
                    className={`w-full px-3 py-2 rounded border text-xs font-mono ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-bold">Hub Code</span>
                  <input
                    type="text"
                    value={ctrCode}
                    onChange={(e) => setCtrCode(e.target.value)}
                    placeholder="AMD-01"
                    className={`w-full px-3 py-2 rounded border text-xs font-mono ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block space-y-1 text-xs">
                  <span className="font-bold">Contact Phone</span>
                  <input
                    type="tel"
                    value={ctrPhone}
                    onChange={(e) => setCtrPhone(e.target.value)}
                    placeholder="98XXXXXXXX"
                    className={`w-full px-3 py-2 rounded border text-xs font-mono ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-bold">Network</span>
                  <select
                    value={ctrNetwork}
                    onChange={(e) => setCtrNetwork(e.target.value)}
                    className={`w-full px-3 py-2 rounded border text-xs ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  >
                    {CARRIER_NETWORKS.map((net) => (
                      <option key={net} value={net}>
                        {net}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-extrabold transition-colors"
              >
                Add Branch to Network
              </button>
            </form>
            )}
          </div>
        )}

        {/* ==================== VIEW 3B: STAFF MANAGEMENT (CENTRE ADMIN OR OWN STAFF ONLY) ==================== */}
        {section === 'staff' && (portalRole === 'center_admin' || (portalRole === 'staff' && Boolean(loggedInStaffId))) && (
          <TransportStaffSection
            data={data}
            setData={setData}
            businessProfile={businessProfile}
            isDark={isDark}
            showToast={showToast}
            viewerRole={portalRole === 'staff' ? 'staff' : 'center_admin'}
            loggedInStaffId={loggedInStaffId || undefined}
            canInspectStaff={portalRole === 'center_admin' && canInspectStaff}
            onOpenSyncSandbox={portalRole === 'center_admin' ? onOpenSyncSandbox : undefined}
            onToggleTheme={onToggleTheme}
            cloudJoinCode={cloudProfileBridge?.activeJoinCode || ''}
            isCloudConnected={Boolean(cloudProfileBridge?.isConnected)}
            ownerPhone={data.tollFreeOrPhone || cloudProfileBridge?.defaultPhone || ''}
          />
        )}

        {/* ==================== VIEW 3C: DAILY CASH GALLA (CENTRE ADMIN ONLY) ==================== */}
        {section === 'galla' && portalRole === 'center_admin' && (
          <TransportGallaSection
            data={data}
            setData={setData}
            isDark={isDark}
            showToast={showToast}
            onOpenStaffTab={() => setSection('staff')}
            onOpenBookingTab={() => openBookingForm('Courier Parcel')}
          />
        )}

        {/* ==================== VIEW 4: PICKUP & FREIGHT RATE (MERGED) ==================== */}
        {(section === 'pickup' || section === 'estimate') && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Left: Doorstep Pickup Request */}
              <form
                onSubmit={handleSavePickupRequest}
                className={`border rounded-lg p-5 space-y-3 ${
                  isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                  <Package className="w-4 h-4 text-[#e6680c]" />
                  <h3 className="text-sm font-extrabold">Schedule Doorstep Pickup</h3>
                </div>
                {publicTicketConfirmed && (
                  <div className="p-3 rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
                    <span>{publicTicketConfirmed}</span>
                    <button
                      type="button"
                      onClick={() => setPublicTicketConfirmed(null)}
                      className="text-emerald-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <label className="block space-y-1 text-xs">
                  <span className="font-bold">Sender / Party Name*</span>
                  <input
                    type="text"
                    value={pkSender}
                    onChange={(e) => setPkSender(e.target.value)}
                    placeholder="Client / Shop Name"
                    required
                    className={`w-full px-3 py-2 rounded border text-xs ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-bold">Pickup Address / Area</span>
                  <input
                    type="text"
                    value={pkFromAddress}
                    onChange={(e) => setPkFromAddress(e.target.value)}
                    placeholder="Pickup Area / City"
                    className={`w-full px-3 py-2 rounded border text-xs ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1 text-xs">
                    <span className="font-bold">Destination City*</span>
                    <input
                      type="text"
                      value={pkDestCity}
                      onChange={(e) => setPkDestCity(e.target.value)}
                      placeholder="Destination"
                      required
                      className={`w-full px-3 py-2 rounded border text-xs ${
                        isDark
                          ? 'bg-slate-950 border-slate-700 text-slate-100'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="font-bold">Pincode</span>
                    <input
                      type="text"
                      value={pkPincode}
                      onChange={(e) => setPkPincode(e.target.value)}
                      placeholder="Pincode"
                      className={`w-full px-3 py-2 rounded border text-xs font-mono ${
                        isDark
                          ? 'bg-slate-950 border-slate-700 text-slate-100'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="block space-y-1 text-xs col-span-1">
                    <span className="font-bold">Pkgs</span>
                    <input
                      type="number"
                      min="1"
                      value={pkPackages}
                      onChange={(e) => setPkPackages(e.target.value)}
                      className={`w-full px-2.5 py-2 rounded border text-xs tabular-nums ${
                        isDark
                          ? 'bg-slate-950 border-slate-700 text-slate-100'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </label>
                  <label className="block space-y-1 text-xs col-span-1">
                    <span className="font-bold">Wt (kg)</span>
                    <input
                      type="number"
                      step="0.5"
                      value={pkWeight}
                      onChange={(e) => setPkWeight(e.target.value)}
                      className={`w-full px-2.5 py-2 rounded border text-xs tabular-nums ${
                        isDark
                          ? 'bg-slate-950 border-slate-700 text-slate-100'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </label>
                  <label className="block space-y-1 text-xs col-span-1">
                    <span className="font-bold">Mobile</span>
                    <input
                      type="tel"
                      value={pkPhone}
                      onChange={(e) => setPkPhone(e.target.value)}
                      placeholder="Phone"
                      className={`w-full px-2.5 py-2 rounded border text-xs font-mono ${
                        isDark
                          ? 'bg-slate-950 border-slate-700 text-slate-100'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs font-extrabold transition-colors"
                >
                  Submit Pickup Request
                </button>
              </form>

              {/* Right: Freight Rate & E-Way Estimate Calculator */}
              <div
                className={`border rounded-lg p-5 space-y-4 ${
                  isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                  <Calculator className="w-4 h-4 text-[#e6680c]" />
                  <div>
                    <h3 className="text-sm font-extrabold">
                      Freight Rate &amp; E-Way Calculator
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Instant approximate parcel &amp; express cargo tariff
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1 text-xs">
                    <span className="font-bold">Weight (kg)</span>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={estWeight}
                      onChange={(e) => setEstWeight(e.target.value)}
                      className={`w-full px-3 py-2 rounded border text-sm tabular-nums ${
                        isDark
                          ? 'bg-slate-950 border-slate-700 text-slate-100'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="font-bold">Declared Value (₹)</span>
                    <input
                      type="number"
                      min="0"
                      value={estDeclaredVal}
                      onChange={(e) => setEstDeclaredVal(e.target.value)}
                      className={`w-full px-3 py-2 rounded border text-sm tabular-nums ${
                        isDark
                          ? 'bg-slate-950 border-slate-700 text-slate-100'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5 text-xs">
                    <span className="font-bold block">Distance Zone</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          ['local', 'Local'],
                          ['state', 'State'],
                          ['national', 'India'],
                        ] as const
                      ).map(([z, label]) => (
                        <button
                          key={z}
                          type="button"
                          onClick={() => setEstZone(z)}
                          className={`py-1.5 px-2 rounded border font-bold text-xs transition-colors ${
                            estZone === z
                              ? 'bg-[#e6680c] border-[#e6680c] text-white'
                              : isDark
                                ? 'border-slate-700 text-slate-300'
                                : 'border-slate-300 text-slate-700'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <span className="font-bold block">Transit Mode</span>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => setEstMode('surface')}
                        className={`py-1.5 px-2 rounded border font-bold text-xs transition-colors ${
                          estMode === 'surface'
                            ? 'bg-[#e6680c] border-[#e6680c] text-white'
                            : isDark
                              ? 'border-slate-700 text-slate-300'
                              : 'border-slate-300 text-slate-700'
                        }`}
                      >
                        Surface
                      </button>
                      <button
                        type="button"
                        onClick={() => setEstMode('express')}
                        className={`py-1.5 px-2 rounded border font-bold text-xs transition-colors ${
                          estMode === 'express'
                            ? 'bg-[#e6680c] border-[#e6680c] text-white'
                            : isDark
                              ? 'border-slate-700 text-slate-300'
                              : 'border-slate-300 text-slate-700'
                        }`}
                      >
                        Air / Express
                      </button>
                    </div>
                  </div>
                </div>

                <div
                  className={`border rounded p-3.5 space-y-1.5 text-xs ${
                    isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex justify-between">
                    <span className="text-slate-500">Base + Weight Freight</span>
                    <span className="font-bold tabular-nums">{formatInr(estimateSummary.freight)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Fuel Surcharge (10%)</span>
                    <span className="font-bold tabular-nums">{formatInr(estimateSummary.fuel)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">GST (18%)</span>
                    <span className="font-bold tabular-nums">{formatInr(estimateSummary.gst)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-sm font-extrabold">
                    <span>Estimated Total</span>
                    <span className="text-[#e6680c] dark:text-amber-400 tabular-nums">
                      {formatInr(estimateSummary.total)}
                    </span>
                  </div>
                  {estimateSummary.needsEway && (
                    <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 pt-1">
                      Note: E-Way Bill is mandatory for consignment value ₹50,000 or above.
                    </p>
                  )}
                </div>

                <div className="flex justify-end">
                  {portalRole === 'center_admin' || portalRole === 'staff' ? (
                    <button
                      type="button"
                      onClick={() =>
                        openBookingForm(
                          estMode === 'express' ? 'Express Cargo' : 'Courier Parcel',
                          undefined,
                          String(estimateSummary.total),
                          estWeight
                        )
                      }
                      className="px-4 py-2 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-extrabold"
                    >
                      Book With This Estimate
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setPkWeight(estWeight);
                        showToast(`Applied ${estWeight} kg to Pickup Request`);
                      }}
                      className={`px-4 py-2 rounded border text-xs font-bold ${
                        isDark
                          ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                          : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Use Weight in Pickup Form
                    </button>
                  )}
                </div>
              </div>
            </div>

            {portalRole === 'center_admin' && (
              <div
                className={`border rounded-lg overflow-hidden ${
                  isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-extrabold">
                    Pending Pickup Queue ({pickupRequests.length})
                  </h3>
                </div>
                {pickupRequests.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    No pending pickup requests right now.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {pickupRequests.map((req) => (
                      <div
                        key={req.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="font-mono font-bold text-[#e6680c] dark:text-amber-400">
                            {req.docNo}
                          </div>
                          <div className="font-bold text-sm">{req.consignorName}</div>
                          <div className="text-slate-500 dark:text-slate-400">
                            {req.fromCenter} → {req.toCenter}
                            {req.pincode ? ` (${req.pincode})` : ''} · {req.packages} Pkg ·{' '}
                            {req.weightKg} kg
                            {req.consigneePhone ? ` · ${req.consigneePhone}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleAdvanceStatus(req)}
                            className="px-3.5 py-2 rounded bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold"
                          >
                            Confirm &amp; Mark Booked
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteConsignment(req.id)}
                            aria-label="Delete pickup request"
                            className="p-2 rounded border border-rose-200 dark:border-rose-900/50 text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ==================== VIEW 5: SUPPORT & HUB CONTACT (MERGED) ==================== */}
        {(section === 'complain' || section === 'contact') && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-6 items-start">
              {/* Left: Service Grievance / Complain Form */}
              <form
                onSubmit={handleSaveComplaint}
                className={`border rounded-lg p-5 space-y-3 ${
                  isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                  <MessageSquareWarning className="w-4 h-4 text-[#ef4444]" />
                  <h3 className="text-sm font-extrabold">Log Service Grievance</h3>
                </div>
                {publicTicketConfirmed && (
                  <div className="p-3 rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
                    <span>{publicTicketConfirmed}</span>
                    <button
                      type="button"
                      onClick={() => setPublicTicketConfirmed(null)}
                      className="text-emerald-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <label className="block space-y-1 text-xs">
                  <span className="font-bold">AWB / Docket No.*</span>
                  <input
                    type="text"
                    value={cmpDocNo}
                    onChange={(e) => setCmpDocNo(e.target.value)}
                    placeholder="Enter AWB / DWB No."
                    required
                    className={`w-full px-3 py-2 rounded border text-xs font-mono ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1 text-xs">
                    <span className="font-bold">Issue Type</span>
                    <select
                      value={cmpCategory}
                      onChange={(e) =>
                        setCmpCategory(e.target.value as TransportComplaint['category'])
                      }
                      className={`w-full px-3 py-2 rounded border text-xs ${
                        isDark
                          ? 'bg-slate-950 border-slate-700 text-slate-100'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    >
                      <option value="Delay">Transit Delay</option>
                      <option value="On Hold">On Hold</option>
                      <option value="POD Pending">POD Pending</option>
                      <option value="Address Issue">Address Issue</option>
                      <option value="Damaged">Damaged / Short</option>
                      <option value="Other">Other</option>
                    </select>
                  </label>
                  <label className="block space-y-1 text-xs">
                    <span className="font-bold">Caller Phone</span>
                    <input
                      type="tel"
                      value={cmpPhone}
                      onChange={(e) => setCmpPhone(e.target.value)}
                      placeholder="Mobile No."
                      className={`w-full px-3 py-2 rounded border text-xs font-mono ${
                        isDark
                          ? 'bg-slate-950 border-slate-700 text-slate-100'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </label>
                </div>
                <label className="block space-y-1 text-xs">
                  <span className="font-bold">Complaint Details*</span>
                  <textarea
                    rows={3}
                    value={cmpNote}
                    onChange={(e) => setCmpNote(e.target.value)}
                    placeholder="Describe delay, hold reason, or POD request..."
                    required
                    className={`w-full px-3 py-2 rounded border text-xs ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs font-extrabold"
                >
                  Register Complain Ticket
                </button>
              </form>

              {/* Right: Helpline Contact & Role/Hub Controls */}
              <div className="space-y-5">
                {portalRole !== 'center_admin' ? (
                  <section
                    className={`border rounded-lg p-5 space-y-4 ${
                      isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                      <h3 className="text-base font-extrabold">{displayCompanyName}</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {publicCenterInfo?.serviceType || data.serviceType}
                        {(publicCenterInfo?.city || data.city)
                          ? ` · ${publicCenterInfo?.city || data.city}`
                          : ''}
                      </p>
                    </div>

                    <div className="p-4 rounded border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                          Customer Care / Helpline Number
                        </div>
                        {displayHelpline ? (
                          <a
                            href={`tel:${displayHelpline.replace(/[^+\d]/g, '')}`}
                            className="text-base font-mono font-extrabold text-sky-700 dark:text-sky-400 hover:underline"
                          >
                            {displayHelpline}
                          </a>
                        ) : (
                          <div className="text-sm font-semibold text-slate-500">Not Configured</div>
                        )}
                      </div>
                      <Phone className="w-5 h-5 text-[#e6680c]" />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {portalRole === 'staff' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setSection('staff')}
                            className="px-4 py-2 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <User className="w-3.5 h-3.5" />
                            <span>My Staff Data</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (isAppStaff) {
                                void onSignOut();
                                return;
                              }
                              setLoggedInStaffId(null);
                              setPortalRole('public');
                              setSection('tracking');
                              showToast('Logged out from Staff view');
                            }}
                            className={`px-4 py-2 rounded border text-xs font-bold inline-flex items-center gap-1.5 ${
                              isDark
                                ? 'border-rose-800 text-rose-400 hover:bg-rose-950/40'
                                : 'border-rose-200 text-rose-600 hover:bg-rose-50'
                            }`}
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Staff Logout</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setLoginError('');
                            setClientLoginOpen(true);
                          }}
                          className="px-4 py-2 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Centre / Staff Login</span>
                        </button>
                      )}
                      {initialPublicTrackMode && onExitPublicTrack && (
                        <button
                          type="button"
                          onClick={onExitPublicTrack}
                          className={`px-4 py-2 rounded border text-xs font-bold ${
                            isDark
                              ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                              : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          Register / Sign In
                        </button>
                      )}
                    </div>
                  </section>
                ) : (
                  <>
                    {/* Admin Hub Settings, Helpline, Lock PIN & Track Link */}
                    <section
                      className={`border rounded-lg p-5 space-y-4 ${
                        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                        <div>
                          <h3 className="text-base font-extrabold">{data.companyName}</h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {data.serviceType}
                            {data.city ? ` · ${data.city}` : ''}
                            {data.ownerName ? ` · ${data.ownerName}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setProfileEditOpen(true)}
                          className="px-3.5 py-2 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-bold shrink-0"
                        >
                          Edit Hub Profile
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="flex items-end gap-2">
                          <label className="flex-1 block space-y-1 text-xs">
                            <span className="font-bold flex items-center gap-1.5">
                              <Phone className="w-3.5 h-3.5 text-[#e6680c]" />
                              <span>Hub Helpline Number</span>
                            </span>
                            <input
                              type="tel"
                              value={helplineInput}
                              onChange={(e) => setHelplineInput(e.target.value)}
                              placeholder="e.g. 9879204621"
                              className={`w-full px-3 py-2 rounded border text-xs font-mono ${
                                isDark
                                  ? 'bg-slate-950 border-slate-700 text-slate-100'
                                  : 'bg-white border-slate-300 text-slate-900'
                              }`}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setData((prev) => ({
                                ...prev,
                                tollFreeOrPhone: helplineInput.trim(),
                              }));
                              showToast('Helpline contact updated');
                            }}
                            className="px-3.5 py-2 rounded bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold shrink-0"
                          >
                            Save
                          </button>
                        </div>

                        <div className="flex items-end gap-2">
                          <label className="flex-1 block space-y-1 text-xs">
                            <span className="font-bold flex items-center gap-1.5">
                              <Lock className="w-3.5 h-3.5 text-[#e6680c]" />
                              <span>Centre Unlock PIN</span>
                            </span>
                            <input
                              type="password"
                              maxLength={8}
                              value={centerPinDraft}
                              onChange={(e) => setCenterPinDraft(e.target.value)}
                              placeholder="Default: 0000"
                              className={`w-full px-3 py-2 rounded border text-xs font-mono ${
                                isDark
                                  ? 'bg-slate-950 border-slate-700 text-slate-100'
                                  : 'bg-white border-slate-300 text-slate-900'
                              }`}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setData((prev) => ({
                                ...prev,
                                adminLockPin: centerPinDraft.trim() || '0000',
                              }));
                              showToast('Centre Lock PIN saved');
                            }}
                            className="px-3.5 py-2 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-bold shrink-0"
                          >
                            Save PIN
                          </button>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Public Link hides Staff Management, Cash Galla &amp; AWB List.
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleCopyTrackLink()}
                            className="px-3 py-1.5 rounded bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Track Link</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleLockCustomerView}
                            className="px-3 py-1.5 rounded border border-amber-400 text-amber-700 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>Lock View</span>
                          </button>
                          <button
                            type="button"
                            onClick={onSwitchBusiness}
                            className={`px-3 py-1.5 rounded border text-xs font-bold inline-flex items-center gap-1.5 ${
                              isDark ? 'border-slate-700 text-slate-200' : 'border-slate-300 text-slate-700'
                            }`}
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5 text-[#e6680c]" />
                            <span>Switch</span>
                          </button>
                          <button
                            type="button"
                            onClick={onSignOut}
                            className="px-3 py-1.5 rounded border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Sign Out</span>
                          </button>
                        </div>
                      </div>
                    </section>

                    {/* Grievance & Complain Register */}
                    <div
                      className={`border rounded-lg overflow-hidden ${
                        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                        <h3 className="text-sm font-extrabold">
                          Grievance &amp; Complain Register ({complaints.length})
                        </h3>
                      </div>
                      {complaints.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                          No complaints or service grievances logged.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-200 dark:divide-slate-800">
                          {complaints.map((t) => (
                            <div
                              key={t.id}
                              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                            >
                              <div className="space-y-1">
                                <div className="flex items-center gap-2 font-bold">
                                  <span className="font-mono text-[#e6680c] dark:text-amber-400">
                                    {t.docNo}
                                  </span>
                                  <span>·</span>
                                  <span>{t.category}</span>
                                  <span>·</span>
                                  <span
                                    className={
                                      t.status === 'resolved'
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'text-rose-600 dark:text-rose-400'
                                    }
                                  >
                                    {t.status === 'resolved' ? 'Resolved' : 'Open'}
                                  </span>
                                </div>
                                <p className="text-slate-700 dark:text-slate-300">{t.note}</p>
                                <div className="text-[11px] text-slate-500">
                                  {t.createdAt}
                                  {t.callerPhone ? ` · Phone: ${t.callerPhone}` : ''}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleToggleComplaintStatus(t.id)}
                                className={`px-3.5 py-2 rounded border text-xs font-bold shrink-0 ${
                                  t.status === 'open'
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : isDark
                                      ? 'border-slate-700 text-slate-300'
                                      : 'border-slate-300 text-slate-700'
                                }`}
                              >
                                {t.status === 'open' ? 'Mark Resolved' : 'Reopen'}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ======================== MODAL: CENTRE ADMIN / STAFF LOGIN ======================== */}
      {clientLoginOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Centre & Staff Login"
        >
          <div
            className={`w-full max-w-md rounded-lg border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="bg-[#e6680c] text-white px-4 py-3 flex items-center justify-between">
              <span className="text-sm font-extrabold">
                Service Centre &amp; Staff Login
              </span>
              <button
                type="button"
                onClick={() => setClientLoginOpen(false)}
                aria-label="Close login modal"
                className="p-1 hover:bg-white/15 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setLoginTab('staff');
                  setLoginError('');
                }}
                className={`py-2.5 transition-colors ${
                  loginTab === 'staff'
                    ? 'text-[#e6680c] border-b-2 border-[#e6680c] bg-amber-50/40 dark:bg-amber-950/20'
                    : 'text-slate-500'
                }`}
              >
                Staff Login (Own Data Only)
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginTab('admin');
                  setLoginError('');
                }}
                className={`py-2.5 transition-colors ${
                  loginTab === 'admin'
                    ? 'text-[#e6680c] border-b-2 border-[#e6680c] bg-amber-50/40 dark:bg-amber-950/20'
                    : 'text-slate-500'
                }`}
              >
                Service Centre Admin
              </button>
            </div>

            {loginTab === 'staff' ? (
              <form onSubmit={handleStaffLoginSubmit} className="p-5 space-y-4">
                <div className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 text-xs font-semibold text-center py-2.5 px-3 rounded">
                  Staff see ONLY their own Attendance, Salary &amp; Trip TA. Cash Galla &amp; AWB List remain hidden.
                </div>

                {loginError && (
                  <p className="text-xs font-semibold text-rose-600 text-center">
                    {loginError}
                  </p>
                )}

                <div className="flex items-stretch border border-slate-300 dark:border-slate-700 rounded overflow-hidden">
                  <div className="w-10 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[#e6680c] border-r border-slate-300 dark:border-slate-700">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={staffLoginIdentifier}
                    onChange={(e) => setStaffLoginIdentifier(e.target.value)}
                    placeholder="Registered Mobile No. or Name"
                    className="flex-1 px-3 py-2.5 text-sm bg-transparent focus:outline-none"
                  />
                </div>

                <div className="flex items-stretch border border-slate-300 dark:border-slate-700 rounded overflow-hidden">
                  <div className="w-10 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[#e6680c] border-r border-slate-300 dark:border-slate-700">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type="password"
                    value={staffLoginPin}
                    onChange={(e) => setStaffLoginPin(e.target.value)}
                    placeholder="Staff PIN (last 4 digits or 1234)"
                    className="flex-1 px-3 py-2.5 text-sm bg-transparent focus:outline-none font-mono"
                  />
                </div>

                <div className="text-center space-y-2.5 pt-1">
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-extrabold transition-colors"
                  >
                    Open My Staff Dashboard
                  </button>
                  {cloudProfileBridge && !cloudProfileBridge.isSignedIn && (
                    <button
                      type="button"
                      onClick={() => {
                        setClientLoginOpen(false);
                        void cloudProfileBridge.onGoogleLogin();
                      }}
                      className="text-xs font-bold text-sky-700 dark:text-sky-400 hover:underline"
                    >
                      Or Sign in with Google Cloud Staff Account
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <form onSubmit={handleAdminUnlockSubmit} className="p-5 space-y-4">
                <div className="bg-sky-100 dark:bg-sky-950/60 text-sky-900 dark:text-sky-200 text-xs font-semibold text-center py-2.5 px-3 rounded">
                  Service Centre Owner / Admin only — unlocks Booking, AWB List, All Staff &amp; Cash Galla.
                </div>

                {loginError && (
                  <p className="text-xs font-semibold text-rose-600 text-center">
                    {loginError}
                  </p>
                )}

                {!canUnlockAdminInThisBrowser ? (
                  <div className="space-y-2.5">
                    {cloudProfileBridge && !cloudProfileBridge.isSignedIn ? (
                      <button
                        type="button"
                        onClick={() => {
                          setClientLoginOpen(false);
                          void cloudProfileBridge.onGoogleLogin();
                        }}
                        className="w-full py-2.5 rounded bg-slate-900 dark:bg-slate-800 text-white text-xs font-extrabold"
                      >
                        Sign In with Service Centre Google Account
                      </button>
                    ) : (
                      <p className="text-xs text-center text-slate-500 dark:text-slate-400">
                        Only the registered Service Centre Owner can unlock Admin controls on this public tracking link.
                      </p>
                    )}
                    {onExitPublicTrack && (
                      <button
                        type="button"
                        onClick={() => {
                          setClientLoginOpen(false);
                          onExitPublicTrack();
                        }}
                        className="w-full py-2 rounded border border-slate-300 dark:border-slate-700 text-xs font-bold"
                      >
                        Go to Centre Owner Setup / Sign In
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="flex items-stretch border border-slate-300 dark:border-slate-700 rounded overflow-hidden">
                      <div className="w-10 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-rose-600 border-r border-slate-300 dark:border-slate-700">
                        <Unlock className="w-4 h-4" />
                      </div>
                      <input
                        type="password"
                        value={adminPinInput}
                        onChange={(e) => setAdminPinInput(e.target.value)}
                        placeholder="Centre Lock PIN (Default: 0000)"
                        className="flex-1 px-3 py-2.5 text-sm bg-transparent focus:outline-none font-mono"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded bg-[#ef4444] hover:bg-[#dc2626] text-white text-xs font-extrabold transition-colors"
                    >
                      Unlock Service Centre Portal
                    </button>
                  </>
                )}
              </form>
            )}
          </div>
        </div>
      )}

      {/* ======================== MODAL: READ-ONLY PUBLIC POD RECEIPT ======================== */}
      {publicPodTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Proof of Delivery Summary"
        >
          <div
            className={`w-full max-w-md max-h-[90vh] flex flex-col rounded-lg border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="bg-[#eab286] dark:bg-amber-900/80 text-slate-950 dark:text-amber-50 px-4 py-3 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <PackageCheck className="w-4 h-4" />
                <span className="text-sm font-extrabold font-mono">
                  POD · {publicPodTarget.docNo}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPublicPodTarget(null)}
                aria-label="Close POD summary"
                className="p-1 hover:bg-black/10 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs overflow-y-auto">
              <div className="p-3 rounded border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div>
                  Route:{' '}
                  <strong>
                    {publicPodTarget.fromCenter} → {publicPodTarget.toCenter}
                  </strong>
                </div>
                <div>
                  Status: <strong className="text-emerald-600">Delivered</strong>
                  {publicPodTarget.deliveredAt ? ` · ${publicPodTarget.deliveredAt}` : ''}
                </div>
                <div>
                  Signed / Received By:{' '}
                  <strong>{publicPodTarget.podReceiver || 'Verified Recipient'}</strong>
                </div>
                {publicPodTarget.podReceiverPost && (
                  <div>
                    Post / Designation:{' '}
                    <strong>{publicPodTarget.podReceiverPost}</strong>
                  </div>
                )}
                <div>
                  Courier Query Contact:{' '}
                  <span className="font-mono font-bold text-sky-700 dark:text-sky-400">
                    {publicPodTarget.queryContactPhone || displayHelpline || 'Courier Office'}
                  </span>
                </div>
              </div>

              {(publicPodTarget.podSignature || publicPodTarget.podSignedPhoto) && (
                <div className="p-3 rounded border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-2.5">
                  <div className="text-[11px] font-extrabold text-emerald-800 dark:text-emerald-300 uppercase tracking-wide">
                    Verified Receiver Signature / POD Copy
                  </div>
                  {publicPodTarget.podSignature && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span>Digital Signature</span>
                        <button
                          type="button"
                          onClick={() =>
                            setPhotoPreviewModal({
                              title: 'Receiver Digital Signature',
                              docNo: publicPodTarget.docNo,
                              src: publicPodTarget.podSignature || '',
                            })
                          }
                          className="font-bold text-[#e6680c] hover:underline"
                        >
                          Zoom / Download
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoPreviewModal({
                            title: 'Receiver Digital Signature',
                            docNo: publicPodTarget.docNo,
                            src: publicPodTarget.podSignature || '',
                          })
                        }
                        className="w-full bg-white rounded border border-slate-200 p-2 flex items-center justify-center hover:border-emerald-500 transition-colors"
                      >
                        <img
                          src={publicPodTarget.podSignature}
                          alt="Receiver digital signature"
                          className="max-h-28 w-auto object-contain"
                        />
                      </button>
                    </div>
                  )}
                  {publicPodTarget.podSignedPhoto && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span>Signed POD Copy</span>
                        <button
                          type="button"
                          onClick={() =>
                            setPhotoPreviewModal({
                              title: 'Signed POD Copy',
                              docNo: publicPodTarget.docNo,
                              src: publicPodTarget.podSignedPhoto || '',
                            })
                          }
                          className="font-bold text-[#e6680c] hover:underline"
                        >
                          Zoom / Download
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoPreviewModal({
                            title: 'Signed POD Copy',
                            docNo: publicPodTarget.docNo,
                            src: publicPodTarget.podSignedPhoto || '',
                          })
                        }
                        className="w-full bg-white dark:bg-slate-950 rounded border border-slate-200 dark:border-slate-700 overflow-hidden hover:border-emerald-500 transition-colors"
                      >
                        <img
                          src={publicPodTarget.podSignedPhoto}
                          alt="Signed POD copy"
                          className="w-full max-h-44 object-contain"
                        />
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setPublicPodTarget(null)}
                  className="px-5 py-2 rounded bg-slate-900 dark:bg-slate-800 text-white font-bold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================== MODAL: SHOW POD / UPDATE POD ======================== */}
      {podModalTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Proof of Delivery"
        >
          <div
            className={`w-full max-w-md max-h-[92vh] flex flex-col rounded-lg border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="bg-[#eab286] dark:bg-amber-900/80 text-slate-950 dark:text-amber-50 px-4 py-3 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <PackageCheck className="w-4 h-4" />
                <span className="text-sm font-extrabold font-mono">
                  POD · {podModalTarget.docNo}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPodModalTarget(null)}
                aria-label="Close POD modal"
                className="p-1 hover:bg-black/10 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs overflow-y-auto">
              <div className="p-3 rounded border border-slate-200 dark:border-slate-800 space-y-1">
                <div>
                  Route:{' '}
                  <strong>
                    {podModalTarget.fromCenter} → {podModalTarget.toCenter}
                  </strong>
                </div>
                <div>
                  Status:{' '}
                  <strong>{STATUS_DETAILS[podModalTarget.status].label}</strong>
                  {podModalTarget.deliveredAt ? ` · ${podModalTarget.deliveredAt}` : ''}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="font-bold">Signer / Receiver Name</span>
                  <input
                    type="text"
                    value={podReceiver}
                    onChange={(e) => setPodReceiver(e.target.value)}
                    placeholder="Sign karne wale ka naam"
                    className={`w-full px-3 py-2 rounded border text-sm ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-bold">Post / Designation</span>
                  <input
                    type="text"
                    value={podReceiverPost}
                    onChange={(e) => setPodReceiverPost(e.target.value)}
                    placeholder="e.g. Owner, Manager, Guard"
                    className={`w-full px-3 py-2 rounded border text-sm ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  Quick Post:
                </span>
                {[
                  'Self / Owner',
                  'Manager',
                  'Accountant',
                  'Staff',
                  'Guard / Gate',
                  'Family',
                ].map((postOpt) => (
                  <button
                    key={postOpt}
                    type="button"
                    onClick={() => setPodReceiverPost(postOpt)}
                    className={`px-2 py-0.5 rounded border text-[10px] font-bold transition-colors ${
                      podReceiverPost === postOpt
                        ? 'bg-[#e6680c] text-white border-[#e6680c]'
                        : isDark
                          ? 'bg-slate-950 border-slate-700 text-slate-300 hover:border-slate-500'
                          : 'bg-slate-50 border-slate-300 text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    {postOpt}
                  </button>
                ))}
              </div>

              <label className="block space-y-1">
                <span className="font-bold">Receiver Mobile</span>
                <input
                  type="tel"
                  value={podPhone}
                  onChange={(e) => setPodPhone(e.target.value)}
                  placeholder="10-digit Phone"
                  className={`w-full px-3 py-2 rounded border text-sm font-mono ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>

              {/* Receiver Signature OR Signed POD Copy */}
              <div
                className={`p-3 rounded-lg border space-y-2.5 ${
                  isDark
                    ? 'bg-slate-950/60 border-slate-700'
                    : 'bg-slate-50/80 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-extrabold text-slate-800 dark:text-slate-100">
                      Receiver Signature / Signed Copy
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      Signer: {podReceiver.trim() || podModalTarget.consigneeName}
                      {podReceiverPost.trim() ? ` · ${podReceiverPost.trim()}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {podSignatureDraft && (
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                        Sign ✓
                      </span>
                    )}
                    {podSignedPhotoDraft && (
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                        Copy ✓
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPodProofMode('digital_sign')}
                    className={`py-2 px-2.5 rounded border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                      podProofMode === 'digital_sign'
                        ? 'bg-[#e6680c] text-white border-[#e6680c]'
                        : isDark
                          ? 'bg-slate-900 border-slate-700 text-slate-300'
                          : 'bg-white border-slate-300 text-slate-700'
                    }`}
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    <span>Mobile Digital Sign</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPodProofMode('signed_copy')}
                    className={`py-2 px-2.5 rounded border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                      podProofMode === 'signed_copy'
                        ? 'bg-[#e6680c] text-white border-[#e6680c]'
                        : isDark
                          ? 'bg-slate-900 border-slate-700 text-slate-300'
                          : 'bg-white border-slate-300 text-slate-700'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Signed Copy</span>
                  </button>
                </div>

                {podProofMode === 'digital_sign' ? (
                  <PodSignaturePad
                    value={podSignatureDraft}
                    onChange={setPodSignatureDraft}
                    isDark={isDark}
                  />
                ) : (
                  <div className="space-y-2">
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                      Signed bilty / delivery sheet ki photo camera ya gallery se upload karein
                    </div>
                    {podSignedPhotoDraft ? (
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() =>
                            setPhotoPreviewModal({
                              title: 'Signed POD Copy',
                              docNo: podModalTarget.docNo,
                              src: podSignedPhotoDraft,
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden hover:border-[#e6680c] transition-colors"
                        >
                          <img
                            src={podSignedPhotoDraft}
                            alt="Signed POD copy preview"
                            className="w-full max-h-40 object-contain"
                          />
                        </button>
                        <div className="flex items-center justify-between gap-2">
                          <label className="cursor-pointer px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 font-bold text-[11px] inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800">
                            <Camera className="w-3.5 h-3.5 text-[#e6680c]" />
                            <span>{podPhotoBusy ? 'Compressing...' : 'Change Photo'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              disabled={podPhotoBusy}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                void handlePickPodSignedPhoto(f);
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setPodSignedPhotoDraft('')}
                            className="px-3 py-1.5 rounded border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-bold text-[11px] inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label
                        className={`cursor-pointer flex flex-col items-center justify-center gap-1.5 py-6 px-3 rounded-lg border-2 border-dashed transition-colors ${
                          isDark
                            ? 'border-slate-700 bg-slate-900/70 hover:border-[#e6680c] text-slate-300'
                            : 'border-slate-300 bg-white hover:border-[#e6680c] text-slate-600'
                        }`}
                      >
                        <Camera className="w-5 h-5 text-[#e6680c]" />
                        <span className="font-bold text-xs">
                          {podPhotoBusy
                            ? 'Photo compress ho rahi hai...'
                            : 'Tap to Click / Upload Signed POD Copy'}
                        </span>
                        <span className="text-[10px] opacity-75">
                          Camera / Gallery image
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          disabled={podPhotoBusy}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            void handlePickPodSignedPhoto(f);
                          }}
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>

              <label className="block space-y-1">
                <span className="font-bold">Hold / Complain Remark (Optional)</span>
                <input
                  type="text"
                  value={podRemark}
                  onChange={(e) => setPodRemark(e.target.value)}
                  placeholder="e.g. Shop closed, hold for call"
                  className={`w-full px-3 py-2 rounded border text-sm ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>

              {podModalTarget.paymentMode === 'To-Pay' &&
                !podModalTarget.paymentCollected &&
                podModalTarget.freightAmount > 0 && (
                  <div className="p-3 rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 space-y-2">
                    <div className="flex items-center justify-between font-bold text-emerald-800 dark:text-emerald-300">
                      <span>Collect To-Pay / COD Freight:</span>
                      <span className="font-mono text-sm">
                        {formatInr(podModalTarget.freightAmount)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold">Received in:</span>
                      {(['Cash', 'UPI', 'Bank'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPodCashMode(m)}
                          className={`px-2.5 py-1 rounded border text-[11px] font-bold ${
                            podCashMode === m
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : isDark
                                ? 'border-slate-700 text-slate-300'
                                : 'border-slate-300 text-slate-700'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

              <div className="pt-2 flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={handleSavePodDelivered}
                  className="flex-1 py-2.5 px-4 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold"
                >
                  Save POD & Mark Delivered
                </button>
                <button
                  type="button"
                  onClick={handleMarkHold}
                  className="py-2.5 px-4 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold"
                >
                  Mark On Hold
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================== MODAL: UPDATE LIVE TRACKING / LOCATION ======================== */}
      {trackUpdateTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Update Live Parcel Tracking"
        >
          <div
            className={`w-full max-w-md rounded-lg border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-700 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="bg-[#e6680c] text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4" />
                <span className="text-sm font-extrabold font-mono">
                  Live Scan · {trackUpdateTarget.docNo}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTrackUpdateTarget(null)}
                aria-label="Close tracking update modal"
                className="p-1 hover:bg-white/15 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveLiveTrackingUpdate} className="p-5 space-y-3.5 text-xs">
              <label className="block space-y-1">
                <span className="font-bold">Current Parcel Status</span>
                <select
                  value={trStatus}
                  onChange={(e) => setTrStatus(e.target.value as ConsignmentStatus)}
                  className={`w-full px-3 py-2 rounded border text-xs ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                >
                  <option value="pickup">Pickup Requested</option>
                  <option value="booked">Booked at Origin Hub</option>
                  <option value="in_transit">In Transit</option>
                  <option value="out_for_delivery">Out For Delivery</option>
                  <option value="delivered">Delivered</option>
                  <option value="hold">On Hold / Complain</option>
                </select>
              </label>

              <div className="space-y-1.5">
                <label className="block space-y-1">
                  <span className="font-bold">Current Parcel Location / Hub*</span>
                  <input
                    type="text"
                    value={trLocation}
                    onChange={(e) => setTrLocation(e.target.value)}
                    placeholder="e.g. Indore Sorting Hub / Ahmedabad Kankaria"
                    required
                    className={`w-full px-3 py-2 rounded border text-sm ${
                      isDark
                        ? 'bg-slate-950 border-slate-700 text-slate-100'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    trackUpdateTarget.fromCenter,
                    trackUpdateTarget.toCenter,
                    ...data.centers.slice(0, 3).map((ctr) => `${ctr.name} (${ctr.city})`),
                  ]
                    .filter(Boolean)
                    .map((locPreset) => (
                      <button
                        key={locPreset}
                        type="button"
                        onClick={() => {
                          setTrLocation(locPreset);
                          const matched = findMatchingBranch(data.centers, locPreset);
                          if (matched?.phone) setTrOfficePhone(matched.phone);
                        }}
                        className={`px-2 py-1 rounded border text-[11px] font-semibold ${
                          isDark
                            ? 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
                            : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {locPreset}
                      </button>
                    ))}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="font-bold">
                  Delivery Agent / Driver at Current Location
                </span>
                <select
                  value={trAgentId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setTrAgentId(nextId);
                    const ag = data.staff.find((s) => s.id === nextId);
                    if (ag?.phone) setTrOfficePhone(ag.phone);
                  }}
                  className={`w-full px-3 py-2 rounded border text-xs ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                >
                  <option value="">No Specific Agent (Use Hub Office Phone)</option>
                  {data.staff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} · {s.post}
                      {s.phone ? ` (${s.phone})` : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-bold">
                  Courier Office / Delivery Agent Contact No. (Shown in Query)
                </span>
                <input
                  type="tel"
                  value={trOfficePhone}
                  onChange={(e) => setTrOfficePhone(e.target.value)}
                  placeholder="Branch Office or Agent Mobile (Never Receiver No.)"
                  className={`w-full px-3 py-2 rounded border text-sm font-mono ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>

              <label className="block space-y-1">
                <span className="font-bold">Scan / Dispatch Remark</span>
                <input
                  type="text"
                  value={trNote}
                  onChange={(e) => setTrNote(e.target.value)}
                  placeholder="e.g. Bag arrived at Bhopal Hub / Out with Rider"
                  className={`w-full px-3 py-2 rounded border text-sm ${
                    isDark
                      ? 'bg-slate-950 border-slate-700 text-slate-100'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </label>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTrackUpdateTarget(null)}
                  className={`px-4 py-2 rounded border font-bold ${
                    isDark ? 'border-slate-700' : 'border-slate-300'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white font-extrabold"
                >
                  Save Live Scan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================== MODAL & PRINT PORTAL: CONSIGNOR BOOKING RECEIPT ======================== */}
      {bookingReceiptTarget && (() => {
        const c = bookingReceiptTarget.consignment;
        const isThermal = receiptPaperSize === 'thermal';
        const trackUrl = buildPublicNonPreviewTrackUrl(c.docNo);
        const helplineText = c.officeContactPhone || displayHelpline || '';
        const paymentStatusLabel =
          c.paymentMode === 'Paid' && bookingReceiptTarget.cashChannel
            ? `PAID (${bookingReceiptTarget.cashChannel.toUpperCase()})`
            : c.paymentMode.toUpperCase();

        // Deterministic barcode bar widths derived from AWB string
        const barcodeSeed = `${c.docNo}${c.bookingDate}`.replace(/[^A-Z0-9]/gi, '');
        const barcodeBars = Array.from({ length: 28 }, (_, idx) => {
          const code = barcodeSeed.charCodeAt(idx % Math.max(1, barcodeSeed.length)) || 65;
          const width = ((code + idx * 3) % 3) + 1;
          const gap = ((code + idx) % 2) + 1;
          return { width, gap, xOffset: idx };
        });
        let cursorX = 4;
        const barcodeRects = barcodeBars.map((bar) => {
          const x = cursorX;
          cursorX += bar.width + bar.gap;
          return { x, w: bar.width };
        });
        const totalBarcodeW = cursorX + 4;

        const receiptPaperNode = (
          <div
            className={`bg-white text-slate-900 border border-slate-300 mx-auto ${
              isThermal
                ? 'max-w-[300px] p-3.5 text-[11px] leading-snug font-sans'
                : 'max-w-lg p-5 sm:p-6 text-xs leading-normal rounded-md shadow-sm'
            }`}
          >
            {/* Header */}
            <div className="border-b-2 border-slate-900 pb-2.5 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-600">
                  Consignor Copy · Booking Receipt
                </div>
                <div className={`${isThermal ? 'text-sm' : 'text-base sm:text-lg'} font-black uppercase tracking-tight text-slate-950 truncate`}>
                  {displayCompanyName}
                </div>
                <div className="text-[10px] text-slate-600 font-semibold">
                  {data.serviceType}
                  {data.city ? ` · ${data.city}` : ''}
                </div>
              </div>
              {helplineText && (
                <div className="text-right shrink-0">
                  <div className="text-[9px] font-bold uppercase text-slate-500">
                    Helpline
                  </div>
                  <div className="font-mono font-extrabold text-slate-900">
                    {helplineText}
                  </div>
                </div>
              )}
            </div>

            {/* AWB & Deterministic Barcode */}
            <div className="py-2.5 border-b border-dashed border-slate-300 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  AWB / Docket No.
                </div>
                <div className={`${isThermal ? 'text-base' : 'text-xl'} font-mono font-black tracking-wide text-slate-950 tabular-nums`}>
                  {c.docNo}
                </div>
                <div className="text-[10px] text-slate-600 font-medium">
                  {c.bookingDate} · {c.bookingTime} · {c.serviceKind}
                  {c.partnerNetwork ? ` (${c.partnerNetwork})` : ''}
                </div>
              </div>
              <svg
                viewBox={`0 0 ${totalBarcodeW} 32`}
                className={`${isThermal ? 'w-28 h-8' : 'w-36 h-10'} shrink-0 text-slate-950`}
                aria-hidden="true"
              >
                {barcodeRects.map((rect, i) => (
                  <rect
                    key={i}
                    x={rect.x}
                    y={2}
                    width={rect.w}
                    height={28}
                    fill="currentColor"
                  />
                ))}
              </svg>
            </div>

            {/* Route */}
            <div className="py-2.5 border-b border-slate-200 grid grid-cols-2 gap-2">
              <div>
                <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  Origin (From)
                </div>
                <div className="font-extrabold text-slate-950">{c.fromCenter}</div>
              </div>
              <div className="text-right">
                <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  Destination (To)
                </div>
                <div className="font-extrabold text-slate-950">
                  {c.toCenter}
                  {c.pincode ? ` · ${c.pincode}` : ''}
                </div>
              </div>
            </div>

            {/* Consignor / Consignee */}
            <div className={`py-2.5 border-b border-slate-200 grid gap-2.5 ${isThermal ? 'grid-cols-1' : 'grid-cols-2'}`}>
              <div>
                <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  Sender (Consignor)
                </div>
                <div className="font-bold text-slate-900">{c.consignorName}</div>
              </div>
              <div>
                <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  Receiver (Consignee)
                </div>
                <div className="font-bold text-slate-900">{c.consigneeName}</div>
                {c.consigneePhone && (
                  <div className="font-mono text-[10px] text-slate-600">
                    Ph: {c.consigneePhone}
                  </div>
                )}
              </div>
            </div>

            {/* Load & Charges */}
            <div className="py-2.5 border-b border-dashed border-slate-300 flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  Consignment Load
                </div>
                <div className="font-bold text-slate-900 tabular-nums">
                  {c.packages} Pkg · {c.weightKg} kg
                </div>
                {c.ewayBillNo && (
                  <div className="font-mono text-[10px] text-slate-600">
                    E-Way: {c.ewayBillNo}
                  </div>
                )}
              </div>
              <div className="text-right space-y-0.5">
                <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  Freight Charges
                </div>
                <div className={`${isThermal ? 'text-base' : 'text-lg'} font-black text-slate-950 tabular-nums`}>
                  {formatInr(c.freightAmount)}
                </div>
                <span className="inline-block px-1.5 py-0.5 rounded border border-slate-900 text-[9px] font-black tracking-wide text-slate-900">
                  {paymentStatusLabel}
                </span>
              </div>
            </div>

            {/* Booked By, Receiving Clerk Signature & Tracking Link */}
            <div className="pt-2.5 space-y-2 text-[10px] text-slate-600">
              <div className="flex items-center justify-between gap-2">
                <span>
                  Booked By:{' '}
                  <strong className="text-slate-900">
                    {c.bookingSignerName || bookingReceiptTarget.bookedByName || 'Centre Desk'}
                    {c.bookingSignerPost ? ` (${c.bookingSignerPost})` : ''}
                  </strong>
                </span>
                <span className="font-mono font-bold text-slate-800">
                  {c.paymentCollected ? 'Settled' : 'Collect on Delivery / A/C'}
                </span>
              </div>

              <div className="pt-1.5 flex items-end justify-between gap-3 border-t border-dashed border-slate-200">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                    Receiving Sign (Booking Clerk)
                  </div>
                  <div className="font-bold text-slate-900 truncate">
                    {c.bookingSignerName || bookingReceiptTarget.bookedByName || 'Booking Clerk'}
                  </div>
                  {c.bookingSignerPost && (
                    <div className="text-[9.5px] text-slate-500">
                      {c.bookingSignerPost}
                    </div>
                  )}
                </div>
                {c.bookingSignature ? (
                  <div className="bg-white border border-slate-300 rounded px-2 py-1 shrink-0">
                    <img
                      src={c.bookingSignature}
                      alt="Booking clerk receiving signature"
                      className={`${isThermal ? 'h-9' : 'h-12'} w-auto object-contain`}
                    />
                  </div>
                ) : (
                  <div className="w-28 border-b border-slate-400 text-center text-[8.5px] text-slate-400 pb-0.5 shrink-0">
                    Authorized Sign
                  </div>
                )}
              </div>

              {trackUrl && (
                <div className="pt-1 break-all text-[9.5px] text-slate-600">
                  <span className="font-bold text-slate-800">Track Online:</span> {trackUrl}
                </div>
              )}
              <div className="pt-1.5 border-t border-slate-200 text-[9.5px] text-slate-500 text-center">
                Customer Copy · Keep your AWB No. for live parcel status &amp; POD verification.
              </div>
            </div>
          </div>
        );

        return (
          <>
            {typeof document !== 'undefined' &&
              createPortal(
                <div id="salary-slip-print-root">{receiptPaperNode}</div>,
                document.body
              )}
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Booking Receipt"
              className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
            >
              <div
                className={`w-full max-w-xl max-h-[92vh] rounded-xl border shadow-2xl overflow-hidden flex flex-col ${
                  isDark
                    ? 'bg-slate-900 border-slate-800 text-slate-100'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              >
                {/* Modal Top Bar */}
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2">
                    <Printer className="w-4 h-4 text-[#e6680c]" />
                    <h4 className="text-xs sm:text-sm font-extrabold">
                      Booking Receipt · AWB {c.docNo}
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <div
                      className={`inline-flex rounded border p-0.5 text-[11px] font-bold ${
                        isDark
                          ? 'bg-slate-950 border-slate-700'
                          : 'bg-slate-100 border-slate-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setReceiptPaperSize('standard')}
                        className={`px-2 py-1 rounded transition-colors ${
                          receiptPaperSize === 'standard'
                            ? 'bg-white dark:bg-slate-800 text-[#e6680c] shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Standard A4/A5
                      </button>
                      <button
                        type="button"
                        onClick={() => setReceiptPaperSize('thermal')}
                        className={`px-2 py-1 rounded transition-colors ${
                          receiptPaperSize === 'thermal'
                            ? 'bg-white dark:bg-slate-800 text-[#e6680c] shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Thermal 80mm
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBookingReceiptTarget(null);
                        setReceiptPrintPanelOpen(false);
                        setReceiptPrintHint(null);
                      }}
                      aria-label="Close receipt modal"
                      className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Scrollable Paper Preview */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                  {receiptPaperNode}

                  {(c.parcelPhoto || c.billPhoto) && (
                    <div
                      className={`max-w-lg mx-auto p-3 rounded-lg border space-y-2 ${
                        isDark
                          ? 'bg-slate-950 border-slate-800'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Attached Booking Photos (Tap to View / Share)
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        {c.parcelPhoto && (
                          <button
                            type="button"
                            onClick={() =>
                              setPhotoPreviewModal({
                                title: 'Goods / Parcel Photo',
                                docNo: c.docNo,
                                src: c.parcelPhoto || '',
                              })
                            }
                            className="flex items-center gap-2 p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:border-[#e6680c] text-left transition-colors"
                          >
                            <img
                              src={c.parcelPhoto}
                              alt="Goods parcel"
                              className="w-12 h-12 rounded object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold truncate">
                                Goods Pic
                              </div>
                              <div className="text-[10px] text-slate-500">
                                Tap to zoom
                              </div>
                            </div>
                          </button>
                        )}
                        {c.billPhoto && (
                          <button
                            type="button"
                            onClick={() =>
                              setPhotoPreviewModal({
                                title: 'Bill / Invoice Photo',
                                docNo: c.docNo,
                                src: c.billPhoto || '',
                              })
                            }
                            className="flex items-center gap-2 p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:border-[#e6680c] text-left transition-colors"
                          >
                            <img
                              src={c.billPhoto}
                              alt="Customer bill"
                              className="w-12 h-12 rounded object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold truncate">
                                Bill Pic
                              </div>
                              <div className="text-[10px] text-slate-500">
                                Tap to zoom
                              </div>
                            </div>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5 shrink-0">
                  {receiptPrintPanelOpen && (
                    <div
                      className={`p-2.5 rounded-lg border space-y-2 text-[11px] ${
                        isDark
                          ? 'bg-slate-950 border-slate-700 text-slate-200'
                          : 'bg-amber-50/70 border-amber-200 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-slate-900 dark:text-white">
                          Choose Printer Option
                        </span>
                        <button
                          type="button"
                          onClick={() => setReceiptPrintPanelOpen(false)}
                          className="text-[10px] font-bold text-slate-500 hover:underline"
                        >
                          Close
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          disabled={btPrintBusy}
                          onClick={() =>
                            void handleBluetoothReceiptPrint(bookingReceiptTarget)
                          }
                          className="px-2.5 py-2 rounded bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                        >
                          <Bluetooth className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          <span>
                            {btPrintBusy ? 'Printing...' : 'Bluetooth Thermal'}
                          </span>
                        </button>
                        <a
                          href={buildRawBtUri(
                            getReceiptEscPosBytes(bookingReceiptTarget)
                          )}
                          className="px-2.5 py-2 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white font-bold inline-flex items-center justify-center gap-1.5"
                        >
                          <Printer className="w-3.5 h-3.5 shrink-0" />
                          <span>RawBT App (Android)</span>
                        </a>
                        <button
                          type="button"
                          onClick={handlePrintBookingReceipt}
                          className={`px-2.5 py-2 rounded border font-bold inline-flex items-center justify-center gap-1.5 ${
                            isDark
                              ? 'border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800'
                              : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          <Printer className="w-3.5 h-3.5 text-[#e6680c] shrink-0" />
                          <span>System / Wi-Fi Print</span>
                        </button>
                      </div>
                      <p className="text-[10px] leading-snug text-slate-600 dark:text-slate-400">
                        {receiptPrintHint ||
                          'Mobile browser me System Print dabane par "Save as PDF" dikhe to upar dropdown se apna Wi-Fi / USB Printer chunein, warna direct thermal print ke liye Bluetooth ya RawBT use karein.'}
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                    <a
                      href={buildBookingWhatsAppUrl(bookingReceiptTarget)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2.5 rounded bg-[#25D366] hover:bg-[#1ebe5d] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                    >
                      <WhatsAppLogoIcon className="w-4 h-4 shrink-0" />
                      <span>Share WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setReceiptPrintHint(null);
                        setReceiptPrintPanelOpen((v) => !v);
                      }}
                      className="px-3.5 py-2.5 rounded bg-[#e6680c] hover:bg-[#cc5907] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {receiptPrintPanelOpen ? 'Print Options ▲' : 'Print Receipt'}
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={sharingReceiptImage}
                        onClick={() => void handleDownloadReceiptImage(bookingReceiptTarget)}
                        className={`px-2.5 py-1.5 rounded border text-[11px] font-bold inline-flex items-center gap-1 ${
                          isDark
                            ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                            : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Download className="w-3 h-3 text-[#e6680c]" />
                        <span>Save PNG</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyFullBookingReceipt(bookingReceiptTarget)}
                        className={`px-2.5 py-1.5 rounded border text-[11px] font-bold inline-flex items-center gap-1 ${
                          isDark
                            ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                            : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Copy className="w-3 h-3 text-[#e6680c]" />
                        <span>Copy</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBookingReceiptTarget(null);
                        setReceiptPrintPanelOpen(false);
                        setReceiptPrintHint(null);
                      }}
                      className={`px-3 py-1.5 rounded border text-[11px] font-bold ${
                        isDark
                          ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                          : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Done
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </>
        );
      })()}

      {/* ======================== MODAL: PHOTO LIGHTBOX (GOODS / BILL) ======================== */}
      {photoPreviewModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={photoPreviewModal.title}
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            className={`w-full max-w-lg rounded-xl border shadow-2xl overflow-hidden ${
              isDark
                ? 'bg-slate-900 border-slate-800 text-slate-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold truncate">
                  {photoPreviewModal.title}
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  AWB {photoPreviewModal.docNo}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPhotoPreviewModal(null)}
                aria-label="Close photo preview"
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-slate-950/90 flex items-center justify-center max-h-[65vh] overflow-auto">
              <img
                src={photoPreviewModal.src}
                alt={photoPreviewModal.title}
                className="max-w-full max-h-[60vh] rounded object-contain"
              />
            </div>
            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleShareAttachmentPhoto(photoPreviewModal)}
                  className="px-3.5 py-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share Photo</span>
                </button>
                <a
                  href={photoPreviewModal.src}
                  download={(() => {
                    const lower = photoPreviewModal.title.toLowerCase();
                    const isBookingSign =
                      lower.includes('clerk') || lower.includes('receiving');
                    const isSign =
                      !isBookingSign &&
                      lower.includes('sign') &&
                      !lower.includes('copy');
                    const isPodCopy = lower.includes('pod') && !isSign;
                    const kind = isBookingSign
                      ? 'Booking-Sign'
                      : isSign
                        ? 'POD-Sign'
                        : isPodCopy
                          ? 'POD-Copy'
                          : lower.includes('bill')
                            ? 'Bill'
                            : 'Goods';
                    const ext = photoPreviewModal.src.startsWith('data:image/png')
                      ? 'png'
                      : 'jpg';
                    return `${kind}-${photoPreviewModal.docNo.replace(/[^a-zA-Z0-9_-]/g, '_')}.${ext}`;
                  })()}
                  className={`px-3 py-2 rounded border text-xs font-bold inline-flex items-center gap-1.5 ${
                    isDark
                      ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Download className="w-3.5 h-3.5 text-[#e6680c]" />
                  <span>Download</span>
                </a>
              </div>
              <button
                type="button"
                onClick={() => setPhotoPreviewModal(null)}
                className={`px-3.5 py-2 rounded border text-xs font-bold ${
                  isDark
                    ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================== MODAL: FLOATING PROFILE EDIT ======================== */}
      <FloatingProfileEditPopup
        open={profileEditOpen}
        onClose={() => setProfileEditOpen(false)}
        mode="business"
        businessTypeId="transport"
        quickSubtypes={[
          'Courier Franchise / Agency',
          'Express Cargo / Logistics',
          'Goods Transport / Truck',
          'Multi-Courier Booking Desk',
        ]}
        primaryLabel="Transport / Courier Company Name"
        primaryPlaceholder="e.g. Shree Courier & Transport"
        typeLabel="Service Format"
        typePlaceholder="Courier / Express Cargo"
        cityLabel="City / Hub Location"
        ownerLabel="Owner / Manager Name"
        initialValues={{
          primaryName: data.companyName,
          businessType: data.serviceType,
          city: data.city || '',
          ownerName: data.ownerName || '',
          phone: data.tollFreeOrPhone || cloudProfileBridge?.defaultPhone || '',
        }}
        businessProfile={businessProfile}
        showPhone={true}
        showOwnerName={true}
        showCity={true}
        showType={true}
        onSwitchBusiness={onSwitchBusiness}
        cloudBridge={cloudProfileBridge}
        saveButtonLabel="Save Hub Profile"
        onSave={(vals) => {
          setData((prev) => ({
            ...prev,
            companyName: vals.primaryName || prev.companyName,
            serviceType: vals.businessType || prev.serviceType,
            city: vals.city || '',
            ownerName: vals.ownerName || prev.ownerName,
            tollFreeOrPhone: vals.phone || prev.tollFreeOrPhone,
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
          showToast('Hub profile saved');
        }}
      />
    </div>
  );
};
