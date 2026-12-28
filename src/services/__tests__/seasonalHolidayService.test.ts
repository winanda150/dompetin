// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildThreeDayEidWindow,
  parseIdulfitriFromGoogleIcs,
  parseIdulfitriFromTanggalMerahJson,
} from '../../../api/seasonal-holidays.js';
import {
  fetchAutoSeasonalHolidays,
  readCachedAutoSeasonalHolidays,
} from '../seasonalHolidayService';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
}

describe('api/seasonal-holidays & seasonalHolidayService', () => {
  beforeEach(() => {
    const memoryStorage = createMemoryStorage();
    Object.defineProperty(window, 'localStorage', {
      value: memoryStorage,
      configurable: true,
    });
    vi.restoreAllMocks();
    Object.defineProperty(window.navigator, 'onLine', {
      value: true,
      configurable: true,
    });
  });

  it('membentuk jendela 3 hari [H-1, Hari 1, Hari 2] termasuk lintas bulan kabisat', () => {
    expect(buildThreeDayEidWindow(['2026-03-21', '2026-03-22'])).toEqual([
      '2026-03-20',
      '2026-03-21',
      '2026-03-22',
    ]);
    // Kabisat 2028: 1 Maret mundur 1 hari menjadi 29 Februari
    expect(buildThreeDayEidWindow(['2028-03-01', '2028-03-02'])).toEqual([
      '2028-02-29',
      '2028-03-01',
      '2028-03-02',
    ]);
  });

  it('memisahkan entri Hari Idul Fitri terkonfirmasi vs (belum pasti) pada Google Calendar ICS', () => {
    const sampleIcs = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'DTSTART;VALUE=DATE:20260321',
      'SUMMARY:Hari Idul Fitri',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'DTSTART;VALUE=DATE:20260322',
      'SUMMARY:Hari Idul Fitri',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'DTSTART;VALUE=DATE:20260324',
      'SUMMARY:Cuti Bersama Idul Fitri',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'DTSTART;VALUE=DATE:20270310',
      'SUMMARY:Hari Idul Fitri (belum pasti)',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'DTSTART;VALUE=DATE:20270311',
      'SUMMARY:Hari Idul Fitri (belum pasti)',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'DTSTART;VALUE=DATE:20300205',
      'SUMMARY:Hari Idul Fitri',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'DTSTART;VALUE=DATE:20300206',
      'SUMMARY:Hari Idul Fitri',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\n');

    expect(parseIdulfitriFromGoogleIcs(sampleIcs)).toEqual({
      confirmedByYear: {
        '2026': ['2026-03-20', '2026-03-21', '2026-03-22'],
        '2030': ['2030-02-04', '2030-02-05', '2030-02-06'],
      },
      tentativeByYear: {
        '2027': ['2027-03-09', '2027-03-10', '2027-03-11'],
      },
    });
  });

  it('mengekstrak Hari Raya Idul Fitri resmi dari payload SKB 3 Menteri (holiday vs leave)', () => {
    const payload = {
      data: [
        { date: '2026-03-20', name: 'Hari Raya Idul Fitri 1447 Hijriyah', type: 'leave' },
        { date: '2026-03-21', name: 'Hari Raya Idul Fitri 1447 Hijriyah', type: 'holiday' },
        { date: '2026-03-22', name: 'Hari Raya Idul Fitri 1447 Hijriyah', type: 'holiday' },
        { date: '2026-03-23', name: 'Hari Raya Idul Fitri 1447 Hijriyah', type: 'leave' },
      ],
    };

    expect(parseIdulfitriFromTanggalMerahJson(payload, '2026')).toEqual([
      '2026-03-20',
      '2026-03-21',
      '2026-03-22',
    ]);
  });

  it('mengambil jadwal otomatis dari /api/seasonal-holidays dan menyimpannya ke localStorage', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      headers: { get: () => 'application/json; charset=utf-8' },
      json: async () => ({
        idulfitriByYear: {
          '2030': ['2030-02-04', '2030-02-05', '2030-02-06'],
        },
        source: 'live-calendar-sync',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const first = await fetchAutoSeasonalHolidays();
    expect(first).toEqual({
      idulfitriByYear: {
        '2030': ['2030-02-04', '2030-02-05', '2030-02-06'],
      },
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Pemanggilan berikutnya menggunakan cache localStorage yang masih segar
    const second = await fetchAutoSeasonalHolidays();
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(readCachedAutoSeasonalHolidays().isFresh).toBe(true);
  });
});
