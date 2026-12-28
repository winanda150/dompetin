import { describe, expect, it } from 'vitest';
import {
  formatBirthDateId,
  getMsUntilNextLocalMidnight,
  isHijriIdulfitriDate,
  isValidBirthDateString,
  normalizeBirthDate,
  resolveAvatarTheme,
} from '../seasonalTheme';

describe('seasonalTheme & lencana avatar v1.3.0', () => {
  it('memvalidasi dan memformat birthDate YYYY-MM-DD secara akurat', () => {
    const ref = new Date(2026, 11, 28, 12, 0, 0);
    expect(isValidBirthDateString('1998-05-14', ref)).toBe(true);
    expect(isValidBirthDateString('2024-02-29', ref)).toBe(true); // 2024 kabisat
    expect(isValidBirthDateString('2025-02-29', ref)).toBe(false); // 2025 bukan kabisat
    expect(isValidBirthDateString('2026-12-29', ref)).toBe(false); // masa depan
    expect(isValidBirthDateString('1998/05/14', ref)).toBe(false);

    expect(normalizeBirthDate(' 1998-05-14 ')).toBe('1998-05-14');
    expect(normalizeBirthDate('invalid')).toBeNull();
    expect(normalizeBirthDate('')).toBeNull();

    expect(formatBirthDateId('1998-05-14', 'long')).toBe('14 Mei 1998');
    expect(formatBirthDateId('1998-05-14', 'short')).toBe('14 Mei 1998');
    expect(formatBirthDateId(null)).toBe('');
  });

  it('mengaktifkan Happy Birthday (Prioritas 1) tepat 1 hari pada tanggal lahir lokal dan mengalahkan tema lain', () => {
    // 25 Desember adalah Hari Natal sekaligus ulang tahun pengguna -> Happy Birthday menang
    const christmasBirthday = new Date(2026, 11, 25, 0, 1, 0);
    const theme = resolveAvatarTheme({
      birthDate: '1998-12-25',
      role: 'developer',
      referenceDate: christmasBirthday,
    });
    expect(theme).toEqual({
      id: 'birthday',
      badgeLabel: 'Happy Birthday',
      isThemed: true,
    });

    // Keesokan harinya 26 Desember -> Happy Birthday dan Natal nonaktif, akun developer kembali ke mahkota Developer
    const nextDay = new Date(2026, 11, 26, 0, 0, 5);
    expect(
      resolveAvatarTheme({
        birthDate: '1998-12-25',
        role: 'developer',
        referenceDate: nextDay,
      })
    ).toEqual({
      id: 'developer',
      badgeLabel: 'Developer',
      isThemed: true,
    });
  });

  it('mengikuti rentang resmi SKB 3 Menteri untuk Idulfitri 2026 (20–22 Mar) & 2027 (9–11 Mar), serta override & fallback 1–3 Syawal 2028+', () => {
    // 2026: 20–22 Maret 2026 aktif, 19 & 23 Maret tidak aktif
    expect(
      resolveAvatarTheme({
        referenceDate: new Date(2026, 2, 19, 23, 59, 0),
      }).id
    ).toBe('standard');
    for (const day of [20, 21, 22]) {
      expect(
        resolveAvatarTheme({
          referenceDate: new Date(2026, 2, day, 12, 0, 0),
        })
      ).toEqual({
        id: 'idulfitri',
        badgeLabel: 'Idulfitri',
        isThemed: true,
      });
    }
    expect(
      resolveAvatarTheme({
        referenceDate: new Date(2026, 2, 23, 0, 0, 1),
      }).id
    ).toBe('standard');

    // 2027: 9–11 Maret 2027 aktif
    for (const day of [9, 10, 11]) {
      expect(
        resolveAvatarTheme({
          referenceDate: new Date(2027, 2, day, 9, 0, 0),
        }).id
      ).toBe('idulfitri');
    }
    expect(
      resolveAvatarTheme({
        referenceDate: new Date(2027, 2, 12, 0, 0, 0),
      }).id
    ).toBe('standard');

    // Override appConfig untuk tahun 2028+
    const customConfig = {
      idulfitriByYear: {
        '2028': ['2028-02-26', '2028-02-27', '2028-02-28'],
      },
    };
    expect(
      resolveAvatarTheme({
        referenceDate: new Date(2028, 1, 27, 10, 0, 0),
        holidayConfig: customConfig,
      }).id
    ).toBe('idulfitri');
    // Jika override tersedia untuk tahun tersebut, tanggal di luar override tidak aktif
    expect(
      resolveAvatarTheme({
        referenceDate: new Date(2028, 1, 29, 10, 0, 0),
        holidayConfig: customConfig,
      }).id
    ).toBe('standard');

    // Tanpa override, fallback kalender Hijriah Umm al-Qura 1–3 Syawal berjalan konsisten (1449 H -> Feb 2028)
    const foundHijri2028Days: number[] = [];
    for (let d = 24; d <= 29; d += 1) {
      if (isHijriIdulfitriDate(2028, 2, d)) {
        foundHijri2028Days.push(d);
      }
    }
    expect(foundHijri2028Days).toHaveLength(3);
  });

  it('mengaktifkan tema Hari Natal (24–25 Des), Tahun Baru dinamis (31 Des – 1 Jan), dan 17 Agustus (16–18 Agu)', () => {
    // Hari Natal: 24-25 Desember
    expect(
      resolveAvatarTheme({ referenceDate: new Date(2026, 11, 24, 0, 0, 0) })
    ).toEqual({
      id: 'natal',
      badgeLabel: 'Edisi Natal',
      isThemed: true,
    });
    expect(
      resolveAvatarTheme({ referenceDate: new Date(2026, 11, 25, 23, 59, 0) }).id
    ).toBe('natal');

    // Tahun Baru: 31 Des 2026 -> plakat 2027; 1 Jan 2027 -> plakat 2027; 31 Des 2028 -> plakat 2029
    expect(
      resolveAvatarTheme({ referenceDate: new Date(2026, 11, 31, 18, 0, 0) })
    ).toEqual({
      id: 'tahun_baru',
      badgeLabel: 'Tahun Baru',
      plaqueYear: 2027,
      isThemed: true,
    });
    expect(
      resolveAvatarTheme({ referenceDate: new Date(2027, 0, 1, 8, 0, 0) })
    ).toEqual({
      id: 'tahun_baru',
      badgeLabel: 'Tahun Baru',
      plaqueYear: 2027,
      isThemed: true,
    });
    expect(
      resolveAvatarTheme({ referenceDate: new Date(2028, 11, 31, 23, 59, 0) })
    ).toEqual({
      id: 'tahun_baru',
      badgeLabel: 'Tahun Baru',
      plaqueYear: 2029,
      isThemed: true,
    });
    expect(
      resolveAvatarTheme({ referenceDate: new Date(2027, 0, 2, 0, 0, 0) }).id
    ).toBe('standard');

    // 17 Agustus: 16–18 Agustus
    expect(
      resolveAvatarTheme({ referenceDate: new Date(2027, 7, 15, 23, 59, 0) }).id
    ).toBe('standard');
    for (const day of [16, 17, 18]) {
      expect(
        resolveAvatarTheme({ referenceDate: new Date(2027, 7, day, 12, 0, 0) })
      ).toEqual({
        id: 'kemerdekaan',
        badgeLabel: '17 Agustus',
        isThemed: true,
      });
    }
    expect(
      resolveAvatarTheme({ referenceDate: new Date(2027, 7, 19, 0, 0, 0) }).id
    ).toBe('standard');
  });

  it('menghormati urutan prioritas: Developer hanya sebagai fallback di luar tanggal tema musiman/ulang tahun', () => {
    const independenceDay = new Date(2026, 7, 17, 10, 0, 0);
    expect(
      resolveAvatarTheme({
        role: 'developer',
        referenceDate: independenceDay,
      }).id
    ).toBe('kemerdekaan');

    const regularDay = new Date(2026, 9, 10, 10, 0, 0);
    expect(
      resolveAvatarTheme({
        role: 'developer',
        referenceDate: regularDay,
      })
    ).toEqual({
      id: 'developer',
      badgeLabel: 'Developer',
      isThemed: true,
    });
    expect(
      resolveAvatarTheme({
        role: null,
        referenceDate: regularDay,
      })
    ).toEqual({
      id: 'standard',
      badgeLabel: null,
      isThemed: false,
    });
  });

  it('menghitung durasi timer pergantian tengah malam lokal (WIB / WITA / WIT) dengan akurat', () => {
    const lateNight = new Date(2026, 11, 25, 23, 59, 30, 0);
    const ms = getMsUntilNextLocalMidnight(lateNight);
    expect(ms).toBeGreaterThanOrEqual(30000);
    expect(ms).toBeLessThanOrEqual(30200);
  });
});
