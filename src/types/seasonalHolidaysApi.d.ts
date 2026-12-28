declare module '*api/seasonal-holidays.js' {
  export function normalizeDateKey(raw: unknown): string | null;
  export function addUtcDaysToDateKey(
    dateKey: string,
    deltaDays: number
  ): string | null;
  export function buildThreeDayEidWindow(
    eidHolidayDates: readonly unknown[]
  ): string[] | null;
  export function parseIdulfitriFromGoogleIcs(icsText: unknown): {
    confirmedByYear: Record<string, string[]>;
    tentativeByYear: Record<string, string[]>;
  };
  export function parseIdulfitriFromTanggalMerahJson(
    payload: unknown,
    yearKey?: string
  ): string[] | null;
  export function resolveDynamicIdulfitriMap(referenceYear?: number): Promise<{
    idulfitriByYear: Record<string, string[]>;
    source: string;
    updatedAt: string;
  }>;
}
