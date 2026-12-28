const GOOGLE_ID_HOLIDAYS_ICS_URL =
  'https://calendar.google.com/calendar/ical/id.indonesian%23holiday%40group.v.calendar.google.com/public/basic.ics';
const TANGGAL_MERAH_API_URL = 'https://tanggalmerah.upset.dev/api/holidays';
const UPSTREAM_TIMEOUT_MS = 4500;

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function normalizeDateKey(raw) {
  if (typeof raw !== 'string') return null;
  const match = raw.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!match) return null;
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() + 1 !== month ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function addUtcDaysToDateKey(dateKey, deltaDays) {
  const parts = normalizeDateKey(dateKey);
  if (!parts) return null;
  const [y, m, d] = parts.split('-').map((v) => Number.parseInt(v, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

/**
 * Mengubah tanggal resmi Hari Idulfitri (biasanya 1-2 hari) menjadi
 * jendela 3 hari [H-1 Cuti Bersama, Hari 1, Hari 2] sesuai desain tema Dompetin.
 */
export function buildThreeDayEidWindow(eidHolidayDates) {
  const uniqueSorted = Array.from(
    new Set(eidHolidayDates.map(normalizeDateKey).filter(Boolean))
  ).sort();
  if (uniqueSorted.length === 0) return null;

  const firstDay = uniqueSorted[0];
  const prevDay = addUtcDaysToDateKey(firstDay, -1);
  const secondDay =
    uniqueSorted[1] ?? addUtcDaysToDateKey(firstDay, 1);

  return Array.from(new Set([prevDay, firstDay, secondDay].filter(Boolean))).sort();
}

/**
 * Mengekstrak tanggal "Hari Idul Fitri" dari feed resmi Google Calendar ICS Indonesia.
 * Memisahkan entri resmi vs "(belum pasti)" agar entri terkonfirmasi selalu diprioritaskan.
 */
export function parseIdulfitriFromGoogleIcs(icsText) {
  if (typeof icsText !== 'string' || !icsText) {
    return { confirmedByYear: {}, tentativeByYear: {} };
  }

  const unfolded = icsText.replace(/\r?\n[ \t]/g, '');
  const blocks = unfolded.split('BEGIN:VEVENT');
  const confirmed = {};
  const tentative = {};

  for (const block of blocks) {
    const dtMatch = block.match(/DTSTART(?:;[^:\r\n]*)?:(\d{4})(\d{2})(\d{2})/);
    const summaryMatch = block.match(/SUMMARY:([^\r\n]+)/);
    if (!dtMatch || !summaryMatch) continue;

    const summary = summaryMatch[1].trim();
    // Hanya ambil Hari Idul Fitri (bukan Cuti Bersama pasca-Lebaran atau Idul Adha)
    if (!/hari\s+idul\s*fitri/i.test(summary) || /cuti\s+bersama/i.test(summary)) {
      continue;
    }

    const year = dtMatch[1];
    const dateKey = normalizeDateKey(`${dtMatch[1]}-${dtMatch[2]}-${dtMatch[3]}`);
    if (!dateKey) continue;

    const target = /belum\s+pasti/i.test(summary) ? tentative : confirmed;
    if (!target[year]) target[year] = [];
    target[year].push(dateKey);
  }

  const toWindowMap = (rawMap) => {
    const result = {};
    for (const [year, dates] of Object.entries(rawMap)) {
      const win = buildThreeDayEidWindow(dates);
      if (win && win.length > 0) {
        result[year] = win;
      }
    }
    return result;
  };

  return {
    confirmedByYear: toWindowMap(confirmed),
    tentativeByYear: toWindowMap(tentative),
  };
}

/**
 * Mengekstrak tanggal Hari Raya Idul Fitri (type === 'holiday') dari API SKB 3 Menteri.
 */
export function parseIdulfitriFromTanggalMerahJson(payload, yearKey) {
  const list = Array.isArray(payload?.data)
    ? payload.data
    : Array.isArray(payload)
      ? payload
      : [];

  const eidDates = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const rawDate = item.date ?? item.holiday_date;
    const rawName = String(item.name ?? item.holiday_name ?? '');
    const isHoliday =
      item.type === 'holiday' ||
      (item.type === undefined && item.is_national_holiday === true);

    if (!isHoliday) continue;
    if (!/idul\s*fitri/i.test(rawName)) continue;

    const dateKey = normalizeDateKey(String(rawDate ?? ''));
    if (dateKey && (!yearKey || dateKey.startsWith(`${yearKey}-`))) {
      eidDates.push(dateKey);
    }
  }

  return buildThreeDayEidWindow(eidDates);
}

async function fetchJsonSafe(url) {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (!res.ok) return null;
  return res.json();
}

async function fetchTextSafe(url) {
  const res = await fetch(url, {
    headers: { Accept: 'text/calendar, text/plain' },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  if (!res.ok) return null;
  return res.text();
}

/**
 * Mengambil jadwal Idulfitri terbaru dari dua sumber publik:
 * 1. API Hari Libur Nasional berbasis SKB 3 Menteri & Sidang Isbat (`tanggalmerah.upset.dev`)
 * 2. Kalender resmi Hari Libur Indonesia dari Google Calendar (`id.indonesian#holiday`)
 */
export async function resolveDynamicIdulfitriMap(referenceYear = new Date().getFullYear()) {
  const targetYears = [String(referenceYear), String(referenceYear + 1)];

  const [icsText, ...skbPayloads] = await Promise.all([
    fetchTextSafe(GOOGLE_ID_HOLIDAYS_ICS_URL).catch(() => null),
    ...targetYears.map((yr) =>
      fetchJsonSafe(`${TANGGAL_MERAH_API_URL}?year=${yr}`).catch(() => null)
    ),
  ]);

  const { confirmedByYear, tentativeByYear } = parseIdulfitriFromGoogleIcs(icsText);
  const skbByYear = {};
  targetYears.forEach((yr, idx) => {
    const win = parseIdulfitriFromTanggalMerahJson(skbPayloads[idx], yr);
    if (win) {
      skbByYear[yr] = win;
    }
  });

  const allYears = new Set([
    ...targetYears,
    ...Object.keys(confirmedByYear),
    ...Object.keys(tentativeByYear),
    ...Object.keys(skbByYear),
  ]);

  const idulfitriByYear = {};
  let hasLiveSource = false;

  for (const yr of allYears) {
    // Prioritas: (1) Google ICS terkonfirmasi tanpa "(belum pasti)" atau SKB API,
    // (2) Google ICS tentatif jika tahun tersebut belum terbit di SKB API.
    const resolved =
      confirmedByYear[yr] ?? skbByYear[yr] ?? tentativeByYear[yr] ?? null;
    if (resolved) {
      idulfitriByYear[yr] = resolved;
      hasLiveSource = true;
    }
  }

  return {
    idulfitriByYear,
    source: hasLiveSource ? 'live-calendar-sync' : 'fallback',
    updatedAt: new Date().toISOString(),
  };
}

export default async function handler(req, res) {
  if (req && req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const result = await resolveDynamicIdulfitriMap();
    res.setHeader(
      'Cache-Control',
      'public, s-maxage=21600, stale-while-revalidate=86400'
    );
    res.status(200).json(result);
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      idulfitriByYear: {},
      source: 'fallback',
      updatedAt: new Date().toISOString(),
    });
  }
}
