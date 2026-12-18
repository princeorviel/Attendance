import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
  isOfflineFirestoreError,
} from '../firebase';
import {
  ConsignmentStatus,
  TransportCenter,
  TransportComplaint,
  TransportConsignment,
  TransportGallaDay,
  TransportLedgerEntry,
  TransportStaffMember,
  TransportTrackingCheckpoint,
  TransportWorkspaceData,
  todayIso,
} from './workspaceStore';

export interface PublicTrackingRecord {
  docNo: string;
  centerId: string;
  ownerUid: string;
  companyName: string;
  serviceKind: TransportConsignment['serviceKind'];
  partnerNetwork?: string;
  fromCenter: string;
  toCenter: string;
  pincode?: string;
  packages?: number;
  weightKg?: number;
  status: ConsignmentStatus;
  currentLocation: string;
  bookingDate: string;
  bookingTime: string;
  deliveredAt?: string;
  podReceiver?: string;
  podReceiverPost?: string;
  podSignature?: string;
  podSignedPhoto?: string;
  complaintNote?: string;
  queryContactLabel?: string;
  queryContactPhone?: string;
  trackingHistory: TransportTrackingCheckpoint[];
}

export interface TransportPublicInfoRecord {
  centerId: string;
  ownerUid: string;
  companyName: string;
  serviceType?: string;
  city?: string;
  tollFreeOrPhone?: string;
  centers: TransportCenter[];
}

export interface TransportPublicTicketPayload {
  ticketType: 'pickup' | 'complaint';
  docNo: string;
  senderOrCaller: string;
  phone?: string;
  fromLocation?: string;
  toCity?: string;
  pincode?: string;
  packages?: number;
  weightKg?: number;
  category?: string;
  note?: string;
}

export interface StaffFieldBookingRecord {
  bookingId: string;
  centerId: string;
  ownerUid: string;
  staffId: string;
  staffUid: string;
  staffName: string;
  docNo: string;
  serviceKind: 'Courier Parcel' | 'Express Cargo' | 'Truck Bilty (LR)';
  partnerNetwork?: string;
  fromCenter: string;
  toCenter: string;
  pincode?: string;
  consignorName?: string;
  consigneeName: string;
  consigneePhone?: string;
  packages: number;
  weightKg: number;
  freightAmount: number;
  paymentMode: 'Paid' | 'To-Pay' | 'Account';
  paymentCollected: boolean;
  cashChannel: 'Cash' | 'UPI' | 'Bank';
  ewayBillNo?: string;
  officeContactPhone?: string;
  parcelPhoto?: string;
  billPhoto?: string;
  bookingSignature?: string;
  bookingSignerName?: string;
  bookingSignerPost?: string;
  status: 'open' | 'synced';
  bookingDate: string;
  bookingTime: string;
}

export function normalizeTrackingDocId(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '_')
    .slice(0, 64);
}

export function sanitizeFirestoreId(raw: string, fallback = 'tr_hub'): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return clean || fallback;
}

export function resolveTransportCenterId(
  uid?: string | null,
  shopId?: string | null,
  existingCenterId?: string | null
): string {
  if (shopId && shopId.trim()) {
    return sanitizeFirestoreId(`tr_${shopId.trim()}`, 'tr_hub');
  }
  if (uid && uid.trim()) {
    return sanitizeFirestoreId(`tr_${uid.trim().slice(0, 28)}`, 'tr_hub');
  }
  if (existingCenterId && existingCenterId.trim()) {
    return sanitizeFirestoreId(existingCenterId.trim(), 'tr_hub');
  }
  return '';
}

export function canWriteTransportCloud(user: User | null | undefined): user is User {
  if (!user) return false;
  if (user.emailVerified) return true;
  return Boolean(user.providerData?.some((p) => p.providerId === 'password'));
}

function clampStr(v: unknown, max: number, fallback = ''): string {
  return (typeof v === 'string' ? v.trim() : fallback).slice(0, max);
}

function clampPhotoDataUrl(v: unknown, max = 62000): string | undefined {
  if (typeof v !== 'string') return undefined;
  const trimmed = v.trim();
  if (!trimmed.startsWith('data:image/')) return undefined;
  if (trimmed.length > max) return undefined;
  return trimmed;
}

function prepareConsignmentsForCloudSync(
  list: TransportConsignment[]
): TransportConsignment[] {
  let remainingPhotoChars = 540000;
  return (list || []).slice(0, 2000).map((c) => {
    const parcel = clampPhotoDataUrl(c.parcelPhoto);
    const bill = clampPhotoDataUrl(c.billPhoto);
    const bookingSig = clampPhotoDataUrl(c.bookingSignature);
    const podSig = clampPhotoDataUrl(c.podSignature);
    const podCopy = clampPhotoDataUrl(c.podSignedPhoto);
    if (!parcel && !bill && !bookingSig && !podSig && !podCopy) return c;

    const next: TransportConsignment = { ...c };
    delete next.parcelPhoto;
    delete next.billPhoto;
    delete next.bookingSignature;
    delete next.podSignature;
    delete next.podSignedPhoto;

    if (podSig && remainingPhotoChars >= podSig.length) {
      next.podSignature = podSig;
      remainingPhotoChars -= podSig.length;
    }
    if (podCopy && remainingPhotoChars >= podCopy.length) {
      next.podSignedPhoto = podCopy;
      remainingPhotoChars -= podCopy.length;
    }
    if (bookingSig && remainingPhotoChars >= bookingSig.length) {
      next.bookingSignature = bookingSig;
      remainingPhotoChars -= bookingSig.length;
    }
    if (parcel && remainingPhotoChars >= parcel.length) {
      next.parcelPhoto = parcel;
      remainingPhotoChars -= parcel.length;
    }
    if (bill && remainingPhotoChars >= bill.length) {
      next.billPhoto = bill;
      remainingPhotoChars -= bill.length;
    }
    return next;
  });
}

function maskPodReceiver(name: string | undefined): string {
  const clean = (name || '').trim();
  if (!clean) return '';
  return clean.slice(0, 80);
}

function sanitizeTrackingHistory(
  history: TransportTrackingCheckpoint[] | undefined
): TransportTrackingCheckpoint[] {
  if (!Array.isArray(history)) return [];
  return history.slice(0, 50).map((cp, idx) => {
    const out: TransportTrackingCheckpoint = {
      id: sanitizeFirestoreId(String(cp.id || `cp_${idx}`), `cp_${idx}`),
      statusLabel: clampStr(cp.statusLabel, 80, 'Update'),
      location: clampStr(cp.location, 120, 'Courier Hub'),
      timestamp: clampStr(cp.timestamp, 40, ''),
    };
    if (cp.contactPhone && cp.contactPhone.trim()) {
      out.contactPhone = clampStr(cp.contactPhone, 30);
    }
    if (cp.note && cp.note.trim()) {
      out.note = clampStr(cp.note, 180);
    }
    return out;
  });
}

export async function fetchPublicTrackingByDocNo(
  rawDocNo: string
): Promise<PublicTrackingRecord | null> {
  const docId = normalizeTrackingDocId(rawDocNo);
  if (docId.length < 4) return null;
  const path = `transportTracking/${docId}`;
  try {
    const snap = await getDoc(doc(db, 'transportTracking', docId));
    if (!snap.exists()) return null;
    const d = snap.data() as Partial<PublicTrackingRecord>;
    return {
      docNo: clampStr(d.docNo, 64, docId),
      centerId: clampStr(d.centerId, 128, ''),
      ownerUid: clampStr(d.ownerUid, 128, ''),
      companyName: clampStr(d.companyName, 120, 'Express Courier Service'),
      serviceKind:
        d.serviceKind === 'Express Cargo' ||
        d.serviceKind === 'Truck Bilty (LR)' ||
        d.serviceKind === 'Pickup Request'
          ? d.serviceKind
          : 'Courier Parcel',
      partnerNetwork: clampStr(d.partnerNetwork, 80) || undefined,
      fromCenter: clampStr(d.fromCenter, 120, 'Origin Hub'),
      toCenter: clampStr(d.toCenter, 120, 'Destination Hub'),
      pincode: clampStr(d.pincode, 20) || undefined,
      packages: typeof d.packages === 'number' ? d.packages : 1,
      weightKg: typeof d.weightKg === 'number' ? d.weightKg : 1,
      status:
        d.status === 'pickup' ||
        d.status === 'booked' ||
        d.status === 'in_transit' ||
        d.status === 'out_for_delivery' ||
        d.status === 'delivered' ||
        d.status === 'hold'
          ? d.status
          : 'booked',
      currentLocation: clampStr(d.currentLocation, 160, 'In Transit'),
      bookingDate: clampStr(d.bookingDate, 20, ''),
      bookingTime: clampStr(d.bookingTime, 20, ''),
      deliveredAt: clampStr(d.deliveredAt, 40) || undefined,
      podReceiver: clampStr(d.podReceiver, 80) || undefined,
      podReceiverPost: clampStr(d.podReceiverPost, 60) || undefined,
      podSignature: clampPhotoDataUrl(d.podSignature, 65000),
      podSignedPhoto: clampPhotoDataUrl(d.podSignedPhoto, 65000),
      complaintNote: clampStr(d.complaintNote, 200) || undefined,
      queryContactLabel: clampStr(d.queryContactLabel, 140) || undefined,
      queryContactPhone: clampStr(d.queryContactPhone, 40) || undefined,
      trackingHistory: Array.isArray(d.trackingHistory)
        ? (d.trackingHistory as TransportTrackingCheckpoint[])
        : [],
    };
  } catch (err) {
    if (isOfflineFirestoreError(err)) return null;
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchMultiplePublicTrackings(
  rawInput: string
): Promise<PublicTrackingRecord[]> {
  const tokens = Array.from(
    new Set(
      rawInput
        .split(/[,\s]+/)
        .map((t) => normalizeTrackingDocId(t))
        .filter((t) => t.length >= 4)
    )
  ).slice(0, 10);

  if (tokens.length === 0) return [];
  const results = await Promise.all(
    tokens.map((tok) => fetchPublicTrackingByDocNo(tok).catch(() => null))
  );
  return results.filter((r): r is PublicTrackingRecord => r !== null);
}

export async function fetchPublicCenterInfo(
  centerId: string
): Promise<TransportPublicInfoRecord | null> {
  const cleanId = sanitizeFirestoreId(centerId, '');
  if (cleanId.length < 3) return null;
  const path = `transportPublicInfo/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, 'transportPublicInfo', cleanId));
    if (!snap.exists()) return null;
    const d = snap.data() as Partial<TransportPublicInfoRecord>;
    return {
      centerId: cleanId,
      ownerUid: clampStr(d.ownerUid, 128, ''),
      companyName: clampStr(d.companyName, 120, 'Courier Service'),
      serviceType: clampStr(d.serviceType, 100) || undefined,
      city: clampStr(d.city, 100) || undefined,
      tollFreeOrPhone: clampStr(d.tollFreeOrPhone, 40) || undefined,
      centers: Array.isArray(d.centers) ? (d.centers as TransportCenter[]) : [],
    };
  } catch (err) {
    if (isOfflineFirestoreError(err)) return null;
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function submitPublicTicketToCenter(
  centerId: string,
  ticket: TransportPublicTicketPayload
): Promise<void> {
  const cleanCenterId = sanitizeFirestoreId(centerId, '');
  if (cleanCenterId.length < 3) return;
  const ticketId = `tkt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `transportCenters/${cleanCenterId}/publicTickets/${ticketId}`;
  try {
    await setDoc(doc(db, 'transportCenters', cleanCenterId, 'publicTickets', ticketId), {
      ticketId,
      centerId: cleanCenterId,
      ticketType: ticket.ticketType,
      docNo: clampStr(ticket.docNo, 64, 'TICKET'),
      senderOrCaller: clampStr(ticket.senderOrCaller, 100, 'Customer'),
      ...(ticket.phone ? { phone: clampStr(ticket.phone, 30) } : {}),
      ...(ticket.fromLocation ? { fromLocation: clampStr(ticket.fromLocation, 160) } : {}),
      ...(ticket.toCity ? { toCity: clampStr(ticket.toCity, 120) } : {}),
      ...(ticket.pincode ? { pincode: clampStr(ticket.pincode, 20) } : {}),
      ...(typeof ticket.packages === 'number' ? { packages: Math.max(0, ticket.packages) } : {}),
      ...(typeof ticket.weightKg === 'number' ? { weightKg: Math.max(0, ticket.weightKg) } : {}),
      ...(ticket.category ? { category: clampStr(ticket.category, 40) } : {}),
      ...(ticket.note ? { note: clampStr(ticket.note, 400) } : {}),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isOfflineFirestoreError(err)) return;
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncConsignmentPublicTracking(
  user: User,
  centerId: string,
  consignment: TransportConsignment,
  workspace: TransportWorkspaceData,
  queryContact: { label: string; phone: string; hasPhone: boolean }
): Promise<void> {
  if (!canWriteTransportCloud(user)) return;
  const cleanCenterId = sanitizeFirestoreId(centerId, '');
  const docId = normalizeTrackingDocId(consignment.docNo);
  if (cleanCenterId.length < 3 || docId.length < 4) return;

  const ref = doc(db, 'transportTracking', docId);
  const path = `transportTracking/${docId}`;

  const currentLoc =
    (consignment.currentLocation || '').trim() ||
    (consignment.status === 'delivered'
      ? `Delivered · ${consignment.toCenter}`
      : consignment.status === 'out_for_delivery'
        ? `Destination Hub · ${consignment.toCenter}`
        : consignment.status === 'in_transit'
          ? `In Transit (${consignment.fromCenter} → ${consignment.toCenter})`
          : consignment.fromCenter);

  const mutableFields: Record<string, unknown> = {
    companyName: clampStr(workspace.companyName, 120, 'Courier Service'),
    serviceKind: consignment.serviceKind,
    fromCenter: clampStr(consignment.fromCenter, 120, 'Origin Hub'),
    toCenter: clampStr(consignment.toCenter, 120, 'Destination Hub'),
    packages: Math.max(1, Math.min(100000, Number(consignment.packages) || 1)),
    weightKg: Math.max(0.1, Math.min(1000000, Number(consignment.weightKg) || 1)),
    status: consignment.status,
    currentLocation: clampStr(currentLoc, 160, 'In Transit'),
    bookingDate: clampStr(consignment.bookingDate, 20, todayIso()),
    bookingTime: clampStr(consignment.bookingTime, 20, ''),
    trackingHistory: sanitizeTrackingHistory(consignment.trackingHistory),
    updatedAt: serverTimestamp(),
  };

  if (consignment.partnerNetwork) {
    mutableFields.partnerNetwork = clampStr(consignment.partnerNetwork, 80);
  }
  if (consignment.pincode) {
    mutableFields.pincode = clampStr(consignment.pincode, 20);
  }
  if (consignment.deliveredAt) {
    mutableFields.deliveredAt = clampStr(consignment.deliveredAt, 40);
  }
  if (consignment.podReceiver) {
    mutableFields.podReceiver = maskPodReceiver(consignment.podReceiver);
  }
  if (consignment.podReceiverPost) {
    mutableFields.podReceiverPost = clampStr(consignment.podReceiverPost, 60);
  }
  const safePodSig = clampPhotoDataUrl(consignment.podSignature, 65000);
  if (safePodSig) {
    mutableFields.podSignature = safePodSig;
  }
  const safePodCopy = clampPhotoDataUrl(consignment.podSignedPhoto, 65000);
  if (safePodCopy) {
    mutableFields.podSignedPhoto = safePodCopy;
  }
  if (consignment.complaintNote) {
    mutableFields.complaintNote = clampStr(consignment.complaintNote, 200);
  }
  if (queryContact.label) {
    mutableFields.queryContactLabel = clampStr(queryContact.label, 140);
  }
  if (queryContact.hasPhone && queryContact.phone) {
    mutableFields.queryContactPhone = clampStr(queryContact.phone, 40);
  }

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      if (existingData?.ownerUid === user.uid && existingData?.centerId === cleanCenterId) {
        await updateDoc(ref, mutableFields);
      }
      return;
    }
    await setDoc(ref, {
      docNo: docId,
      centerId: cleanCenterId,
      ownerUid: user.uid,
      ...mutableFields,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    if (isOfflineFirestoreError(err)) return;
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteConsignmentPublicTracking(
  user: User,
  rawDocNo: string
): Promise<void> {
  if (!canWriteTransportCloud(user)) return;
  const docId = normalizeTrackingDocId(rawDocNo);
  if (docId.length < 4) return;
  const ref = doc(db, 'transportTracking', docId);
  const path = `transportTracking/${docId}`;
  try {
    const snap = await getDoc(ref);
    if (snap.exists() && snap.data()?.ownerUid === user.uid) {
      await deleteDoc(ref);
    }
  } catch (err) {
    if (isOfflineFirestoreError(err)) return;
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncTransportCenterCloud(
  user: User,
  centerId: string,
  data: TransportWorkspaceData
): Promise<void> {
  if (!canWriteTransportCloud(user)) return;
  const cleanId = sanitizeFirestoreId(centerId, '');
  if (cleanId.length < 3) return;

  // 1. Sync public branch locator + helpline (no consignments, no galla, no staff payroll)
  const publicRef = doc(db, 'transportPublicInfo', cleanId);
  const publicFields: Record<string, unknown> = {
    companyName: clampStr(data.companyName, 120, 'Courier Service'),
    serviceType: clampStr(data.serviceType, 100, 'Transport & Courier'),
    city: clampStr(data.city, 100, ''),
    tollFreeOrPhone: clampStr(data.tollFreeOrPhone, 40, ''),
    centers: (data.centers || []).slice(0, 300),
    updatedAt: serverTimestamp(),
  };

  try {
    const pubSnap = await getDoc(publicRef);
    if (pubSnap.exists()) {
      if (pubSnap.data()?.ownerUid === user.uid) {
        await updateDoc(publicRef, publicFields);
      }
    } else {
      await setDoc(publicRef, {
        centerId: cleanId,
        ownerUid: user.uid,
        ...publicFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      handleFirestoreError(err, OperationType.WRITE, `transportPublicInfo/${cleanId}`);
    }
  }

  // 2. Sync owner-only private hub document
  const centerRef = doc(db, 'transportCenters', cleanId);
  const privateFields: Record<string, unknown> = {
    companyName: clampStr(data.companyName, 120, 'Courier Service'),
    serviceType: clampStr(data.serviceType, 100, 'Transport & Courier'),
    city: clampStr(data.city, 100, ''),
    ownerName: clampStr(data.ownerName, 100, 'Hub Manager'),
    hubCode: clampStr(data.hubCode, 40, ''),
    tollFreeOrPhone: clampStr(data.tollFreeOrPhone, 40, ''),
    ...(data.adminLockPin ? { adminLockPin: clampStr(data.adminLockPin, 12) } : {}),
    consignments: prepareConsignmentsForCloudSync(data.consignments || []),
    centers: (data.centers || []).slice(0, 500),
    complaints: (data.complaints || []).slice(0, 500),
    staff: (data.staff || []).slice(0, 200),
    ledger: (data.ledger || []).slice(0, 2000),
    gallaDays: data.gallaDays || {},
    updatedAt: serverTimestamp(),
  };

  try {
    const ctrSnap = await getDoc(centerRef);
    if (ctrSnap.exists()) {
      if (ctrSnap.data()?.ownerUid === user.uid) {
        await updateDoc(centerRef, privateFields);
      }
    } else {
      await setDoc(centerRef, {
        centerId: cleanId,
        ownerUid: user.uid,
        ...privateFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      handleFirestoreError(err, OperationType.WRITE, `transportCenters/${cleanId}`);
    }
  }

  // 3. Mirror each staff member to isolated /staffPrivate/{staffId} (for cloud staff self-only view)
  for (const member of (data.staff || []).slice(0, 100)) {
    const stId = sanitizeFirestoreId(member.id, '');
    if (!stId) continue;
    const staffRef = doc(db, 'transportCenters', cleanId, 'staffPrivate', stId);
    const ownLedger = (data.ledger || [])
      .filter((e) => e.staffId === member.id)
      .slice(0, 1000);
    const staffFields: Record<string, unknown> = {
      ...(member.linkedUid ? { linkedUid: clampStr(member.linkedUid, 128) } : {}),
      name: clampStr(member.name, 100, 'Staff'),
      phone: clampStr(member.phone, 30, ''),
      post: clampStr(member.post, 80, ''),
      vehicleOrRoute: clampStr(member.vehicleOrRoute, 120, ''),
      salaryType: member.salaryType === 'daily' ? 'daily' : 'monthly',
      monthlySalary: Math.max(0, Number(member.monthlySalary) || 0),
      dailyRate: Math.max(0, Number(member.dailyRate) || 0),
      attendance: member.attendance || {},
      ownLedger,
      tripTaTotal: Math.max(0, Number(member.tripTaTotal) || 0),
      advanceTotal: Math.max(0, Number(member.advanceTotal) || 0),
      paidTotal: Math.max(0, Number(member.paidTotal) || 0),
      updatedAt: serverTimestamp(),
    };

    try {
      const sSnap = await getDoc(staffRef);
      if (sSnap.exists()) {
        await updateDoc(staffRef, staffFields);
      } else {
        await setDoc(staffRef, {
          staffId: stId,
          centerId: cleanId,
          ownerUid: user.uid,
          ...staffFields,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      if (!isOfflineFirestoreError(err)) {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `transportCenters/${cleanId}/staffPrivate/${stId}`
        );
      }
    }
  }
}

export async function loadTransportCenterCloud(
  user: User,
  centerId: string
): Promise<{
  workspace: TransportWorkspaceData | null;
  pendingPublicTickets: Array<TransportPublicTicketPayload & { ticketId: string; status: string }>;
  pendingStaffBookings: StaffFieldBookingRecord[];
}> {
  const cleanId = sanitizeFirestoreId(centerId, '');
  if (!canWriteTransportCloud(user) || cleanId.length < 3) {
    return { workspace: null, pendingPublicTickets: [], pendingStaffBookings: [] };
  }

  let workspace: TransportWorkspaceData | null = null;
  try {
    const snap = await getDoc(doc(db, 'transportCenters', cleanId));
    if (snap.exists() && snap.data()?.ownerUid === user.uid) {
      const d = snap.data();
      workspace = {
        centerId: cleanId,
        companyName: String(d.companyName || 'Transport & Courier'),
        serviceType: String(d.serviceType || 'Transport & Courier'),
        city: String(d.city || ''),
        ownerName: String(d.ownerName || 'Hub Manager'),
        hubCode: String(d.hubCode || ''),
        tollFreeOrPhone: String(d.tollFreeOrPhone || ''),
        adminLockPin: typeof d.adminLockPin === 'string' ? d.adminLockPin : undefined,
        consignments: Array.isArray(d.consignments)
          ? (d.consignments as TransportConsignment[])
          : [],
        centers: Array.isArray(d.centers) ? (d.centers as TransportCenter[]) : [],
        complaints: Array.isArray(d.complaints)
          ? (d.complaints as TransportComplaint[])
          : [],
        staff: Array.isArray(d.staff) ? (d.staff as TransportStaffMember[]) : [],
        ledger: Array.isArray(d.ledger) ? (d.ledger as TransportLedgerEntry[]) : [],
        gallaDays:
          d.gallaDays && typeof d.gallaDays === 'object'
            ? (d.gallaDays as Record<string, TransportGallaDay>)
            : {},
        updatedAt: Date.now(),
      };
    }
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      handleFirestoreError(err, OperationType.GET, `transportCenters/${cleanId}`);
    }
  }

  if (!workspace) {
    return { workspace: null, pendingPublicTickets: [], pendingStaffBookings: [] };
  }

  const { pendingPublicTickets, pendingStaffBookings } =
    await fetchPendingCenterInbox(user, cleanId);

  return { workspace, pendingPublicTickets, pendingStaffBookings };
}

export async function fetchPendingCenterInbox(
  user: User,
  centerId: string
): Promise<{
  pendingPublicTickets: Array<TransportPublicTicketPayload & { ticketId: string; status: string }>;
  pendingStaffBookings: StaffFieldBookingRecord[];
}> {
  const cleanId = sanitizeFirestoreId(centerId, '');
  if (!canWriteTransportCloud(user) || cleanId.length < 3) {
    return { pendingPublicTickets: [], pendingStaffBookings: [] };
  }

  const pendingPublicTickets: Array<
    TransportPublicTicketPayload & { ticketId: string; status: string }
  > = [];
  const pendingStaffBookings: StaffFieldBookingRecord[] = [];

  try {
    const q = query(
      collection(db, 'transportCenters', cleanId, 'publicTickets'),
      where('status', '==', 'open'),
      limit(30)
    );
    const snaps = await getDocs(q);
    snaps.forEach((docSnap) => {
      const t = docSnap.data();
      pendingPublicTickets.push({
        ticketId: docSnap.id,
        ticketType: t.ticketType === 'complaint' ? 'complaint' : 'pickup',
        docNo: String(t.docNo || docSnap.id),
        senderOrCaller: String(t.senderOrCaller || 'Customer'),
        phone: typeof t.phone === 'string' ? t.phone : undefined,
        fromLocation: typeof t.fromLocation === 'string' ? t.fromLocation : undefined,
        toCity: typeof t.toCity === 'string' ? t.toCity : undefined,
        pincode: typeof t.pincode === 'string' ? t.pincode : undefined,
        packages: typeof t.packages === 'number' ? t.packages : undefined,
        weightKg: typeof t.weightKg === 'number' ? t.weightKg : undefined,
        category: typeof t.category === 'string' ? t.category : undefined,
        note: typeof t.note === 'string' ? t.note : undefined,
        status: String(t.status || 'open'),
      });
    });
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      handleFirestoreError(
        err,
        OperationType.LIST,
        `transportCenters/${cleanId}/publicTickets`
      );
    }
  }

  try {
    const bq = query(
      collection(db, 'transportCenters', cleanId, 'staffBookings'),
      where('status', '==', 'open'),
      limit(40)
    );
    const bSnaps = await getDocs(bq);
    bSnaps.forEach((docSnap) => {
      const b = docSnap.data();
      pendingStaffBookings.push({
        bookingId: String(b.bookingId || docSnap.id),
        centerId: String(b.centerId || cleanId),
        ownerUid: String(b.ownerUid || ''),
        staffId: String(b.staffId || ''),
        staffUid: String(b.staffUid || ''),
        staffName: String(b.staffName || 'Field Staff'),
        docNo: String(b.docNo || docSnap.id),
        serviceKind:
          b.serviceKind === 'Express Cargo' || b.serviceKind === 'Truck Bilty (LR)'
            ? b.serviceKind
            : 'Courier Parcel',
        partnerNetwork: typeof b.partnerNetwork === 'string' ? b.partnerNetwork : undefined,
        fromCenter: String(b.fromCenter || 'Field Pickup'),
        toCenter: String(b.toCenter || 'Destination'),
        pincode: typeof b.pincode === 'string' ? b.pincode : undefined,
        consignorName: typeof b.consignorName === 'string' ? b.consignorName : undefined,
        consigneeName: String(b.consigneeName || 'Consignee'),
        consigneePhone: typeof b.consigneePhone === 'string' ? b.consigneePhone : undefined,
        packages: Number(b.packages) || 1,
        weightKg: Number(b.weightKg) || 1,
        freightAmount: Number(b.freightAmount) || 0,
        paymentMode:
          b.paymentMode === 'To-Pay' || b.paymentMode === 'Account' ? b.paymentMode : 'Paid',
        paymentCollected: Boolean(b.paymentCollected),
        cashChannel:
          b.cashChannel === 'UPI' || b.cashChannel === 'Bank' ? b.cashChannel : 'Cash',
        ewayBillNo: typeof b.ewayBillNo === 'string' ? b.ewayBillNo : undefined,
        officeContactPhone:
          typeof b.officeContactPhone === 'string' ? b.officeContactPhone : undefined,
        parcelPhoto: clampPhotoDataUrl(b.parcelPhoto, 65000),
        billPhoto: clampPhotoDataUrl(b.billPhoto, 65000),
        bookingSignature: clampPhotoDataUrl(b.bookingSignature, 65000),
        bookingSignerName:
          typeof b.bookingSignerName === 'string' ? b.bookingSignerName : undefined,
        bookingSignerPost:
          typeof b.bookingSignerPost === 'string' ? b.bookingSignerPost : undefined,
        status: b.status === 'synced' ? 'synced' : 'open',
        bookingDate: String(b.bookingDate || todayIso()),
        bookingTime: String(b.bookingTime || ''),
      });
    });
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      handleFirestoreError(
        err,
        OperationType.LIST,
        `transportCenters/${cleanId}/staffBookings`
      );
    }
  }

  return { pendingPublicTickets, pendingStaffBookings };
}

export async function markPublicTicketResolved(
  centerId: string,
  ticketId: string
): Promise<void> {
  const cleanId = sanitizeFirestoreId(centerId, '');
  const cleanTicketId = sanitizeFirestoreId(ticketId, '');
  if (!cleanId || !cleanTicketId) return;
  try {
    await updateDoc(
      doc(db, 'transportCenters', cleanId, 'publicTickets', cleanTicketId),
      { status: 'resolved', updatedAt: serverTimestamp() }
    );
  } catch {
    // ignore offline
  }
}

export async function markStaffFieldBookingSynced(
  centerId: string,
  bookingId: string
): Promise<void> {
  const cleanId = sanitizeFirestoreId(centerId, '');
  const cleanBookingId = sanitizeFirestoreId(bookingId, '');
  if (!cleanId || !cleanBookingId) return;
  try {
    await updateDoc(
      doc(db, 'transportCenters', cleanId, 'staffBookings', cleanBookingId),
      { status: 'synced', updatedAt: serverTimestamp() }
    );
  } catch {
    // ignore offline
  }
}

export async function submitStaffFieldBooking(
  user: User,
  params: {
    centerId: string;
    ownerUid: string;
    staffId: string;
    staffName: string;
    companyName: string;
    cashChannel: 'Cash' | 'UPI' | 'Bank';
    consignment: TransportConsignment;
    queryContact: { label: string; phone: string; hasPhone: boolean };
  }
): Promise<StaffFieldBookingRecord | null> {
  if (!canWriteTransportCloud(user)) return null;
  const cleanCenterId = sanitizeFirestoreId(params.centerId, '');
  const cleanStaffId = sanitizeFirestoreId(params.staffId, '');
  const cleanOwnerUid = sanitizeFirestoreId(params.ownerUid, '');
  const docId = normalizeTrackingDocId(params.consignment.docNo);
  if (cleanCenterId.length < 3 || !cleanStaffId || !cleanOwnerUid || docId.length < 4) {
    return null;
  }

  const bookingId = sanitizeFirestoreId(
    `sb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    `sb_${Date.now()}`
  );
  const serviceKind: StaffFieldBookingRecord['serviceKind'] =
    params.consignment.serviceKind === 'Express Cargo' ||
    params.consignment.serviceKind === 'Truck Bilty (LR)'
      ? params.consignment.serviceKind
      : 'Courier Parcel';

  const record: StaffFieldBookingRecord = {
    bookingId,
    centerId: cleanCenterId,
    ownerUid: cleanOwnerUid,
    staffId: cleanStaffId,
    staffUid: user.uid,
    staffName: clampStr(params.staffName, 100, 'Staff'),
    docNo: docId,
    serviceKind,
    partnerNetwork: params.consignment.partnerNetwork
      ? clampStr(params.consignment.partnerNetwork, 80)
      : undefined,
    fromCenter: clampStr(params.consignment.fromCenter, 120, 'Field Pickup'),
    toCenter: clampStr(params.consignment.toCenter, 120, 'Destination'),
    pincode: params.consignment.pincode
      ? clampStr(params.consignment.pincode, 20)
      : undefined,
    consignorName: params.consignment.consignorName
      ? clampStr(params.consignment.consignorName, 100)
      : undefined,
    consigneeName: clampStr(params.consignment.consigneeName, 100, 'Consignee'),
    consigneePhone: params.consignment.consigneePhone
      ? clampStr(params.consignment.consigneePhone, 30)
      : undefined,
    packages: Math.max(1, Math.min(100000, Number(params.consignment.packages) || 1)),
    weightKg: Math.max(0.1, Math.min(1000000, Number(params.consignment.weightKg) || 1)),
    freightAmount: Math.max(0, Math.min(100000000, Number(params.consignment.freightAmount) || 0)),
    paymentMode: params.consignment.paymentMode,
    paymentCollected: Boolean(params.consignment.paymentCollected),
    cashChannel: params.cashChannel,
    ewayBillNo: params.consignment.ewayBillNo
      ? clampStr(params.consignment.ewayBillNo, 64)
      : undefined,
    officeContactPhone: params.consignment.officeContactPhone
      ? clampStr(params.consignment.officeContactPhone, 40)
      : undefined,
    parcelPhoto: clampPhotoDataUrl(params.consignment.parcelPhoto, 62000),
    billPhoto: clampPhotoDataUrl(params.consignment.billPhoto, 62000),
    bookingSignature: clampPhotoDataUrl(params.consignment.bookingSignature, 62000),
    bookingSignerName: params.consignment.bookingSignerName
      ? clampStr(params.consignment.bookingSignerName, 80)
      : undefined,
    bookingSignerPost: params.consignment.bookingSignerPost
      ? clampStr(params.consignment.bookingSignerPost, 60)
      : undefined,
    status: 'open',
    bookingDate: clampStr(params.consignment.bookingDate, 20, todayIso()),
    bookingTime: clampStr(params.consignment.bookingTime, 20, ''),
  };

  const bookingPayload: Record<string, unknown> = {
    bookingId: record.bookingId,
    centerId: record.centerId,
    ownerUid: record.ownerUid,
    staffId: record.staffId,
    staffUid: record.staffUid,
    staffName: record.staffName,
    docNo: record.docNo,
    serviceKind: record.serviceKind,
    fromCenter: record.fromCenter,
    toCenter: record.toCenter,
    consigneeName: record.consigneeName,
    packages: record.packages,
    weightKg: record.weightKg,
    freightAmount: record.freightAmount,
    paymentMode: record.paymentMode,
    paymentCollected: record.paymentCollected,
    cashChannel: record.cashChannel,
    status: 'open',
    bookingDate: record.bookingDate,
    bookingTime: record.bookingTime,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (record.partnerNetwork) bookingPayload.partnerNetwork = record.partnerNetwork;
  if (record.pincode) bookingPayload.pincode = record.pincode;
  if (record.consignorName) bookingPayload.consignorName = record.consignorName;
  if (record.consigneePhone) bookingPayload.consigneePhone = record.consigneePhone;
  if (record.ewayBillNo) bookingPayload.ewayBillNo = record.ewayBillNo;
  if (record.officeContactPhone) bookingPayload.officeContactPhone = record.officeContactPhone;
  if (record.parcelPhoto) bookingPayload.parcelPhoto = record.parcelPhoto;
  if (record.billPhoto) bookingPayload.billPhoto = record.billPhoto;
  if (record.bookingSignature) bookingPayload.bookingSignature = record.bookingSignature;
  if (record.bookingSignerName) bookingPayload.bookingSignerName = record.bookingSignerName;
  if (record.bookingSignerPost) bookingPayload.bookingSignerPost = record.bookingSignerPost;

  const bookingPath = `transportCenters/${cleanCenterId}/staffBookings/${bookingId}`;
  try {
    await setDoc(
      doc(db, 'transportCenters', cleanCenterId, 'staffBookings', bookingId),
      bookingPayload
    );
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      handleFirestoreError(err, OperationType.CREATE, bookingPath);
    }
    return null;
  }

  // Also publish sanitized public tracking node immediately so customer can track exact AWB right away
  const trackingPath = `transportTracking/${docId}`;
  const trackingRef = doc(db, 'transportTracking', docId);
  try {
    const existingSnap = await getDoc(trackingRef);
    if (!existingSnap.exists()) {
      const trackPayload: Record<string, unknown> = {
        docNo: docId,
        centerId: cleanCenterId,
        ownerUid: cleanOwnerUid,
        bookedByStaffId: cleanStaffId,
        companyName: clampStr(params.companyName, 120, 'Courier Service'),
        serviceKind: record.serviceKind,
        fromCenter: record.fromCenter,
        toCenter: record.toCenter,
        packages: record.packages,
        weightKg: record.weightKg,
        status: 'booked',
        currentLocation: clampStr(params.consignment.currentLocation, 160, record.fromCenter),
        bookingDate: record.bookingDate,
        bookingTime: record.bookingTime,
        trackingHistory: sanitizeTrackingHistory(params.consignment.trackingHistory),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (record.partnerNetwork) trackPayload.partnerNetwork = record.partnerNetwork;
      if (record.pincode) trackPayload.pincode = record.pincode;
      if (params.queryContact.label) {
        trackPayload.queryContactLabel = clampStr(params.queryContact.label, 140);
      }
      if (params.queryContact.hasPhone && params.queryContact.phone) {
        trackPayload.queryContactPhone = clampStr(params.queryContact.phone, 40);
      }
      await setDoc(trackingRef, trackPayload);
    }
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      handleFirestoreError(err, OperationType.CREATE, trackingPath);
    }
  }

  return record;
}

export async function fetchOwnStaffFieldBookings(
  user: User,
  centerId: string
): Promise<StaffFieldBookingRecord[]> {
  const cleanId = sanitizeFirestoreId(centerId, '');
  if (!canWriteTransportCloud(user) || cleanId.length < 3) return [];
  const path = `transportCenters/${cleanId}/staffBookings`;
  try {
    const q = query(
      collection(db, 'transportCenters', cleanId, 'staffBookings'),
      where('staffUid', '==', user.uid),
      limit(40)
    );
    const snap = await getDocs(q);
    const list: StaffFieldBookingRecord[] = [];
    snap.forEach((docSnap) => {
      const b = docSnap.data();
      list.push({
        bookingId: String(b.bookingId || docSnap.id),
        centerId: String(b.centerId || cleanId),
        ownerUid: String(b.ownerUid || ''),
        staffId: String(b.staffId || ''),
        staffUid: String(b.staffUid || user.uid),
        staffName: String(b.staffName || 'Field Staff'),
        docNo: String(b.docNo || docSnap.id),
        serviceKind:
          b.serviceKind === 'Express Cargo' || b.serviceKind === 'Truck Bilty (LR)'
            ? b.serviceKind
            : 'Courier Parcel',
        partnerNetwork: typeof b.partnerNetwork === 'string' ? b.partnerNetwork : undefined,
        fromCenter: String(b.fromCenter || 'Field Pickup'),
        toCenter: String(b.toCenter || 'Destination'),
        pincode: typeof b.pincode === 'string' ? b.pincode : undefined,
        consignorName: typeof b.consignorName === 'string' ? b.consignorName : undefined,
        consigneeName: String(b.consigneeName || 'Consignee'),
        consigneePhone: typeof b.consigneePhone === 'string' ? b.consigneePhone : undefined,
        packages: Number(b.packages) || 1,
        weightKg: Number(b.weightKg) || 1,
        freightAmount: Number(b.freightAmount) || 0,
        paymentMode:
          b.paymentMode === 'To-Pay' || b.paymentMode === 'Account' ? b.paymentMode : 'Paid',
        paymentCollected: Boolean(b.paymentCollected),
        cashChannel:
          b.cashChannel === 'UPI' || b.cashChannel === 'Bank' ? b.cashChannel : 'Cash',
        ewayBillNo: typeof b.ewayBillNo === 'string' ? b.ewayBillNo : undefined,
        officeContactPhone:
          typeof b.officeContactPhone === 'string' ? b.officeContactPhone : undefined,
        parcelPhoto: clampPhotoDataUrl(b.parcelPhoto, 65000),
        billPhoto: clampPhotoDataUrl(b.billPhoto, 65000),
        bookingSignature: clampPhotoDataUrl(b.bookingSignature, 65000),
        bookingSignerName:
          typeof b.bookingSignerName === 'string' ? b.bookingSignerName : undefined,
        bookingSignerPost:
          typeof b.bookingSignerPost === 'string' ? b.bookingSignerPost : undefined,
        status: b.status === 'synced' ? 'synced' : 'open',
        bookingDate: String(b.bookingDate || ''),
        bookingTime: String(b.bookingTime || ''),
      });
    });
    return list;
  } catch (err) {
    if (isOfflineFirestoreError(err)) return [];
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchStaffSelfTransportRecord(
  user: User,
  centerId: string
): Promise<{
  ownerUid: string;
  staffMember: TransportStaffMember;
  ownLedger: TransportLedgerEntry[];
} | null> {
  const cleanId = sanitizeFirestoreId(centerId, '');
  if (!canWriteTransportCloud(user) || cleanId.length < 3) return null;
  const path = `transportCenters/${cleanId}/staffPrivate`;
  try {
    const q = query(
      collection(db, 'transportCenters', cleanId, 'staffPrivate'),
      where('linkedUid', '==', user.uid),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0].data();
    const staffMember: TransportStaffMember = {
      id: String(d.staffId || snap.docs[0].id),
      name: String(d.name || 'Staff'),
      phone: String(d.phone || ''),
      post: String(d.post || 'Staff'),
      vehicleOrRoute: String(d.vehicleOrRoute || ''),
      salaryType: d.salaryType === 'daily' ? 'daily' : 'monthly',
      monthlySalary: Number(d.monthlySalary) || 0,
      dailyRate: Number(d.dailyRate) || 0,
      attendance: (d.attendance && typeof d.attendance === 'object'
        ? d.attendance
        : {}) as Record<string, 'P' | 'H' | 'A' | 'L'>,
      tripTaTotal: Number(d.tripTaTotal) || 0,
      advanceTotal: Number(d.advanceTotal) || 0,
      paidTotal: Number(d.paidTotal) || 0,
      linkedUid: user.uid,
    };
    const ownLedger = Array.isArray(d.ownLedger)
      ? (d.ownLedger as TransportLedgerEntry[])
      : [];
    return { ownerUid: String(d.ownerUid || ''), staffMember, ownLedger };
  } catch (err) {
    if (isOfflineFirestoreError(err)) return null;
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

