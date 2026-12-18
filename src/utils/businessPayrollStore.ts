import { Account, BusinessSetupProfile, RootState, SalaryRule } from '../types';

const BIZ_PAYROLL_PREFIX = 'meri_hazri_biz_payroll_v1_';
const BIZ_CLOUD_MAP_KEY = 'meri_hazri_biz_cloud_map_v1';

function slugifyBusinessPart(input: string): string {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'default';
}

/* ============================================================================
   PER-BUSINESS CLOUD SHOP MAPPING
   Keeps each business (Shop, Factory, Office, Hotel, Coaching, Landlord,
   Contractor) permanently linked to its own Cloud Shop & Shop Code across
   page reloads, profile renames, and business switching — without leaking
   any legacy shop into another business.
   ============================================================================ */

function readBizCloudMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(BIZ_CLOUD_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, string>;
    }
  } catch {
    // ignore storage read errors
  }
  return {};
}

function writeBizCloudMap(map: Record<string, string>): void {
  try {
    localStorage.setItem(BIZ_CLOUD_MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore storage write errors
  }
}

export function getBusinessCloudSlotKey(bizTypeId?: string | null): string {
  return slugifyBusinessPart(bizTypeId || 'shopkeeper');
}

export function getBusinessCloudShopId(
  bizTypeId?: string | null
): string | null {
  const slot = getBusinessCloudSlotKey(bizTypeId);
  const map = readBizCloudMap();
  const id = map[slot];
  return typeof id === 'string' && id.trim() ? id.trim() : null;
}

export function setBusinessCloudShopId(
  bizTypeId: string | null | undefined,
  shopId: string
): void {
  const cleanShopId = shopId.trim();
  if (!cleanShopId) return;
  const slot = getBusinessCloudSlotKey(bizTypeId);
  const map = readBizCloudMap();
  map[slot] = cleanShopId;
  writeBizCloudMap(map);
}

export function clearBusinessCloudShopId(bizTypeId?: string | null): void {
  const slot = getBusinessCloudSlotKey(bizTypeId);
  const map = readBizCloudMap();
  if (slot in map) {
    delete map[slot];
    writeBizCloudMap(map);
  }
}

export function clearCloudShopFromAllBusinesses(shopId: string): void {
  const cleanShopId = shopId.trim();
  if (!cleanShopId) return;
  const map = readBizCloudMap();
  let changed = false;
  for (const key of Object.keys(map)) {
    if (map[key] === cleanShopId) {
      delete map[key];
      changed = true;
    }
  }
  if (changed) {
    writeBizCloudMap(map);
  }
}

/**
 * Returns true if the active BusinessSetupProfile should run in its own
 * clean, isolated workspace instead of auto-attaching the user's legacy
 * Cloud Shop ("Fashion Hub" / "Prince Orviel").
 *
 * - Office, Company, Factory ALWAYS run in their own isolated workspaces.
 * - Shopkeeper / Other runs in its own isolated workspace whenever the user
 *   explicitly selected a specific business sub-type (e.g. Kirana, Garments,
 *   Utensils, Medical, Clinic, etc.) via the Business Setup Wizard.
 */
export function shouldIsolateFromLegacyCloudShop(
  profile: BusinessSetupProfile | null | undefined
): boolean {
  if (!profile) return false;
  const id = profile.businessTypeId;
  if (
    id === 'landlord' ||
    id === 'coaching' ||
    id === 'service' ||
    id === 'contractor' ||
    id === 'transport'
  ) {
    return false; // handled by dedicated full workspaces in workspaceStore.ts
  }
  if (
    id === 'office' ||
    id === 'company' ||
    id === 'factory'
  ) {
    return true;
  }
  if (
    profile.businessSubType &&
    profile.businessSubType.trim().length > 0
  ) {
    return true;
  }
  return false;
}

/**
 * Computes a stable, rename-proof storage key per commercial business type
 * (shopkeeper, factory, office, company, other) so editing the business name
 * or sub-type NEVER orphans or wipes saved staff, attendance, or salary data.
 */
export function getBusinessWorkspaceKey(
  profile: BusinessSetupProfile | null | undefined
): string | null {
  if (!profile) return null;
  const id = profile.businessTypeId;
  if (
    id === 'landlord' ||
    id === 'coaching' ||
    id === 'service' ||
    id === 'contractor' ||
    id === 'transport'
  ) {
    return null;
  }
  if (profile.cloudShopId && profile.cloudShopId.trim()) {
    return `shop_${slugifyBusinessPart(profile.cloudShopId)}`;
  }
  return slugifyBusinessPart(id || 'shopkeeper');
}

export function createFreshBusinessPayrollRoot(
  profile: BusinessSetupProfile,
  defaultSalaryRule: SalaryRule
): RootState {
  const displayName =
    (profile.businessDisplayName || '').trim() ||
    (profile.businessSubType || '').trim() ||
    (profile.businessTypeLabel || '').trim() ||
    'My Business';

  const ownerAccount: Account = {
    id: 'a1',
    name: displayName,
    ph: '',
    em: '',
    photo: '',
    emo: '',
    days: {},
    money: [],
    sal: {},
    stories: [],
    roleLabel: 'owner',
    shopId: 'shop_1',
  };

  return {
    cur: ownerAccount.id,
    userType: 'shopkeeper',
    activeShopId: 'shop_1',
    personalAccountId: ownerAccount.id,
    defaultSalaryRule,
    businessProfile: profile,
    shops: [
      {
        id: 'shop_1',
        name: displayName,
        ownerPhone: '',
        ownerAccountId: ownerAccount.id,
        defaultSalaryRule,
      },
    ],
    accts: [ownerAccount],
  };
}

function findLegacyIsolatedRootForType(typeKey: string): RootState | null {
  try {
    const legacyPrefix = `${BIZ_PAYROLL_PREFIX}${typeKey}__`;
    let best: RootState | null = null;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(legacyPrefix)) continue;
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as RootState;
      if (parsed && Array.isArray(parsed.accts) && parsed.accts.length > 0) {
        if (!best || parsed.accts.length > best.accts.length) {
          best = parsed;
        }
      }
    }
    return best;
  } catch {
    return null;
  }
}

export function loadIsolatedPayrollRoot(
  bizKey: string,
  profile: BusinessSetupProfile,
  defaultSalaryRule: SalaryRule
): RootState {
  try {
    const raw = localStorage.getItem(`${BIZ_PAYROLL_PREFIX}${bizKey}`);
    if (raw) {
      const parsed = JSON.parse(raw) as RootState;
      if (parsed && Array.isArray(parsed.accts) && parsed.accts.length > 0) {
        return {
          ...parsed,
          userType: 'shopkeeper',
          defaultSalaryRule: parsed.defaultSalaryRule || defaultSalaryRule,
          businessProfile: profile,
        };
      }
    }

    // Seamless migration: rescue legacy staff ONLY for unlinked type-based keys (never leak Shop 1 into a brand-new Shop 2)
    if (!bizKey.startsWith('shop_')) {
      const legacy = findLegacyIsolatedRootForType(bizKey);
      if (legacy) {
        const migrated: RootState = {
          ...legacy,
          userType: 'shopkeeper',
          defaultSalaryRule: legacy.defaultSalaryRule || defaultSalaryRule,
          businessProfile: profile,
        };
        saveIsolatedPayrollRoot(bizKey, migrated);
        return migrated;
      }
    }
  } catch {
    // ignore storage errors
  }
  const fresh = createFreshBusinessPayrollRoot(profile, defaultSalaryRule);
  saveIsolatedPayrollRoot(bizKey, fresh);
  return fresh;
}

export function saveIsolatedPayrollRoot(
  bizKey: string,
  state: RootState
): void {
  try {
    localStorage.setItem(
      `${BIZ_PAYROLL_PREFIX}${bizKey}`,
      JSON.stringify(state)
    );
  } catch {
    // ignore storage quota errors
  }
}
