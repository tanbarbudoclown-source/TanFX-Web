import { expect, test } from '@playwright/test';
import {
  clearOfflineAccessGrant,
  OFFLINE_ACCESS_GRACE_MS,
  readOfflineAccessGrant,
  saveOfflineAccessGrant,
} from '../src/auth/offlineAccess';

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

test('allows a previously approved account offline for up to 30 days', () => {
  const storage = memoryStorage();
  const verifiedAt = 1_800_000_000_000;
  saveOfflineAccessGrant('buyer-1', 'member', verifiedAt, storage);

  expect(readOfflineAccessGrant('buyer-1', verifiedAt + OFFLINE_ACCESS_GRACE_MS, storage)).toEqual({
    uid: 'buyer-1',
    role: 'member',
    verifiedAt,
    expiresAt: verifiedAt + OFFLINE_ACCESS_GRACE_MS,
  });
  expect(readOfflineAccessGrant('buyer-1', verifiedAt + OFFLINE_ACCESS_GRACE_MS + 1, storage)).toBeNull();
});

test('rejects another account, a future timestamp, and a cleared grant', () => {
  const storage = memoryStorage();
  const verifiedAt = 1_800_000_000_000;
  saveOfflineAccessGrant('buyer-1', 'admin', verifiedAt, storage);

  expect(readOfflineAccessGrant('buyer-2', verifiedAt + 1000, storage)).toBeNull();
  expect(readOfflineAccessGrant('buyer-1', verifiedAt - 1, storage)).toBeNull();
  clearOfflineAccessGrant('buyer-1', storage);
  expect(readOfflineAccessGrant('buyer-1', verifiedAt + 1000, storage)).toBeNull();
});
