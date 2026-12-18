import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
  isOfflineFirestoreError,
} from '../firebase';
import {
  Account,
  BusinessSetupProfile,
  DayEntry,
  DayLockInfo,
  ManagerPermissions,
  MoneyEntry,
  PersonalStaffAccountDoc,
  SalaryRule,
  ShopDoc,
  ShopMemberDoc,
  ShopRequestDoc,
  ShopRequestType,
  ShopRequestedStatusCode,
  ShopRole,
  ShopShareDoc,
  StaffDirectoryCard,
  Story,
  UserAccountType,
  UserShopSummary,
} from '../types';
import { DEFAULT_SHOP_CLOSE_TIME, isValidHHMM } from './dataLock';
import {
  DEFAULT_26_SALARY_RULE,
  DEFAULT_MANAGER_PERMISSIONS,
  applySalaryRuleToSalMap,
  expandDateRange,
  isValidMobileNumber,
  normalizeMobileNumber,
  sanitizeSalaryRule,
} from './hazri';

function serializeSalaryRuleForFirestore(rule: SalaryRule): SalaryRule {
  const clean = sanitizeSalaryRule(rule, DEFAULT_26_SALARY_RULE);
  const out: SalaryRule = { basis: clean.basis };
  if (
    typeof clean.customDays === 'number' &&
    clean.customDays >= 1 &&
    clean.customDays <= 31
  ) {
    out.customDays = Math.round(clean.customDays);
  }
  if (
    typeof clean.customDailyRate === 'number' &&
    clean.customDailyRate > 0 &&
    clean.customDailyRate <= 1000000
  ) {
    out.customDailyRate = Math.round(clean.customDailyRate);
  }
  if (typeof clean.sundayPaid === 'boolean') {
    out.sundayPaid = clean.sundayPaid;
  }
  if (typeof clean.holidayPaid === 'boolean') {
    out.holidayPaid = clean.holidayPaid;
  }
  if (typeof clean.deductAbsentOnly === 'boolean') {
    out.deductAbsentOnly = clean.deductAbsentOnly;
  }
  return out;
}

function makeRandomCode(len = 8): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => chars[b % chars.length])
    .join('');
}

function sanitizeId(raw: string, fallback: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  return clean || fallback;
}

function clampStr(raw: string | undefined, max: number): string {
  return (raw || '').trim().slice(0, max);
}

function sanitizeStoriesForFirestore(stories: Story[] | undefined): Story[] {
  if (!Array.isArray(stories)) return [];
  const now = Date.now();
  return stories
    .filter((s) => now - s.ts < 86400000)
    .slice(-8)
    .map((s) => ({
      id: String(s.id || `s${Date.now()}`).slice(0, 64),
      type: s.type || 'text',
      txt: (s.txt || '').slice(0, 500),
      bg: (s.bg || '#111827').slice(0, 120),
      img: s.img && s.img.length <= 60000 ? s.img : '',
      duration: typeof s.duration === 'number' ? s.duration : 6,
      fontStyle: s.fontStyle || 'sans',
      sticker: (s.sticker || '').slice(0, 60),
      reactions: s.reactions || {},
      views: typeof s.views === 'number' ? s.views : 0,
      ts: Number(s.ts) || now,
    }));
}

function handleSnapshotError(
  err: unknown,
  op: OperationType,
  path: string
): void {
  if (isOfflineFirestoreError(err)) {
    return;
  }
  handleFirestoreError(err, op, path);
}

export async function ensureUserDoc(user: User): Promise<{
  activeShopId: string;
  shopIds: string[];
  userType?: UserAccountType;
  phone?: string;
  businessProfile?: BusinessSetupProfile | null;
}> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  let snap;
  try {
    snap = await getDoc(ref);
  } catch (err) {
    if (isOfflineFirestoreError(err)) {
      try {
        snap = await getDocFromCache(ref);
      } catch {
        // Not in local cache yet; retry once if browser reports online
        if (typeof navigator === 'undefined' || navigator.onLine) {
          await new Promise((resolve) => setTimeout(resolve, 650));
          try {
            snap = await getDoc(ref);
          } catch (retryErr) {
            if (isOfflineFirestoreError(retryErr)) {
              return { activeShopId: '', shopIds: [] };
            }
            handleFirestoreError(retryErr, OperationType.GET, path);
          }
        } else {
          return { activeShopId: '', shopIds: [] };
        }
      }
    } else {
      handleFirestoreError(err, OperationType.GET, path);
    }
  }

  if (snap.exists()) {
    const data = snap.data();
    const rawType = data.userType;
    const userType: UserAccountType | undefined =
      rawType === 'shopkeeper' || rawType === 'staff' ? rawType : undefined;
    const rawBiz = data.businessProfile;
    const businessProfile: BusinessSetupProfile | null =
      rawBiz &&
      typeof rawBiz === 'object' &&
      typeof (rawBiz as BusinessSetupProfile).businessTypeId === 'string'
        ? (rawBiz as BusinessSetupProfile)
        : null;
    return {
      activeShopId: String(data.activeShopId || ''),
      shopIds: Array.isArray(data.shopIds)
        ? data.shopIds.map((x) => String(x)).filter(Boolean)
        : [],
      userType,
      phone: typeof data.phone === 'string' ? data.phone : '',
      businessProfile,
    };
  }

  try {
    await setDoc(ref, {
      uid: user.uid,
      email: clampStr(user.email || 'user@example.com', 200),
      displayName: clampStr(user.displayName || user.email || 'User', 100) || 'User',
      photoUrl: clampStr(user.photoURL || '', 1000),
      activeShopId: '',
      shopIds: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { activeShopId: '', shopIds: [], businessProfile: null };
  } catch (err) {
    if (isOfflineFirestoreError(err)) {
      return { activeShopId: '', shopIds: [], businessProfile: null };
    }
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveUserBusinessProfile(
  user: User,
  profile: BusinessSetupProfile
): Promise<void> {
  const ref = doc(db, 'users', user.uid);
  const cleanProfile = JSON.parse(JSON.stringify(profile)) as BusinessSetupProfile;
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: clampStr(user.email || 'user@example.com', 200),
        displayName: clampStr(user.displayName || user.email || 'User', 100) || 'User',
        photoUrl: clampStr(user.photoURL || '', 1000),
        activeShopId: '',
        shopIds: [],
        userType: 'shopkeeper',
        businessProfile: cleanProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }
    await updateDoc(ref, {
      businessProfile: cleanProfile,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isOfflineFirestoreError(err)) {
      return;
    }
    console.warn('Could not sync businessProfile to cloud user doc:', err);
  }
}

export async function saveUserAccountCategory(
  user: User,
  userType: UserAccountType,
  phone = ''
): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const cleanPhone = normalizeMobileNumber(phone);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: clampStr(user.email || 'user@example.com', 200),
        displayName: clampStr(user.displayName || user.email || 'User', 100) || 'User',
        photoUrl: clampStr(user.photoURL || '', 1000),
        activeShopId: '',
        shopIds: [],
        userType,
        ...(cleanPhone ? { phone: cleanPhone } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }
    await updateDoc(ref, {
      userType,
      ...(cleanPhone ? { phone: cleanPhone } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

async function addShopIdToUserDoc(user: User, shopId: string): Promise<void> {
  const userRef = doc(db, 'users', user.uid);
  const userSnap = await getDoc(userRef);
  const existingIds: string[] =
    userSnap.exists() && Array.isArray(userSnap.data().shopIds)
      ? userSnap.data().shopIds.map((x: unknown) => String(x)).filter(Boolean)
      : [];
  const nextShopIds = Array.from(new Set([shopId, ...existingIds])).slice(0, 30);
  await updateDoc(userRef, {
    activeShopId: shopId,
    shopIds: nextShopIds,
    updatedAt: serverTimestamp(),
  });
}

export async function loadUserShops(
  user: User,
  savedShopIds: string[] = []
): Promise<UserShopSummary[]> {
  const byId = new Map<string, UserShopSummary>();

  const fetchOwnedAndManaged = () =>
    Promise.all([
      getDocs(
        query(collection(db, 'shops'), where('ownerUid', '==', user.uid))
      ),
      getDocs(
        query(
          collection(db, 'shops'),
          where('managerUids', 'array-contains', user.uid)
        )
      ),
    ]);

  try {
    let ownedSnap;
    let managedSnap;
    try {
      [ownedSnap, managedSnap] = await fetchOwnedAndManaged();
    } catch (firstErr) {
      if (
        isOfflineFirestoreError(firstErr) &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        await new Promise((resolve) => setTimeout(resolve, 550));
        [ownedSnap, managedSnap] = await fetchOwnedAndManaged();
      } else {
        throw firstErr;
      }
    }

    const addFromShopDoc = (sd: Record<string, unknown>, role: ShopRole) => {
      const shopId = String(sd.shopId || '');
      if (!shopId || byId.has(shopId)) return;
      byId.set(shopId, {
        shop: {
          shopId,
          name: String(sd.name || 'Shop'),
          ownerUid: String(sd.ownerUid || ''),
          ownerEmail: String(sd.ownerEmail || ''),
          ownerPhone: sd.ownerPhone ? String(sd.ownerPhone) : '',
          joinCode: String(sd.joinCode || ''),
          managerUids: Array.isArray(sd.managerUids)
            ? sd.managerUids.map((x) => String(x))
            : [],
          shopCloseTime:
            typeof sd.shopCloseTime === 'string' && isValidHHMM(sd.shopCloseTime)
              ? sd.shopCloseTime
              : DEFAULT_SHOP_CLOSE_TIME,
          lockStartDate:
            typeof sd.lockStartDate === 'string' ? sd.lockStartDate : undefined,
          lockedDates:
            sd.lockedDates && typeof sd.lockedDates === 'object'
              ? (sd.lockedDates as Record<string, DayLockInfo>)
              : {},
          businessProfile:
            sd.businessProfile && typeof sd.businessProfile === 'object'
              ? (sd.businessProfile as BusinessSetupProfile)
              : undefined,
          defaultSalaryRule:
            sd.defaultSalaryRule && typeof sd.defaultSalaryRule === 'object'
              ? sanitizeSalaryRule(sd.defaultSalaryRule, DEFAULT_26_SALARY_RULE)
              : undefined,
        },
        role,
      });
    };

    ownedSnap.forEach((d) => addFromShopDoc(d.data(), 'owner'));
    managedSnap.forEach((d) => addFromShopDoc(d.data(), 'manager'));
  } catch (err) {
    if (isOfflineFirestoreError(err)) {
      return [];
    }
    handleFirestoreError(err, OperationType.LIST, 'shops');
  }

  for (const sid of savedShopIds) {
    if (!sid || byId.has(sid)) continue;
    try {
      const ctx = await loadActiveShopContext(user, sid);
      if (ctx) {
        byId.set(sid, {
          shop: ctx.shop,
          role: ctx.member.role,
          staffId: ctx.member.staffId,
        });
      }
    } catch {
      // Ignore deleted or revoked shops in saved history
    }
  }

  const list = Array.from(byId.values()).sort((a, b) =>
    b.shop.shopId.localeCompare(a.shop.shopId)
  );

  // Backfill any newly discovered owned/managed shops into users/{uid}.shopIds
  const discoveredIds = list.map((item) => item.shop.shopId).slice(0, 30);
  if (
    discoveredIds.some((id) => !savedShopIds.includes(id))
  ) {
    const mergedIds = Array.from(
      new Set([...discoveredIds, ...savedShopIds])
    ).slice(0, 30);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        shopIds: mergedIds,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal backfill
    }
  }

  return list;
}

export async function switchActiveShop(
  user: User,
  shopId: string
): Promise<{ shop: ShopDoc; member: ShopMemberDoc } | null> {
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      activeShopId: shopId,
      updatedAt: serverTimestamp(),
    });
    if (!shopId) return null;
    return await loadActiveShopContext(user, shopId);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
  }
}

export async function loadActiveShopContext(
  user: User,
  shopId: string
): Promise<{
  shop: ShopDoc;
  member: ShopMemberDoc;
} | null> {
  if (!shopId) return null;
  const memberRef = doc(db, 'shops', shopId, 'members', user.uid);
  const shopRef = doc(db, 'shops', shopId);

  const readPair = async (fromCache = false) => {
    const reader = fromCache ? getDocFromCache : getDoc;
    const memberSnap = await reader(memberRef);
    if (!memberSnap.exists()) return null;
    const shopSnap = await reader(shopRef);
    if (!shopSnap.exists()) return null;
    return { memberSnap, shopSnap };
  };

  try {
    let pair;
    try {
      pair = await readPair(false);
    } catch (firstErr) {
      if (isOfflineFirestoreError(firstErr)) {
        try {
          pair = await readPair(true);
        } catch {
          if (typeof navigator === 'undefined' || navigator.onLine) {
            await new Promise((resolve) => setTimeout(resolve, 550));
            try {
              pair = await readPair(false);
            } catch (retryErr) {
              if (isOfflineFirestoreError(retryErr)) return null;
              throw retryErr;
            }
          } else {
            return null;
          }
        }
      } else {
        throw firstErr;
      }
    }

    if (!pair) return null;
    const sd = pair.shopSnap.data();
    const md = pair.memberSnap.data();
    return {
      shop: {
        shopId: String(sd.shopId),
        name: String(sd.name),
        ownerUid: String(sd.ownerUid),
        ownerEmail: String(sd.ownerEmail),
        ownerPhone: sd.ownerPhone ? String(sd.ownerPhone) : '',
        joinCode: String(sd.joinCode),
        managerUids: Array.isArray(sd.managerUids) ? sd.managerUids : [],
        shopCloseTime:
          typeof sd.shopCloseTime === 'string' && isValidHHMM(sd.shopCloseTime)
            ? sd.shopCloseTime
            : DEFAULT_SHOP_CLOSE_TIME,
        lockStartDate:
          typeof sd.lockStartDate === 'string' ? sd.lockStartDate : undefined,
        lockedDates:
          sd.lockedDates && typeof sd.lockedDates === 'object'
            ? (sd.lockedDates as Record<string, DayLockInfo>)
            : {},
        businessProfile:
          sd.businessProfile && typeof sd.businessProfile === 'object'
            ? (sd.businessProfile as BusinessSetupProfile)
            : undefined,
        defaultSalaryRule:
          sd.defaultSalaryRule && typeof sd.defaultSalaryRule === 'object'
            ? sanitizeSalaryRule(sd.defaultSalaryRule, DEFAULT_26_SALARY_RULE)
            : undefined,
      },
      member: {
        uid: String(md.uid),
        shopId: String(md.shopId),
        ownerUid: String(md.ownerUid),
        email: String(md.email),
        displayName: String(md.displayName),
        phone: md.phone ? String(md.phone) : '',
        role: (md.role as ShopRole) || 'staff',
        staffId: md.staffId ? String(md.staffId) : '',
        permissions: md.permissions
          ? (md.permissions as ManagerPermissions)
          : undefined,
      },
    };
  } catch (err) {
    if (isOfflineFirestoreError(err)) {
      return null;
    }
    handleFirestoreError(err, OperationType.GET, `shops/${shopId}`);
  }
}

export async function updateShopBusinessProfile(
  shopId: string,
  profile: BusinessSetupProfile
): Promise<void> {
  if (!shopId) return;
  try {
    const cleanProfile = JSON.parse(
      JSON.stringify({ ...profile, cloudShopId: shopId, updatedAt: Date.now() })
    ) as BusinessSetupProfile;
    await updateDoc(doc(db, 'shops', shopId), {
      businessProfile: cleanProfile,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal sync error (offline or transient)
  }
}

export async function updateShopDefaultSalaryRule(
  shopId: string,
  rule: SalaryRule
): Promise<SalaryRule> {
  const clean = serializeSalaryRuleForFirestore(rule);
  if (!shopId) return clean;
  try {
    await updateDoc(doc(db, 'shops', shopId), {
      defaultSalaryRule: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (!isOfflineFirestoreError(err)) {
      handleFirestoreError(err, OperationType.UPDATE, `shops/${shopId}`);
    }
  }
  return clean;
}

export async function createShopWorkspace(
  user: User,
  shopName: string,
  localAccounts: Account[],
  ownerPhone = '',
  options?: {
    allowEmptyPhone?: boolean;
    businessProfile?: BusinessSetupProfile;
    defaultSalaryRule?: SalaryRule;
  }
): Promise<{ shop: ShopDoc; member: ShopMemberDoc }> {
  const cleanOwnerPhone = normalizeMobileNumber(
    ownerPhone || localAccounts[0]?.ph || ''
  );
  if (!options?.allowEmptyPhone && !isValidMobileNumber(cleanOwnerPhone)) {
    throw new Error(
      'Owner 10-digit mobile number is required to create a shop and add staff.'
    );
  }

  const shopId = `shop_${Date.now()}_${makeRandomCode(6).toLowerCase()}`;
  const joinCode = `SHOP-${makeRandomCode(8)}`;
  const ownerEmail = clampStr(user.email || 'user@example.com', 200);
  const ownerName = clampStr(user.displayName || 'Shop Owner', 100) || 'Shop Owner';
  const cleanDefaultSalaryRule = serializeSalaryRuleForFirestore(
    options?.defaultSalaryRule || DEFAULT_26_SALARY_RULE
  );
  const cleanShopBizProfile = options?.businessProfile
    ? (JSON.parse(
        JSON.stringify({
          ...options.businessProfile,
          businessDisplayName:
            clampStr(shopName, 100) ||
            options.businessProfile.businessDisplayName ||
            'My Shop',
          cloudShopId: shopId,
          updatedAt: Date.now(),
        })
      ) as BusinessSetupProfile)
    : undefined;

  try {
    const todayIso = new Date().toISOString().slice(0, 10);
    // 1. Create Shop doc (ownerPhone stored strictly on member-scoped shops/{shopId}, NEVER on shopInvites)
    await setDoc(doc(db, 'shops', shopId), {
      shopId,
      name: clampStr(shopName, 100) || 'My Shop',
      ownerUid: user.uid,
      ownerEmail,
      ownerPhone: cleanOwnerPhone,
      joinCode,
      managerUids: [],
      shopCloseTime: DEFAULT_SHOP_CLOSE_TIME,
      lockStartDate: todayIso,
      lockedDates: {},
      defaultSalaryRule: cleanDefaultSalaryRule,
      ...(cleanShopBizProfile ? { businessProfile: cleanShopBizProfile } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 2. Create secret invite doc (Zero PII)
    await setDoc(doc(db, 'shopInvites', joinCode), {
      joinCode,
      shopId,
      shopName: clampStr(shopName, 100) || 'My Shop',
      ownerUid: user.uid,
      createdAt: serverTimestamp(),
    });

    // 3. Create Owner membership
    const ownerStaffId = sanitizeId(localAccounts[0]?.id || 'a1', 'a1');
    await setDoc(doc(db, 'shops', shopId, 'members', user.uid), {
      uid: user.uid,
      shopId,
      ownerUid: user.uid,
      email: ownerEmail,
      displayName: ownerName,
      phone: cleanOwnerPhone,
      role: 'owner',
      staffId: ownerStaffId,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 4. Sync initial accounts (owner = first, others = staff slots)
    const accountsToSeed = localAccounts.length > 0 ? localAccounts : [];
    for (let i = 0; i < accountsToSeed.length; i++) {
      const acct = accountsToSeed[i];
      const staffId = sanitizeId(acct.id, `staff_${i + 1}`);
      const isFirst = i === 0;
      const linkedUid = isFirst ? user.uid : '';
      const linkedEmail = isFirst
        ? ownerEmail.toLowerCase()
        : clampStr(acct.em, 200).toLowerCase();
      const staffPh = isFirst
        ? cleanOwnerPhone
        : normalizeMobileNumber(acct.ph) || clampStr(acct.ph, 30);

      await setDoc(doc(db, 'shops', shopId, 'directory', staffId), {
        staffId,
        shopId,
        ownerUid: user.uid,
        managerUids: [],
        linkedUid,
        name: clampStr(acct.name, 100) || 'Staff',
        ...(acct.post ? { post: clampStr(acct.post, 80) } : {}),
        photo: clampStr(acct.photo, 380000),
        emo: clampStr(acct.emo, 16),
        roleLabel: isFirst ? 'owner' : 'staff',
        followersCount: 0,
        stories: sanitizeStoriesForFirestore(acct.stories),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'shops', shopId, 'staffPrivate', staffId), {
        staffId,
        shopId,
        ownerUid: user.uid,
        managerUids: [],
        linkedUid,
        linkedEmail,
        name: clampStr(acct.name, 100) || 'Staff',
        ...(acct.post ? { post: clampStr(acct.post, 80) } : {}),
        ph: staffPh,
        em: clampStr(acct.em, 200),
        days: acct.days || {},
        selfDays: acct.selfDays || {},
        money: Array.isArray(acct.money) ? acct.money.slice(-1500) : [],
        selfMoney: Array.isArray(acct.selfMoney) ? acct.selfMoney.slice(-1500) : [],
        sal: acct.sal || {},
        selfSal: acct.selfSal || acct.sal || {},
        ...(acct.taEnabled !== undefined
          ? { taEnabled: Boolean(acct.taEnabled) }
          : {}),
        ...(acct.taAmount !== undefined
          ? {
              taAmount: Math.max(
                0,
                Math.min(1000000, Math.round(Number(acct.taAmount) || 0))
              ),
            }
          : {}),
        ...(acct.taMode === 'monthly' || acct.taMode === 'per_day'
          ? { taMode: acct.taMode }
          : {}),
        ...(acct.daEnabled !== undefined
          ? { daEnabled: Boolean(acct.daEnabled) }
          : {}),
        ...(acct.daPercent !== undefined
          ? {
              daPercent: Math.max(
                0,
                Math.min(200, Number(acct.daPercent) || 0)
              ),
            }
          : {}),
        ...(acct.commissionEnabled !== undefined
          ? { commissionEnabled: Boolean(acct.commissionEnabled) }
          : {}),
        ...(acct.commissionRate !== undefined
          ? {
              commissionRate: Math.max(
                0,
                Math.min(100, Number(acct.commissionRate) || 0)
              ),
            }
          : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 5. Update user's activeShopId, shopIds, userType & phone
    await addShopIdToUserDoc(user, shopId);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        userType: 'shopkeeper',
        phone: cleanOwnerPhone,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // non-fatal
    }

    return {
      shop: {
        shopId,
        name: clampStr(shopName, 100) || 'My Shop',
        ownerUid: user.uid,
        ownerEmail,
        ownerPhone: cleanOwnerPhone,
        joinCode,
        managerUids: [],
        shopCloseTime: DEFAULT_SHOP_CLOSE_TIME,
        lockStartDate: todayIso,
        lockedDates: {},
        defaultSalaryRule: cleanDefaultSalaryRule,
        ...(cleanShopBizProfile ? { businessProfile: cleanShopBizProfile } : {}),
      },
      member: {
        uid: user.uid,
        shopId,
        ownerUid: user.uid,
        email: ownerEmail,
        displayName: ownerName,
        phone: cleanOwnerPhone,
        role: 'owner',
        staffId: ownerStaffId,
      },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `shops/${shopId}`);
  }
}

export async function updateShopOwnerPhone(
  shopId: string,
  ownerUid: string,
  ownerPhone: string
): Promise<string> {
  const cleanPhone = normalizeMobileNumber(ownerPhone);
  if (!isValidMobileNumber(cleanPhone)) {
    throw new Error('Please enter a valid 10-digit mobile number.');
  }
  try {
    await updateDoc(doc(db, 'shops', shopId), {
      ownerPhone: cleanPhone,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'shops', shopId, 'members', ownerUid), {
      phone: cleanPhone,
      updatedAt: serverTimestamp(),
    });
    return cleanPhone;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `shops/${shopId}`);
  }
}

export async function joinShopByCode(
  user: User,
  rawCode: string,
  staffPhone = '',
  preferredName = ''
): Promise<{ shop: ShopDoc; member: ShopMemberDoc }> {
  const joinCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!joinCode) {
    throw new Error('Please enter a valid Shop Code.');
  }

  const normalizedPhone = normalizeMobileNumber(staffPhone);
  if (!isValidMobileNumber(normalizedPhone)) {
    throw new Error(
      'Your 10-digit mobile number is required to verify your identity and join the shop.'
    );
  }

  let inviteData: Record<string, unknown>;
  try {
    const inviteSnap = await getDoc(doc(db, 'shopInvites', joinCode));
    if (!inviteSnap.exists()) {
      throw new Error('Shop Code not found — please get the correct code from the owner.');
    }
    inviteData = inviteSnap.data();
  } catch (err) {
    if ((err as Error).message.includes('Shop Code')) throw err;
    handleFirestoreError(err, OperationType.GET, `shopInvites/${joinCode}`);
  }

  const shopId = String(inviteData.shopId);
  const ownerUid = String(inviteData.ownerUid);
  const userEmail = clampStr(user.email || 'user@example.com', 200).toLowerCase();
  const displayName =
    clampStr(preferredName || user.displayName || userEmail || 'Staff', 100) ||
    'Staff';

  try {
    const memberRef = doc(db, 'shops', shopId, 'members', user.uid);
    const existingMember = await getDoc(memberRef);

    let assignedStaffId = existingMember.exists()
      ? String(existingMember.data().staffId || '')
      : '';

    if (!existingMember.exists()) {
      await setDoc(memberRef, {
        uid: user.uid,
        shopId,
        ownerUid,
        email: userEmail,
        displayName,
        phone: normalizedPhone,
        role: 'staff',
        staffId: '',
        joinCode,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (!existingMember.data().phone) {
      await updateDoc(memberRef, {
        phone: normalizedPhone,
        updatedAt: serverTimestamp(),
      });
    }

    // 1. First try finding an unlinked pre-created staffPrivate slot matching Staff's 10-digit mobile number
    if (!assignedStaffId) {
      const phoneClaimQ = query(
        collection(db, 'shops', shopId, 'staffPrivate'),
        where('linkedUid', '==', ''),
        where('ph', '==', normalizedPhone)
      );
      const phoneSnaps = await getDocs(phoneClaimQ);
      const phoneMatch = phoneSnaps.docs[0];
      if (phoneMatch) {
        assignedStaffId = phoneMatch.id;
        await updateDoc(doc(db, 'shops', shopId, 'staffPrivate', assignedStaffId), {
          linkedUid: user.uid,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'shops', shopId, 'directory', assignedStaffId), {
          linkedUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      }
    }

    // 2. Fallback: find an unlinked pre-created staffPrivate slot matching this user's verified email
    if (!assignedStaffId && user.email && user.emailVerified) {
      const claimQ = query(
        collection(db, 'shops', shopId, 'staffPrivate'),
        where('linkedUid', '==', ''),
        where('linkedEmail', '==', userEmail)
      );
      const claimSnaps = await getDocs(claimQ);
      const match = claimSnaps.docs[0];
      if (match) {
        assignedStaffId = match.id;
        await updateDoc(doc(db, 'shops', shopId, 'staffPrivate', assignedStaffId), {
          linkedUid: user.uid,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'shops', shopId, 'directory', assignedStaffId), {
          linkedUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      }
    }

    // 3. If Owner didn't pre-create a slot yet (existing Staff joining directly), create Staff's single isolated slot with verified phone
    if (!assignedStaffId) {
      const shopSnap = await getDoc(doc(db, 'shops', shopId));
      const managerUids = Array.isArray(shopSnap.data()?.managerUids)
        ? shopSnap.data()?.managerUids
        : [];
      assignedStaffId = sanitizeId(`staff_${user.uid.slice(0, 12)}`, `s_${Date.now()}`);

      const dirSnap = await getDoc(
        doc(db, 'shops', shopId, 'directory', assignedStaffId)
      );
      if (!dirSnap.exists()) {
        await setDoc(doc(db, 'shops', shopId, 'directory', assignedStaffId), {
          staffId: assignedStaffId,
          shopId,
          ownerUid,
          managerUids,
          linkedUid: user.uid,
          name: displayName,
          photo: '',
          emo: '',
          roleLabel: 'staff',
          followersCount: 0,
          stories: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const privSnap = await getDoc(
        doc(db, 'shops', shopId, 'staffPrivate', assignedStaffId)
      );
      if (!privSnap.exists()) {
        await setDoc(doc(db, 'shops', shopId, 'staffPrivate', assignedStaffId), {
          staffId: assignedStaffId,
          shopId,
          ownerUid,
          managerUids,
          linkedUid: user.uid,
          linkedEmail: userEmail,
          name: displayName,
          ph: normalizedPhone,
          em: userEmail,
          days: {},
          selfDays: {},
          money: [],
          sal: {},
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await updateDoc(memberRef, {
      staffId: assignedStaffId,
      updatedAt: serverTimestamp(),
    });

    await addShopIdToUserDoc(user, shopId);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        phone: normalizedPhone,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // non-fatal
    }

    const ctx = await loadActiveShopContext(user, shopId);
    if (!ctx) {
      throw new Error('Unable to load shop workspace.');
    }
    return ctx;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `shops/${shopId}`);
  }
}

export async function leaveShopWorkspace(user: User): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      activeShopId: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
  }
}

export async function removeJoinedShopFromUser(
  user: User,
  shopId: string
): Promise<void> {
  const safeShopId = sanitizeId(shopId, '');
  if (!safeShopId) return;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) return;
    const data = snap.data();
    const existingIds = Array.isArray(data.shopIds)
      ? (data.shopIds as string[])
      : [];
    const nextShopIds = existingIds.filter((id) => id !== safeShopId);
    const currentActive = String(data.activeShopId || '');
    const nextActiveShopId =
      currentActive === safeShopId ? nextShopIds[0] || '' : currentActive;
    await updateDoc(userRef, {
      shopIds: nextShopIds,
      activeShopId: nextActiveShopId,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
  }
}

async function deleteDocsInChunks(
  docs: Array<{ ref: ReturnType<typeof doc> }>
): Promise<void> {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
    const chunk = docs.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    chunk.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

export async function deleteShopWorkspace(
  user: User,
  shop: ShopDoc,
  options?: { skipUserDocUpdate?: boolean }
): Promise<void> {
  if (shop.ownerUid !== user.uid) {
    throw new Error('Only the Shop Owner can delete this shop.');
  }
  const shopId = shop.shopId;
  try {
    // Delete all subcollections BEFORE deleting shops/{shopId} so isShopOwner/isShopMember rules remain satisfied
    const [dirSnap, privSnap, reqSnap, shareSnap, followSnap, memberSnap] =
      await Promise.all([
        getDocs(collection(db, 'shops', shopId, 'directory')),
        getDocs(
          query(
            collection(db, 'shops', shopId, 'staffPrivate'),
            where('ownerUid', '==', user.uid)
          )
        ),
        getDocs(
          query(
            collection(db, 'shops', shopId, 'requests'),
            where('ownerUid', '==', user.uid)
          )
        ),
        getDocs(
          query(
            collection(db, 'shops', shopId, 'shares'),
            where('ownerUid', '==', user.uid)
          )
        ),
        getDocs(
          query(
            collection(db, 'shops', shopId, 'follows'),
            where('ownerUid', '==', user.uid)
          )
        ),
        getDocs(
          query(
            collection(db, 'shops', shopId, 'members'),
            where('ownerUid', '==', user.uid)
          )
        ),
      ]);

    await deleteDocsInChunks(dirSnap.docs);
    await deleteDocsInChunks(privSnap.docs);
    await deleteDocsInChunks(reqSnap.docs);
    await deleteDocsInChunks(shareSnap.docs);
    await deleteDocsInChunks(followSnap.docs);
    await deleteDocsInChunks(memberSnap.docs);

    if (shop.joinCode) {
      try {
        await deleteDoc(doc(db, 'shopInvites', shop.joinCode));
      } catch {
        // ignore if invite doc already removed
      }
    }

    await deleteDoc(doc(db, 'shops', shopId));

    if (!options?.skipUserDocUpdate) {
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const data = userSnap.data();
        const existingIds = Array.isArray(data.shopIds)
          ? (data.shopIds as string[])
          : [];
        const nextShopIds = existingIds.filter((id) => id !== shopId);
        const currentActive = String(data.activeShopId || '');
        const nextActiveShopId =
          currentActive === shopId ? nextShopIds[0] || '' : currentActive;
        await updateDoc(userRef, {
          shopIds: nextShopIds,
          activeShopId: nextActiveShopId,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `shops/${shopId}`);
  }
}

export async function deleteShopkeeperData(user: User): Promise<void> {
  try {
    const ownedSnap = await getDocs(
      query(collection(db, 'shops'), where('ownerUid', '==', user.uid))
    );
    for (const d of ownedSnap.docs) {
      const s = d.data();
      const ownedShop: ShopDoc = {
        shopId: String(s.shopId || d.id),
        name: String(s.name || 'My Shop'),
        ownerUid: String(s.ownerUid || user.uid),
        ownerEmail: String(s.ownerEmail || user.email || ''),
        joinCode: String(s.joinCode || ''),
        managerUids: Array.isArray(s.managerUids) ? s.managerUids : [],
      };
      await deleteShopWorkspace(user, ownedShop, { skipUserDocUpdate: true });
    }

    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      await deleteDoc(userRef);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}`);
  }
}

export async function addShopStaff(
  shop: ShopDoc,
  payload: {
    name: string;
    post?: string;
    ph: string;
    em: string;
    photo: string;
    emo: string;
    initialSalaryRule?: SalaryRule;
    initialSalMap?: Record<string, number>;
    initialDays?: Record<string, DayEntry>;
    initialMoney?: MoneyEntry[];
    taEnabled?: boolean;
    taAmount?: number;
    taMode?: 'monthly' | 'per_day';
    daEnabled?: boolean;
    daPercent?: number;
    commissionEnabled?: boolean;
    commissionRate?: number;
  }
): Promise<string> {
  const cleanStaffPhone = normalizeMobileNumber(payload.ph);
  if (payload.ph.trim() && !isValidMobileNumber(cleanStaffPhone)) {
    throw new Error(
      'Please enter a valid 10-digit staff mobile number (or leave blank).'
    );
  }

  const staffId = `staff_${Date.now()}_${makeRandomCode(4).toLowerCase()}`;
  const cleanEmail = clampStr(payload.em, 200).toLowerCase();
  const cleanPost = clampStr(payload.post || '', 80);
  const resolvedSal = payload.initialSalMap
    ? payload.initialSalMap
    : payload.initialSalaryRule
      ? applySalaryRuleToSalMap({}, payload.initialSalaryRule)
      : {};
  const resolvedDays = payload.initialDays || {};
  const resolvedMoney = Array.isArray(payload.initialMoney)
    ? payload.initialMoney.slice(-1500)
    : [];
  try {
    await setDoc(doc(db, 'shops', shop.shopId, 'directory', staffId), {
      staffId,
      shopId: shop.shopId,
      ownerUid: shop.ownerUid,
      managerUids: shop.managerUids,
      linkedUid: '',
      name: clampStr(payload.name, 100) || 'Staff',
      ...(cleanPost ? { post: cleanPost } : {}),
      photo: clampStr(payload.photo, 380000),
      emo: clampStr(payload.emo, 16),
      roleLabel: 'staff',
      followersCount: 0,
      stories: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'shops', shop.shopId, 'staffPrivate', staffId), {
      staffId,
      shopId: shop.shopId,
      ownerUid: shop.ownerUid,
      managerUids: shop.managerUids,
      linkedUid: '',
      linkedEmail: cleanEmail,
      name: clampStr(payload.name, 100) || 'Staff',
      ...(cleanPost ? { post: cleanPost } : {}),
      ph: cleanStaffPhone,
      em: cleanEmail,
      days: resolvedDays,
      selfDays: {},
      money: resolvedMoney,
      selfMoney: [],
      sal: resolvedSal,
      selfSal: resolvedSal,
      ...(payload.taEnabled !== undefined
        ? { taEnabled: Boolean(payload.taEnabled) }
        : {}),
      ...(payload.taAmount !== undefined
        ? { taAmount: Math.max(0, Math.min(1000000, Math.round(Number(payload.taAmount) || 0))) }
        : {}),
      ...(payload.taMode === 'monthly' || payload.taMode === 'per_day'
        ? { taMode: payload.taMode }
        : {}),
      ...(payload.daEnabled !== undefined
        ? { daEnabled: Boolean(payload.daEnabled) }
        : {}),
      ...(payload.daPercent !== undefined
        ? { daPercent: Math.max(0, Math.min(200, Number(payload.daPercent) || 0)) }
        : {}),
      ...(payload.commissionEnabled !== undefined
        ? { commissionEnabled: Boolean(payload.commissionEnabled) }
        : {}),
      ...(payload.commissionRate !== undefined
        ? {
            commissionRate: Math.max(
              0,
              Math.min(100, Number(payload.commissionRate) || 0)
            ),
          }
        : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return staffId;
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `shops/${shop.shopId}/staffPrivate/${staffId}`
    );
  }
}

export async function deleteShopStaff(
  shopId: string,
  staffId: string,
  options?: {
    linkedUid?: string;
    ownerUid?: string;
    isOwner?: boolean;
    managerUids?: string[];
  }
): Promise<void> {
  try {
    const ops: Array<Promise<unknown>> = [
      deleteDoc(doc(db, 'shops', shopId, 'directory', staffId)),
      deleteDoc(doc(db, 'shops', shopId, 'staffPrivate', staffId)),
    ];
    if (
      options?.isOwner &&
      options.linkedUid &&
      options.linkedUid !== options.ownerUid
    ) {
      ops.push(
        deleteDoc(doc(db, 'shops', shopId, 'members', options.linkedUid))
      );
      if (
        Array.isArray(options.managerUids) &&
        options.managerUids.includes(options.linkedUid)
      ) {
        const nextManagers = options.managerUids.filter(
          (uid) => uid !== options.linkedUid
        );
        ops.push(
          updateDoc(doc(db, 'shops', shopId), {
            managerUids: nextManagers,
            updatedAt: serverTimestamp(),
          })
        );
      }
    }
    await Promise.all(ops);
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.DELETE,
      `shops/${shopId}/staffPrivate/${staffId}`
    );
  }
}

export async function saveOwnerStaffPatch(
  shopId: string,
  staffId: string,
  privatePatch: Partial<{
    name: string;
    post: string;
    ph: string;
    em: string;
    staffAddress: string;
    workplaceType: string;
    workplaceLocation: string;
    linkedEmail: string;
    days: Record<string, DayEntry>;
    selfDays: Record<string, DayEntry>;
    money: Account['money'];
    selfMoney: MoneyEntry[];
    sal: Account['sal'];
    selfSal: Record<string, number>;
    taEnabled: boolean;
    taAmount: number;
    taMode: 'monthly' | 'per_day';
    daEnabled: boolean;
    daPercent: number;
    commissionEnabled: boolean;
    commissionRate: number;
    salesTarget: number;
    targetBonusAmount: number;
    monthlyBonuses: Account['monthlyBonuses'];
    monthlyCommissions: Account['monthlyCommissions'];
  }>,
  directoryPatch?: Partial<{
    name: string;
    post: string;
    photo: string;
    emo: string;
    stories: Story[];
  }>
): Promise<void> {
  try {
    if (Object.keys(privatePatch).length > 0) {
      const cleaned: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (privatePatch.name !== undefined)
        cleaned.name = clampStr(privatePatch.name, 100);
      if (privatePatch.post !== undefined)
        cleaned.post = clampStr(privatePatch.post, 80);
      if (privatePatch.ph !== undefined)
        cleaned.ph = clampStr(privatePatch.ph, 30);
      if (privatePatch.em !== undefined) {
        cleaned.em = clampStr(privatePatch.em, 200).toLowerCase();
        cleaned.linkedEmail = clampStr(privatePatch.em, 200).toLowerCase();
      }
      if (privatePatch.staffAddress !== undefined)
        cleaned.staffAddress = clampStr(privatePatch.staffAddress, 160);
      if (privatePatch.workplaceType !== undefined)
        cleaned.workplaceType = clampStr(privatePatch.workplaceType, 100);
      if (privatePatch.workplaceLocation !== undefined)
        cleaned.workplaceLocation = clampStr(privatePatch.workplaceLocation, 160);
      if (privatePatch.days !== undefined) cleaned.days = privatePatch.days;
      if (privatePatch.taEnabled !== undefined)
        cleaned.taEnabled = Boolean(privatePatch.taEnabled);
      if (privatePatch.taAmount !== undefined)
        cleaned.taAmount = Math.max(0, Number(privatePatch.taAmount) || 0);
      if (
        privatePatch.taMode === 'monthly' ||
        privatePatch.taMode === 'per_day'
      )
        cleaned.taMode = privatePatch.taMode;
      if (privatePatch.daEnabled !== undefined)
        cleaned.daEnabled = Boolean(privatePatch.daEnabled);
      if (privatePatch.daPercent !== undefined)
        cleaned.daPercent = Math.max(
          0,
          Math.min(100, Number(privatePatch.daPercent) || 0)
        );
      if (privatePatch.commissionEnabled !== undefined)
        cleaned.commissionEnabled = Boolean(privatePatch.commissionEnabled);
      if (privatePatch.commissionRate !== undefined)
        cleaned.commissionRate = Math.max(
          0,
          Math.min(100, Number(privatePatch.commissionRate) || 0)
        );
      if (privatePatch.salesTarget !== undefined)
        cleaned.salesTarget = Math.max(
          0,
          Math.min(100000000, Math.round(Number(privatePatch.salesTarget) || 0))
        );
      if (privatePatch.targetBonusAmount !== undefined)
        cleaned.targetBonusAmount = Math.max(
          0,
          Math.min(
            10000000,
            Math.round(Number(privatePatch.targetBonusAmount) || 0)
          )
        );
      if (
        privatePatch.monthlyBonuses !== undefined &&
        typeof privatePatch.monthlyBonuses === 'object'
      ) {
        cleaned.monthlyBonuses = privatePatch.monthlyBonuses;
      }
      if (
        privatePatch.monthlyCommissions !== undefined &&
        typeof privatePatch.monthlyCommissions === 'object'
      ) {
        cleaned.monthlyCommissions = privatePatch.monthlyCommissions;
      }
      if (privatePatch.selfDays !== undefined)
        cleaned.selfDays = privatePatch.selfDays;
      if (privatePatch.money !== undefined)
        cleaned.money = privatePatch.money.slice(-1500);
      if (privatePatch.selfMoney !== undefined)
        cleaned.selfMoney = privatePatch.selfMoney.slice(-1500);
      if (privatePatch.sal !== undefined) cleaned.sal = privatePatch.sal;
      if (privatePatch.selfSal !== undefined)
        cleaned.selfSal = privatePatch.selfSal;

      await updateDoc(
        doc(db, 'shops', shopId, 'staffPrivate', staffId),
        cleaned
      );
    }

    if (directoryPatch && Object.keys(directoryPatch).length > 0) {
      const dirClean: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (directoryPatch.name !== undefined)
        dirClean.name = clampStr(directoryPatch.name, 100);
      if (directoryPatch.post !== undefined)
        dirClean.post = clampStr(directoryPatch.post, 80);
      if (directoryPatch.photo !== undefined)
        dirClean.photo = clampStr(directoryPatch.photo, 380000);
      if (directoryPatch.emo !== undefined)
        dirClean.emo = clampStr(directoryPatch.emo, 16);
      if (directoryPatch.stories !== undefined)
        dirClean.stories = sanitizeStoriesForFirestore(directoryPatch.stories);

      await updateDoc(
        doc(db, 'shops', shopId, 'directory', staffId),
        dirClean
      );
    }
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `shops/${shopId}/staffPrivate/${staffId}`
    );
  }
}

export async function saveStaffSelfAttendance(
  shopId: string,
  staffId: string,
  selfDays: Record<string, DayEntry>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'shops', shopId, 'staffPrivate', staffId), {
      selfDays,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `shops/${shopId}/staffPrivate/${staffId}`
    );
  }
}

export async function saveStaffSelfData(
  shopId: string,
  staffId: string,
  patch: Partial<{
    selfDays: Record<string, DayEntry>;
    selfMoney: MoneyEntry[];
    selfSal: Record<string, number>;
  }>
): Promise<void> {
  try {
    const cleaned: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.selfDays !== undefined) cleaned.selfDays = patch.selfDays;
    if (patch.selfMoney !== undefined)
      cleaned.selfMoney = patch.selfMoney.slice(-1500);
    if (patch.selfSal !== undefined) cleaned.selfSal = patch.selfSal;
    await updateDoc(
      doc(db, 'shops', shopId, 'staffPrivate', staffId),
      cleaned
    );
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `shops/${shopId}/staffPrivate/${staffId}`
    );
  }
}

export async function lockShopDate(
  shop: ShopDoc,
  dateKey: string,
  lockerUid: string,
  lockerName: string,
  auto = false
): Promise<Record<string, DayLockInfo>> {
  const nextLocked: Record<string, DayLockInfo> = {
    ...(shop.lockedDates || {}),
    [dateKey]: {
      lockedAt: Date.now(),
      lockedByUid: lockerUid,
      lockedByName: clampStr(lockerName, 80) || 'Owner',
      auto,
    },
  };
  try {
    const patch: Record<string, unknown> = {
      lockedDates: nextLocked,
      updatedAt: serverTimestamp(),
    };
    if (!shop.lockStartDate) {
      patch.lockStartDate = dateKey;
    }
    await updateDoc(doc(db, 'shops', shop.shopId), patch);
    return nextLocked;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `shops/${shop.shopId}`);
  }
}

export async function updateShopCloseTime(
  shopId: string,
  closeTime: string,
  ensureLockStartDate?: string
): Promise<string> {
  const clean = isValidHHMM(closeTime) ? closeTime : DEFAULT_SHOP_CLOSE_TIME;
  try {
    const patch: Record<string, unknown> = {
      shopCloseTime: clean,
      updatedAt: serverTimestamp(),
    };
    if (ensureLockStartDate && /^\d{4}-\d{2}-\d{2}$/.test(ensureLockStartDate)) {
      patch.lockStartDate = ensureLockStartDate;
    }
    await updateDoc(doc(db, 'shops', shopId), patch);
    return clean;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `shops/${shopId}`);
  }
}

export async function saveStaffDirectoryProfile(
  shopId: string,
  staffId: string,
  patch: Partial<{ name: string; photo: string; emo: string; stories: Story[] }>
): Promise<void> {
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.name !== undefined && clampStr(patch.name, 100)) {
      clean.name = clampStr(patch.name, 100);
    }
    if (patch.photo !== undefined) clean.photo = clampStr(patch.photo, 380000);
    if (patch.emo !== undefined) clean.emo = clampStr(patch.emo, 16);
    if (patch.stories !== undefined)
      clean.stories = sanitizeStoriesForFirestore(patch.stories);
    await updateDoc(doc(db, 'shops', shopId, 'directory', staffId), clean);
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `shops/${shopId}/directory/${staffId}`
    );
  }
}

export async function saveStaffSelfProfile(
  shopId: string,
  staffId: string,
  uid: string,
  patch: Partial<{
    name: string;
    post: string;
    ph: string;
    staffAddress: string;
    workplaceType: string;
    workplaceLocation: string;
    photo: string;
    emo: string;
  }>
): Promise<void> {
  try {
    const dirClean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    const privClean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    const memClean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    let hasDir = false;
    let hasPriv = false;
    let hasMem = false;

    if (patch.name !== undefined) {
      const cleanName = clampStr(patch.name, 100);
      if (cleanName) {
        dirClean.name = cleanName;
        privClean.name = cleanName;
        memClean.displayName = cleanName;
        hasDir = true;
        hasPriv = true;
        hasMem = true;
      }
    }
    if (patch.post !== undefined) {
      const cleanPost = clampStr(patch.post, 80);
      dirClean.post = cleanPost;
      privClean.post = cleanPost;
      hasDir = true;
      hasPriv = true;
    }
    if (patch.photo !== undefined) {
      dirClean.photo = clampStr(patch.photo, 380000);
      hasDir = true;
    }
    if (patch.emo !== undefined) {
      dirClean.emo = clampStr(patch.emo, 16);
      hasDir = true;
    }
    if (patch.ph !== undefined) {
      const normPh = normalizeMobileNumber(patch.ph);
      const nextPh = normPh || clampStr(patch.ph, 30);
      privClean.ph = nextPh;
      hasPriv = true;
      if (isValidMobileNumber(nextPh)) {
        memClean.phone = nextPh;
        hasMem = true;
      }
    }
    if (patch.staffAddress !== undefined) {
      privClean.staffAddress = clampStr(patch.staffAddress, 160);
      hasPriv = true;
    }
    if (patch.workplaceType !== undefined) {
      privClean.workplaceType = clampStr(patch.workplaceType, 100);
      hasPriv = true;
    }
    if (patch.workplaceLocation !== undefined) {
      privClean.workplaceLocation = clampStr(patch.workplaceLocation, 160);
      hasPriv = true;
    }

    const ops: Array<Promise<unknown>> = [];
    if (hasDir) {
      ops.push(updateDoc(doc(db, 'shops', shopId, 'directory', staffId), dirClean));
    }
    if (hasPriv) {
      ops.push(
        updateDoc(doc(db, 'shops', shopId, 'staffPrivate', staffId), privClean)
      );
    }
    if (hasMem && uid) {
      ops.push(updateDoc(doc(db, 'shops', shopId, 'members', uid), memClean));
    }
    await Promise.all(ops);
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `shops/${shopId}/staffPrivate/${staffId}`
    );
  }
}

export async function toggleFollowTeammate(
  shop: ShopDoc,
  followerUid: string,
  targetCard: StaffDirectoryCard,
  currentlyFollowing: boolean
): Promise<void> {
  const followId = `${followerUid}_${targetCard.staffId}`;
  const followRef = doc(db, 'shops', shop.shopId, 'follows', followId);
  const dirRef = doc(db, 'shops', shop.shopId, 'directory', targetCard.staffId);

  try {
    const batch = writeBatch(db);
    if (currentlyFollowing) {
      batch.delete(followRef);
      batch.update(dirRef, {
        followersCount: Math.max(0, (targetCard.followersCount || 0) - 1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(followRef, {
        followId,
        shopId: shop.shopId,
        ownerUid: shop.ownerUid,
        followerUid,
        targetStaffId: targetCard.staffId,
        createdAt: serverTimestamp(),
      });
      batch.update(dirRef, {
        followersCount: (targetCard.followersCount || 0) + 1,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.WRITE,
      `shops/${shop.shopId}/follows/${followId}`
    );
  }
}

export async function setMemberRole(
  shop: ShopDoc,
  targetMember: ShopMemberDoc,
  newRole: 'manager' | 'staff',
  permissions?: ManagerPermissions
): Promise<void> {
  try {
    const memberPatch: Record<string, unknown> = {
      role: newRole,
      updatedAt: serverTimestamp(),
    };
    if (newRole === 'manager') {
      memberPatch.permissions =
        permissions || targetMember.permissions || DEFAULT_MANAGER_PERMISSIONS;
    }

    await updateDoc(
      doc(db, 'shops', shop.shopId, 'members', targetMember.uid),
      memberPatch
    );

    const nextManagers =
      newRole === 'manager'
        ? Array.from(new Set([...shop.managerUids, targetMember.uid])).slice(
            0,
            10
          )
        : shop.managerUids.filter((id) => id !== targetMember.uid);

    await updateDoc(doc(db, 'shops', shop.shopId), {
      managerUids: nextManagers,
      updatedAt: serverTimestamp(),
    });

    // Propagate updated managerUids to staffPrivate, directory, and pending requests
    const privSnaps = await getDocs(
      query(
        collection(db, 'shops', shop.shopId, 'staffPrivate'),
        where('ownerUid', '==', shop.ownerUid)
      )
    );
    for (const d of privSnaps.docs) {
      await updateDoc(d.ref, {
        managerUids: nextManagers,
        updatedAt: serverTimestamp(),
      });
    }
    const dirSnaps = await getDocs(
      collection(db, 'shops', shop.shopId, 'directory')
    );
    for (const d of dirSnaps.docs) {
      const patch: Record<string, unknown> = {
        managerUids: nextManagers,
        updatedAt: serverTimestamp(),
      };
      if (d.data().linkedUid === targetMember.uid) {
        patch.roleLabel = newRole;
      }
      await updateDoc(d.ref, patch);
    }

    const reqSnaps = await getDocs(
      query(
        collection(db, 'shops', shop.shopId, 'requests'),
        where('ownerUid', '==', shop.ownerUid),
        where('status', '==', 'pending')
      )
    );
    for (const d of reqSnaps.docs) {
      await updateDoc(d.ref, {
        managerUids: nextManagers,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `shops/${shop.shopId}/members/${targetMember.uid}`
    );
  }
}

export async function updateManagerPermissions(
  shopId: string,
  targetUid: string,
  permissions: ManagerPermissions
): Promise<void> {
  try {
    await updateDoc(doc(db, 'shops', shopId, 'members', targetUid), {
      permissions,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `shops/${shopId}/members/${targetUid}`
    );
  }
}

export async function renameShopBranch(
  shopId: string,
  nextName: string
): Promise<string> {
  const cleanName = clampStr(nextName, 100);
  if (!cleanName) throw new Error('Please enter a shop name.');
  try {
    await updateDoc(doc(db, 'shops', shopId), {
      name: cleanName,
      updatedAt: serverTimestamp(),
    });
    return cleanName;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `shops/${shopId}`);
  }
}

export async function regenerateShopJoinCode(shop: ShopDoc): Promise<string> {
  const nextCode = `SHOP-${makeRandomCode(8)}`;
  try {
    await setDoc(doc(db, 'shopInvites', nextCode), {
      joinCode: nextCode,
      shopId: shop.shopId,
      shopName: clampStr(shop.name, 100) || 'My Shop',
      ownerUid: shop.ownerUid,
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'shops', shop.shopId), {
      joinCode: nextCode,
      updatedAt: serverTimestamp(),
    });
    if (shop.joinCode) {
      try {
        await deleteDoc(doc(db, 'shopInvites', shop.joinCode));
      } catch {
        // ignore if old invite already removed
      }
    }
    return nextCode;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `shops/${shop.shopId}`);
  }
}

export async function submitShopRequest(
  shop: ShopDoc,
  payload: {
    staffId: string;
    staffUid: string;
    staffName: string;
    type: ShopRequestType;
    requestedStatus: ShopRequestedStatusCode;
    fromDate: string;
    toDate: string;
    reason?: string;
    inTime?: string;
    outTime?: string;
    gps?: string;
    selfie?: string;
  }
): Promise<string> {
  const requestId = `req_${Date.now()}_${makeRandomCode(4).toLowerCase()}`;
  const cleanSelfie =
    payload.selfie && payload.selfie.length <= 28000 ? payload.selfie : '';
  try {
    await setDoc(doc(db, 'shops', shop.shopId, 'requests', requestId), {
      requestId,
      shopId: shop.shopId,
      ownerUid: shop.ownerUid,
      managerUids: shop.managerUids,
      staffId: sanitizeId(payload.staffId, 'a1'),
      staffUid: payload.staffUid,
      staffName: clampStr(payload.staffName, 100) || 'Staff',
      type: payload.type,
      requestedStatus: payload.requestedStatus,
      fromDate: payload.fromDate.slice(0, 10),
      toDate: (payload.toDate || payload.fromDate).slice(0, 10),
      reason: clampStr(payload.reason, 280),
      inTime: clampStr(payload.inTime, 20),
      outTime: clampStr(payload.outTime, 20),
      gps: clampStr(payload.gps, 75),
      selfie: cleanSelfie,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return requestId;
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `shops/${shop.shopId}/requests/${requestId}`
    );
  }
}

export async function updatePendingPunchOut(
  shopId: string,
  requestId: string,
  outTime: string,
  gps?: string
): Promise<void> {
  try {
    const patch: Record<string, unknown> = {
      outTime: clampStr(outTime, 20),
      updatedAt: serverTimestamp(),
    };
    if (gps) patch.gps = clampStr(gps, 75);
    await updateDoc(doc(db, 'shops', shopId, 'requests', requestId), patch);
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `shops/${shopId}/requests/${requestId}`
    );
  }
}

export async function reviewShopRequest(
  shop: ShopDoc,
  req: ShopRequestDoc,
  existingStaffDays: Record<string, DayEntry>,
  decision: 'approved' | 'rejected',
  reviewerUid: string,
  reviewerName: string,
  reviewNote?: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'shops', shop.shopId, 'requests', req.requestId), {
      status: decision,
      reviewNote: clampStr(reviewNote, 180),
      reviewedByUid: reviewerUid,
      reviewedByName: clampStr(reviewerName, 100) || 'Owner',
      updatedAt: serverTimestamp(),
    });

    if (
      decision === 'approved' &&
      (req.requestedStatus === 'P' ||
        req.requestedStatus === 'A' ||
        req.requestedStatus === 'H' ||
        req.requestedStatus === 'L' ||
        req.requestedStatus === 'O')
    ) {
      const dates = expandDateRange(req.fromDate, req.toDate);
      const nextDays: Record<string, DayEntry> = { ...existingStaffDays };
      dates.forEach((dk) => {
        const prev = nextDays[dk];
        nextDays[dk] = {
          s: req.requestedStatus as DayEntry['s'],
          n: req.reason || prev?.n || '',
          ...(req.inTime ? { inTime: req.inTime } : prev?.inTime ? { inTime: prev.inTime } : {}),
          ...(req.outTime ? { outTime: req.outTime } : prev?.outTime ? { outTime: prev.outTime } : {}),
          ...(req.gps ? { gps: req.gps } : prev?.gps ? { gps: prev.gps } : {}),
        };
      });
      await updateDoc(doc(db, 'shops', shop.shopId, 'staffPrivate', req.staffId), {
        days: nextDays,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `shops/${shop.shopId}/requests/${req.requestId}`
    );
  }
}

export async function deleteShopRequest(
  shopId: string,
  requestId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'shops', shopId, 'requests', requestId));
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.DELETE,
      `shops/${shopId}/requests/${requestId}`
    );
  }
}

export async function sendInAppShare(
  shop: ShopDoc,
  senderUid: string,
  senderName: string,
  recipientUid: string,
  recipientName: string,
  title: string,
  summaryText: string,
  options?: {
    recipientEmail?: string;
    recipientStaffId?: string;
  }
): Promise<void> {
  const shareId = `sh_${Date.now()}_${makeRandomCode(4).toLowerCase()}`;
  const cleanEmail = clampStr(options?.recipientEmail, 200).toLowerCase();
  const cleanStaffId = sanitizeId(options?.recipientStaffId || '', '');
  try {
    await setDoc(doc(db, 'shops', shop.shopId, 'shares', shareId), {
      shareId,
      shopId: shop.shopId,
      ownerUid: shop.ownerUid,
      senderUid,
      senderName: clampStr(senderName, 100) || 'Member',
      recipientUid,
      recipientEmail: cleanEmail,
      ...(cleanStaffId ? { recipientStaffId: cleanStaffId } : {}),
      recipientName: clampStr(recipientName, 100) || 'Member',
      title: clampStr(title, 160) || 'Attendance Report',
      summaryText: clampStr(summaryText, 7800),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.CREATE,
      `shops/${shop.shopId}/shares/${shareId}`
    );
  }
}

export async function deleteInAppShare(
  shopId: string,
  shareId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'shops', shopId, 'shares', shareId));
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.DELETE,
      `shops/${shopId}/shares/${shareId}`
    );
  }
}

export function subscribeShopWorkspace(
  shop: ShopDoc,
  user: User,
  role: ShopRole,
  callbacks: {
    onShopChange?: (updatedShop: ShopDoc) => void;
    onDirectory: (cards: StaffDirectoryCard[]) => void;
    onPrivateAccounts: (accounts: Account[]) => void;
    onFollows: (targetStaffIds: Set<string>) => void;
    onShares: (shares: ShopShareDoc[]) => void;
    onMembers: (members: ShopMemberDoc[]) => void;
    onRequests?: (requests: ShopRequestDoc[]) => void;
    onMemberChange?: (member: ShopMemberDoc) => void;
    onMembershipRevoked?: () => void;
  }
): () => void {
  const unsubs: Array<() => void> = [];
  let latestDirMap: Record<string, StaffDirectoryCard> = {};
  let latestPrivDocs: Array<Record<string, unknown>> = [];

  // 0. Live Shop document listener (syncs lockedDates, shopCloseTime, joinCode, name instantly across all devices)
  if (callbacks.onShopChange) {
    const shopPath = `shops/${shop.shopId}`;
    unsubs.push(
      onSnapshot(
        doc(db, 'shops', shop.shopId),
        (snap) => {
          if (!snap.exists()) return;
          const sd = snap.data();
          callbacks.onShopChange?.({
            shopId: String(sd.shopId || shop.shopId),
            name: String(sd.name || shop.name),
            ownerUid: String(sd.ownerUid || shop.ownerUid),
            ownerEmail: String(sd.ownerEmail || shop.ownerEmail),
            ownerPhone: sd.ownerPhone ? String(sd.ownerPhone) : '',
            joinCode: String(sd.joinCode || shop.joinCode),
            managerUids: Array.isArray(sd.managerUids)
              ? sd.managerUids.map((x) => String(x))
              : [],
            shopCloseTime:
              typeof sd.shopCloseTime === 'string' && isValidHHMM(sd.shopCloseTime)
                ? sd.shopCloseTime
                : DEFAULT_SHOP_CLOSE_TIME,
            lockStartDate:
              typeof sd.lockStartDate === 'string'
                ? sd.lockStartDate
                : undefined,
            lockedDates:
              sd.lockedDates && typeof sd.lockedDates === 'object'
                ? (sd.lockedDates as Record<string, DayLockInfo>)
                : {},
            businessProfile:
              sd.businessProfile && typeof sd.businessProfile === 'object'
                ? (sd.businessProfile as BusinessSetupProfile)
                : shop.businessProfile,
            defaultSalaryRule:
              sd.defaultSalaryRule && typeof sd.defaultSalaryRule === 'object'
                ? sanitizeSalaryRule(sd.defaultSalaryRule, DEFAULT_26_SALARY_RULE)
                : undefined,
          });
        },
        (err) => handleSnapshotError(err, OperationType.GET, shopPath)
      )
    );
  }

  let hasPrivSnapshot = false;

  const mergeAccounts = () => {
    if (!hasPrivSnapshot) return;
    const merged: Account[] = latestPrivDocs.map((p) => {
      const id = String(p.staffId);
      const dir = latestDirMap[id];
      return {
        id,
        name: String(p.name || dir?.name || 'Staff'),
        post: String(p.post || dir?.post || ''),
        ph: String(p.ph || ''),
        em: String(p.em || ''),
        ...(typeof p.staffAddress === 'string' ? { staffAddress: p.staffAddress } : {}),
        ...(typeof p.workplaceType === 'string' ? { workplaceType: p.workplaceType } : {}),
        ...(typeof p.workplaceLocation === 'string'
          ? { workplaceLocation: p.workplaceLocation }
          : {}),
        photo: dir?.photo || '',
        emo: dir?.emo || '',
        days: (p.days as Record<string, DayEntry>) || {},
        selfDays: (p.selfDays as Record<string, DayEntry>) || {},
        money: Array.isArray(p.money) ? (p.money as Account['money']) : [],
        selfMoney: Array.isArray(p.selfMoney)
          ? (p.selfMoney as MoneyEntry[])
          : [],
        sal: (p.sal as Record<string, number>) || {},
        selfSal: (p.selfSal as Record<string, number>) || {},
        stories: dir?.stories || [],
        linkedUid: String(p.linkedUid || ''),
        linkedEmail: String(p.linkedEmail || ''),
        roleLabel: dir?.roleLabel || 'staff',
        ...(typeof p.taEnabled === 'boolean' ? { taEnabled: p.taEnabled } : {}),
        ...(typeof p.taAmount === 'number' ? { taAmount: p.taAmount } : {}),
        ...(p.taMode === 'monthly' || p.taMode === 'per_day'
          ? { taMode: p.taMode }
          : {}),
        ...(typeof p.daEnabled === 'boolean' ? { daEnabled: p.daEnabled } : {}),
        ...(typeof p.daPercent === 'number' ? { daPercent: p.daPercent } : {}),
        ...(typeof p.commissionEnabled === 'boolean'
          ? { commissionEnabled: p.commissionEnabled }
          : {}),
        ...(typeof p.commissionRate === 'number'
          ? { commissionRate: p.commissionRate }
          : {}),
        ...(typeof p.salesTarget === 'number'
          ? { salesTarget: p.salesTarget }
          : {}),
        ...(typeof p.targetBonusAmount === 'number'
          ? { targetBonusAmount: p.targetBonusAmount }
          : {}),
        ...(p.monthlyBonuses && typeof p.monthlyBonuses === 'object'
          ? { monthlyBonuses: p.monthlyBonuses as Account['monthlyBonuses'] }
          : {}),
        ...(p.monthlyCommissions && typeof p.monthlyCommissions === 'object'
          ? {
              monthlyCommissions:
                p.monthlyCommissions as Account['monthlyCommissions'],
            }
          : {}),
      };
    });
    callbacks.onPrivateAccounts(merged);
  };

  // 1. Directory listener (Non-PII cards for Follow & Stories)
  const dirPath = `shops/${shop.shopId}/directory`;
  unsubs.push(
    onSnapshot(
      collection(db, 'shops', shop.shopId, 'directory'),
      (snap) => {
        const cards: StaffDirectoryCard[] = [];
        const map: Record<string, StaffDirectoryCard> = {};
        snap.forEach((d) => {
          const v = d.data();
          const card: StaffDirectoryCard = {
            staffId: String(v.staffId),
            shopId: String(v.shopId),
            ownerUid: String(v.ownerUid),
            managerUids: Array.isArray(v.managerUids) ? v.managerUids : [],
            linkedUid: v.linkedUid ? String(v.linkedUid) : '',
            name: String(v.name || 'Staff'),
            post: v.post ? String(v.post) : '',
            photo: v.photo ? String(v.photo) : '',
            emo: v.emo ? String(v.emo) : '',
            roleLabel: (v.roleLabel as ShopRole) || 'staff',
            followersCount: Number(v.followersCount) || 0,
            stories: Array.isArray(v.stories) ? (v.stories as Story[]) : [],
          };
          cards.push(card);
          map[card.staffId] = card;
        });
        latestDirMap = map;
        callbacks.onDirectory(cards);
        mergeAccounts();
      },
      (err) => handleSnapshotError(err, OperationType.LIST, dirPath)
    )
  );

  // 2. Private staff accounts listener (RBAC-enforced!)
  const privPath = `shops/${shop.shopId}/staffPrivate`;
  const privQuery =
    role === 'owner'
      ? query(
          collection(db, 'shops', shop.shopId, 'staffPrivate'),
          where('ownerUid', '==', user.uid)
        )
      : role === 'manager'
        ? query(
            collection(db, 'shops', shop.shopId, 'staffPrivate'),
            where('managerUids', 'array-contains', user.uid)
          )
        : query(
            collection(db, 'shops', shop.shopId, 'staffPrivate'),
            where('linkedUid', '==', user.uid)
          );

  unsubs.push(
    onSnapshot(
      privQuery,
      (snap) => {
        hasPrivSnapshot = true;
        latestPrivDocs = snap.docs.map((d) => d.data());
        mergeAccounts();
      },
      (err) => handleSnapshotError(err, OperationType.LIST, privPath)
    )
  );

  // 3. Follows listener
  const followsQ = query(
    collection(db, 'shops', shop.shopId, 'follows'),
    where('followerUid', '==', user.uid)
  );
  unsubs.push(
    onSnapshot(
      followsQ,
      (snap) => {
        const set = new Set<string>();
        snap.forEach((d) => {
          set.add(String(d.data().targetStaffId));
        });
        callbacks.onFollows(set);
      },
      (err) =>
        handleSnapshotError(
          err,
          OperationType.LIST,
          `shops/${shop.shopId}/follows`
        )
    )
  );

  // 4. Shares listener (Received by UID + Received by Email + Sent)
  let receivedShares: ShopShareDoc[] = [];
  let receivedEmailShares: ShopShareDoc[] = [];
  let sentShares: ShopShareDoc[] = [];
  const emitShares = () => {
    const map = new Map<string, ShopShareDoc>();
    [...receivedShares, ...receivedEmailShares, ...sentShares].forEach((s) =>
      map.set(s.shareId, s)
    );
    const sorted = Array.from(map.values()).sort((a, b) =>
      b.shareId.localeCompare(a.shareId)
    );
    callbacks.onShares(sorted);
  };

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'shops', shop.shopId, 'shares'),
        where('recipientUid', '==', user.uid)
      ),
      (snap) => {
        receivedShares = snap.docs.map((d) => d.data() as ShopShareDoc);
        emitShares();
      },
      (err) =>
        handleSnapshotError(
          err,
          OperationType.LIST,
          `shops/${shop.shopId}/shares`
        )
    )
  );

  const normalizedUserEmail = clampStr(user.email || '', 200).toLowerCase();
  if (normalizedUserEmail && user.emailVerified) {
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'shops', shop.shopId, 'shares'),
          where('recipientEmail', '==', normalizedUserEmail)
        ),
        (snap) => {
          receivedEmailShares = snap.docs.map((d) => d.data() as ShopShareDoc);
          emitShares();
        },
        (err) =>
          handleSnapshotError(
            err,
            OperationType.LIST,
            `shops/${shop.shopId}/shares`
          )
      )
    );
  }

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'shops', shop.shopId, 'shares'),
        where('senderUid', '==', user.uid)
      ),
      (snap) => {
        sentShares = snap.docs.map((d) => d.data() as ShopShareDoc);
        emitShares();
      },
      (err) =>
        handleSnapshotError(
          err,
          OperationType.LIST,
          `shops/${shop.shopId}/shares`
        )
    )
  );

  // 5. Members listener (Owner sees full member list to promote Manager or inspect joins)
  if (role === 'owner') {
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'shops', shop.shopId, 'members'),
          where('ownerUid', '==', user.uid)
        ),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as ShopMemberDoc);
          callbacks.onMembers(list);
        },
        (err) =>
          handleSnapshotError(
            err,
            OperationType.LIST,
            `shops/${shop.shopId}/members`
          )
      )
    );
  }

  // 6. Own membership listener (live permission/role sync & instant revocation enforcement)
  if (callbacks.onMemberChange || callbacks.onMembershipRevoked) {
    const memberPath = `shops/${shop.shopId}/members/${user.uid}`;
    unsubs.push(
      onSnapshot(
        doc(db, 'shops', shop.shopId, 'members', user.uid),
        (snap) => {
          if (!snap.exists()) {
            // Never revoke an owner (owner's own membership can briefly miss cache right after shop creation).
            // For staff/managers, only revoke on a confirmed server snapshot with no pending writes.
            if (
              role !== 'owner' &&
              !snap.metadata.fromCache &&
              !snap.metadata.hasPendingWrites
            ) {
              callbacks.onMembershipRevoked?.();
            }
            return;
          }
          const md = snap.data();
          callbacks.onMemberChange?.({
            uid: String(md.uid),
            shopId: String(md.shopId),
            ownerUid: String(md.ownerUid),
            email: String(md.email),
            displayName: String(md.displayName),
            phone: md.phone ? String(md.phone) : '',
            role: (md.role as ShopRole) || 'staff',
            staffId: md.staffId ? String(md.staffId) : '',
            permissions: md.permissions
              ? (md.permissions as ManagerPermissions)
              : undefined,
          });
        },
        (err) => handleSnapshotError(err, OperationType.GET, memberPath)
      )
    );
  }

  // 7. Staff Self-Service Punch & Leave Requests listener
  if (callbacks.onRequests) {
    const reqPath = `shops/${shop.shopId}/requests`;
    const reqQuery =
      role === 'owner'
        ? query(
            collection(db, 'shops', shop.shopId, 'requests'),
            where('ownerUid', '==', user.uid)
          )
        : role === 'manager'
          ? query(
              collection(db, 'shops', shop.shopId, 'requests'),
              where('managerUids', 'array-contains', user.uid)
            )
          : query(
              collection(db, 'shops', shop.shopId, 'requests'),
              where('staffUid', '==', user.uid)
            );
    unsubs.push(
      onSnapshot(
        reqQuery,
        (snap) => {
          const list = snap.docs
            .map((d) => d.data() as ShopRequestDoc)
            .sort((a, b) => b.requestId.localeCompare(a.requestId));
          callbacks.onRequests?.(list);
        },
        (err) => handleSnapshotError(err, OperationType.LIST, reqPath)
      )
    );
  }

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

// =============================================================================
// PRIVATE NO-CODE STAFF/MEMBER MULTIPLE WORKPLACE ACCOUNTS
// Stored strictly under users/{uid}/personalAccounts/{accountId}.
// Never synced to any Owner's Shop until the Staff enters a Join Code.
// =============================================================================

export async function loadPersonalStaffAccounts(
  user: User
): Promise<PersonalStaffAccountDoc[]> {
  const path = `users/${user.uid}/personalAccounts`;
  try {
    const q = query(
      collection(db, 'users', user.uid, 'personalAccounts'),
      where('uid', '==', user.uid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          accountId: String(data.accountId || d.id),
          uid: String(data.uid || user.uid),
          workplace: String(data.workplace || 'My Workplace'),
          workplaceType:
            typeof data.workplaceType === 'string' ? data.workplaceType : '',
          workplaceLocation:
            typeof data.workplaceLocation === 'string'
              ? data.workplaceLocation
              : '',
          roleType: String(data.roleType || 'Staff'),
          post: typeof data.post === 'string' ? data.post : '',
          name: String(data.name || user.displayName || 'Staff'),
          ph: typeof data.ph === 'string' ? data.ph : '',
          staffAddress:
            typeof data.staffAddress === 'string' ? data.staffAddress : '',
          monthlySalary:
            typeof data.monthlySalary === 'number' &&
            Number.isFinite(data.monthlySalary)
              ? Math.max(0, data.monthlySalary)
              : 0,
          days:
            data.days && typeof data.days === 'object'
              ? (data.days as Record<string, DayEntry>)
              : {},
          money: Array.isArray(data.money) ? (data.money as MoneyEntry[]) : [],
          sal:
            data.sal && typeof data.sal === 'object'
              ? (data.sal as Record<string, number>)
              : {},
          linkedShopId:
            typeof data.linkedShopId === 'string' ? data.linkedShopId : '',
        };
      })
      .filter((item) => !item.linkedShopId)
      .sort((a, b) => b.accountId.localeCompare(a.accountId));
  } catch (err) {
    if (isOfflineFirestoreError(err)) {
      return [];
    }
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createPersonalStaffAccount(
  user: User,
  input: {
    workplace: string;
    workplaceType?: string;
    workplaceLocation?: string;
    roleType: string;
    post?: string;
    name?: string;
    ph?: string;
    staffAddress?: string;
    monthlySalary?: number;
    days?: Record<string, DayEntry>;
    money?: MoneyEntry[];
    sal?: Record<string, number>;
  }
): Promise<PersonalStaffAccountDoc> {
  const accountId = sanitizeId(
    `pa_${Date.now()}_${makeRandomCode(4).toLowerCase()}`,
    `pa_${Date.now()}`
  );
  const path = `users/${user.uid}/personalAccounts/${accountId}`;
  const cleanWorkplace = clampStr(input.workplace, 100) || 'My Workplace';
  const cleanWorkplaceType = clampStr(input.workplaceType || '', 100);
  const cleanWorkplaceLocation = clampStr(input.workplaceLocation || '', 160);
  const cleanRoleType = clampStr(input.roleType, 60) || 'Shop Staff';
  const cleanPost = clampStr(input.post || '', 80);
  const cleanName =
    clampStr(input.name || user.displayName || user.email || 'Staff', 100) ||
    'Staff';
  const cleanPh = clampStr(normalizeMobileNumber(input.ph || '') || input.ph, 30);
  const cleanStaffAddress = clampStr(input.staffAddress || '', 160);
  const cleanMonthlySalary =
    typeof input.monthlySalary === 'number' &&
    Number.isFinite(input.monthlySalary)
      ? Math.max(0, Math.min(10000000, Math.round(input.monthlySalary)))
      : 0;
  const cleanDays = input.days && typeof input.days === 'object' ? input.days : {};
  const cleanMoney = Array.isArray(input.money)
    ? input.money.slice(-2000)
    : [];
  const cleanSal: Record<string, number> =
    input.sal && typeof input.sal === 'object' ? { ...input.sal } : {};
  if (cleanMonthlySalary > 0 && Object.keys(cleanSal).length === 0) {
    const now = new Date();
    const curMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    cleanSal[curMonthKey] = cleanMonthlySalary;
  }

  try {
    await setDoc(doc(db, 'users', user.uid, 'personalAccounts', accountId), {
      accountId,
      uid: user.uid,
      workplace: cleanWorkplace,
      workplaceType: cleanWorkplaceType,
      workplaceLocation: cleanWorkplaceLocation,
      roleType: cleanRoleType,
      post: cleanPost,
      name: cleanName,
      ph: cleanPh,
      staffAddress: cleanStaffAddress,
      monthlySalary: cleanMonthlySalary,
      days: cleanDays,
      money: cleanMoney,
      sal: cleanSal,
      linkedShopId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      accountId,
      uid: user.uid,
      workplace: cleanWorkplace,
      workplaceType: cleanWorkplaceType,
      workplaceLocation: cleanWorkplaceLocation,
      roleType: cleanRoleType,
      post: cleanPost,
      name: cleanName,
      ph: cleanPh,
      staffAddress: cleanStaffAddress,
      monthlySalary: cleanMonthlySalary,
      days: cleanDays,
      money: cleanMoney,
      sal: cleanSal,
      linkedShopId: '',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updatePersonalStaffAccount(
  user: User,
  accountId: string,
  patch: Partial<
    Pick<
      PersonalStaffAccountDoc,
      | 'workplace'
      | 'workplaceType'
      | 'workplaceLocation'
      | 'roleType'
      | 'post'
      | 'name'
      | 'ph'
      | 'staffAddress'
      | 'monthlySalary'
      | 'days'
      | 'money'
      | 'sal'
      | 'linkedShopId'
    >
  >
): Promise<void> {
  const safeId = sanitizeId(accountId, '');
  if (!safeId) return;
  const path = `users/${user.uid}/personalAccounts/${safeId}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.workplace !== undefined) {
    const w = clampStr(patch.workplace, 100);
    if (w) clean.workplace = w;
  }
  if (patch.workplaceType !== undefined) {
    clean.workplaceType = clampStr(patch.workplaceType, 100);
  }
  if (patch.workplaceLocation !== undefined) {
    clean.workplaceLocation = clampStr(patch.workplaceLocation, 160);
  }
  if (patch.roleType !== undefined) {
    const r = clampStr(patch.roleType, 60);
    if (r) clean.roleType = r;
  }
  if (patch.post !== undefined) {
    clean.post = clampStr(patch.post, 80);
  }
  if (patch.name !== undefined) {
    const n = clampStr(patch.name, 100);
    if (n) clean.name = n;
  }
  if (patch.ph !== undefined) {
    clean.ph = clampStr(normalizeMobileNumber(patch.ph) || patch.ph, 30);
  }
  if (patch.staffAddress !== undefined) {
    clean.staffAddress = clampStr(patch.staffAddress, 160);
  }
  if (patch.monthlySalary !== undefined) {
    clean.monthlySalary = Math.max(
      0,
      Math.min(10000000, Math.round(Number(patch.monthlySalary) || 0))
    );
  }
  if (patch.days !== undefined) clean.days = patch.days;
  if (patch.money !== undefined) clean.money = patch.money.slice(-2000);
  if (patch.sal !== undefined) clean.sal = patch.sal;
  if (patch.linkedShopId !== undefined) {
    clean.linkedShopId = clampStr(patch.linkedShopId, 128);
  }

  try {
    await updateDoc(doc(db, 'users', user.uid, 'personalAccounts', safeId), clean);
  } catch (err) {
    if (isOfflineFirestoreError(err)) return;
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deletePersonalStaffAccount(
  user: User,
  accountId: string
): Promise<void> {
  const safeId = sanitizeId(accountId, '');
  if (!safeId) return;
  const path = `users/${user.uid}/personalAccounts/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'personalAccounts', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * When a Staff member enters a Join Code to link a previously private (no-code)
 * personal account to an Owner's Shop, merge their recorded self-attendance,
 * self-ledger, and self-salary into the Shop's staffPrivate doc and mark the
 * personal account as linked so it transitions seamlessly into a live Synced shop.
 */
export async function syncPersonalAccountToJoinedShop(
  user: User,
  shopId: string,
  staffId: string,
  personal: PersonalStaffAccountDoc
): Promise<void> {
  const privRef = doc(db, 'shops', shopId, 'staffPrivate', staffId);
  try {
    const privSnap = await getDoc(privRef);
    if (privSnap.exists()) {
      const existingData = privSnap.data();
      const existingSelfDays =
        existingData.selfDays && typeof existingData.selfDays === 'object'
          ? (existingData.selfDays as Record<string, DayEntry>)
          : {};
      const existingSelfMoney = Array.isArray(existingData.selfMoney)
        ? (existingData.selfMoney as MoneyEntry[])
        : [];
      const existingSelfSal =
        existingData.selfSal && typeof existingData.selfSal === 'object'
          ? (existingData.selfSal as Record<string, number>)
          : {};

      const mergedSelfDays: Record<string, DayEntry> = {
        ...personal.days,
        ...existingSelfDays,
      };
      const seenIds = new Set(existingSelfMoney.map((m) => m.id));
      const mergedSelfMoney = [
        ...existingSelfMoney,
        ...personal.money.filter((m) => !seenIds.has(m.id)),
      ].slice(-2000);
      const mergedSelfSal: Record<string, number> = {
        ...personal.sal,
        ...existingSelfSal,
      };

      const hasDataToPush =
        Object.keys(personal.days).length > 0 ||
        personal.money.length > 0 ||
        Object.keys(personal.sal).length > 0;

      if (hasDataToPush) {
        await updateDoc(privRef, {
          selfDays: mergedSelfDays,
          selfMoney: mergedSelfMoney,
          selfSal: mergedSelfSal,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await updatePersonalStaffAccount(user, personal.accountId, {
      linkedShopId: shopId,
    });
  } catch (err) {
    if (isOfflineFirestoreError(err)) return;
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      `shops/${shopId}/staffPrivate/${staffId}`
    );
  }
}

