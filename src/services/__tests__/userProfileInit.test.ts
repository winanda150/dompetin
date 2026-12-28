import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockDoc, mockUpdateDoc, mockTimestampNow } = vi.hoisted(() => ({
  mockDoc: vi.fn((_db: unknown, col: string, uid: string) => ({
    path: `${col}/${uid}`,
  })),
  mockUpdateDoc: vi.fn(() => Promise.resolve()),
  mockTimestampNow: vi.fn(() => ({ seconds: 1798483200, nanoseconds: 0 })),
}));

vi.mock('firebase/firestore', async () => {
  const actual = await vi.importActual<typeof import('firebase/firestore')>(
    'firebase/firestore'
  );
  return {
    ...actual,
    doc: mockDoc,
    updateDoc: mockUpdateDoc,
    Timestamp: {
      ...actual.Timestamp,
      now: mockTimestampNow,
    },
  };
});

vi.mock('../../config/firebase', () => ({
  db: { mocked: true },
  isFirebaseConfigured: true,
}));

import {
  buildMissingUserProfileFields,
  resetUserProfileBackfillCacheForTests,
  syncMissingUserProfileFields,
} from '../userProfileInit';

describe('buildMissingUserProfileFields & syncMissingUserProfileFields', () => {
  beforeEach(() => {
    resetUserProfileBackfillCacheForTests();
    mockDoc.mockClear();
    mockUpdateDoc.mockClear();
    mockUpdateDoc.mockResolvedValue(undefined);
    mockTimestampNow.mockClear();
  });

  it('mengisi field baru (role, birthDate) pada dokumen pengguna lama yang belum memilikinya', () => {
    const legacyDoc = {
      uid: 'u1',
      displayName: 'Budi',
      email: 'budi@example.com',
      currency: 'IDR',
      authProvider: 'google.com',
      createdAt: new Date('2025-01-01'),
    };

    expect(buildMissingUserProfileFields(legacyDoc)).toEqual({
      role: null,
      birthDate: null,
    });
  });

  it('tidak menimpa nilai role atau birthDate yang sudah ada', () => {
    const withDeveloperRole = {
      uid: 'u1',
      displayName: 'Dev',
      email: 'dev@example.com',
      currency: 'IDR',
      authProvider: 'password',
      role: 'developer',
      createdAt: new Date('2025-01-01'),
    };

    expect(buildMissingUserProfileFields(withDeveloperRole)).toEqual({
      birthDate: null,
    });

    const withBirthDateOnly = {
      uid: 'u1',
      displayName: 'Raka',
      email: 'raka@example.com',
      currency: 'IDR',
      authProvider: 'password',
      birthDate: '1999-08-17',
      createdAt: new Date('2025-01-01'),
    };

    expect(buildMissingUserProfileFields(withBirthDateOnly)).toEqual({
      role: null,
    });
  });

  it('mengembalikan null jika seluruh field schema sudah lengkap', () => {
    const upToDateDoc = {
      uid: 'u1',
      displayName: 'Raka',
      email: 'raka@example.com',
      currency: 'IDR',
      authProvider: 'google.com',
      role: null,
      birthDate: null,
      createdAt: new Date('2025-01-01'),
    };

    expect(buildMissingUserProfileFields(upToDateDoc)).toBeNull();
  });

  it('menjalankan updateDoc otomatis satu kali per kombinasi field hilang dan aman saat error', async () => {
    const legacyDoc = {
      uid: 'u-old',
      displayName: 'Pengguna Lama',
      email: 'lama@example.com',
      currency: 'IDR',
      authProvider: 'google.com',
      createdAt: new Date('2025-01-01'),
    };

    const patched = await syncMissingUserProfileFields('u-old', legacyDoc);
    expect(patched).toEqual({ role: null, birthDate: null });
    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
    expect(mockUpdateDoc).toHaveBeenCalledWith(
      { path: 'users/u-old' },
      {
        role: null,
        birthDate: null,
        updatedAt: { seconds: 1798483200, nanoseconds: 0 },
      }
    );

    // Pemanggilan ulang dengan dokumen yang sama tidak mengirim write berulang
    await syncMissingUserProfileFields('u-old', legacyDoc);
    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);

    // Bila updateDoc gagal (mis. jaringan/rules sebelum publish), cache percobaan dibersihkan
    // agar pemanggilan berikutnya tetap bisa mencoba ulang tanpa memblokir login
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    resetUserProfileBackfillCacheForTests();
    mockUpdateDoc.mockRejectedValueOnce(new Error('permission-denied'));
    await expect(
      syncMissingUserProfileFields('u-old', {
        ...legacyDoc,
        role: 'developer',
      })
    ).resolves.toEqual({ birthDate: null });
    expect(warnSpy).toHaveBeenCalledTimes(1);

    mockUpdateDoc.mockResolvedValueOnce(undefined);
    await expect(
      syncMissingUserProfileFields('u-old', {
        ...legacyDoc,
        role: 'developer',
      })
    ).resolves.toEqual({ birthDate: null });
    expect(mockUpdateDoc).toHaveBeenCalledTimes(3);
    warnSpy.mockRestore();
  });
});
