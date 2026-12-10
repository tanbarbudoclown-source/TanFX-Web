export const OFFLINE_ACCESS_GRACE_MS = 30 * 24 * 60 * 60 * 1000;

export type OfflineAccessRole = 'admin' | 'member';

export interface OfflineAccessGrant {
  uid: string;
  role: OfflineAccessRole;
  verifiedAt: number;
  expiresAt: number;
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const grantKey = (uid: string) => `tan-fx-offline-access:${uid}`;

function browserStorage(): KeyValueStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function saveOfflineAccessGrant(
  uid: string,
  role: OfflineAccessRole,
  now = Date.now(),
  storage = browserStorage(),
): void {
  if (!storage || !uid || !Number.isFinite(now)) return;
  try {
    storage.setItem(grantKey(uid), JSON.stringify({ uid, role, verifiedAt: now }));
  } catch {
    // TAN FX remains usable in the current online session if storage is unavailable.
  }
}

export function readOfflineAccessGrant(
  uid: string,
  now = Date.now(),
  storage = browserStorage(),
): OfflineAccessGrant | null {
  if (!storage || !uid || !Number.isFinite(now)) return null;
  try {
    const raw = storage.getItem(grantKey(uid));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    const value = parsed as Partial<OfflineAccessGrant>;
    if (
      value.uid !== uid ||
      (value.role !== 'admin' && value.role !== 'member') ||
      typeof value.verifiedAt !== 'number' ||
      !Number.isFinite(value.verifiedAt)
    ) return null;

    const age = now - value.verifiedAt;
    if (age < 0 || age > OFFLINE_ACCESS_GRACE_MS) return null;
    return {
      uid,
      role: value.role,
      verifiedAt: value.verifiedAt,
      expiresAt: value.verifiedAt + OFFLINE_ACCESS_GRACE_MS,
    };
  } catch {
    return null;
  }
}

export function clearOfflineAccessGrant(uid: string, storage = browserStorage()): void {
  if (!storage || !uid) return;
  try {
    storage.removeItem(grantKey(uid));
  } catch {
    // Ignore unavailable storage; online Firestore status remains authoritative.
  }
}
