export type BudgetHealthState = 'normal' | 'warning' | 'exceeded' | 'unbounded';

export interface BudgetStatusSummary {
  state: BudgetHealthState;
  label: 'Aman' | 'Mendekati batas' | 'Melewati batas' | 'Tanpa batas';
  percentage: number;
  progressWidth: number;
  remaining: number | null;
}

function formatThousandDots(absInteger: number): string {
  return Math.trunc(absInteger)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatRupiah(amount: number): string {
  if (!Number.isFinite(amount)) {
    return 'Rp 0';
  }
  const rounded = Math.round(amount);
  const absFormatted = formatThousandDots(Math.abs(rounded));
  if (rounded < 0) {
    return `-Rp ${absFormatted}`;
  }
  return `Rp ${absFormatted}`;
}

export function formatSignedRupiah(
  amount: number,
  direction: 'income' | 'expense' | 'transfer' | 'net'
): string {
  if (!Number.isFinite(amount)) {
    return 'Rp 0';
  }
  const rounded = Math.round(amount);
  const absFormatted = formatThousandDots(Math.abs(rounded));

  if (direction === 'income') {
    return `+Rp ${absFormatted}`;
  }
  if (direction === 'expense') {
    return `-Rp ${absFormatted}`;
  }
  if (direction === 'transfer') {
    return `Rp ${absFormatted}`;
  }

  if (rounded > 0) {
    return `+Rp ${absFormatted}`;
  }
  if (rounded < 0) {
    return `-Rp ${absFormatted}`;
  }
  return 'Rp 0';
}

export function parseRupiahInput(raw: string): number {
  const digitsOnly = raw.replace(/[^\d]/g, '');
  if (!digitsOnly) {
    return 0;
  }
  const parsed = Number.parseInt(digitsOnly, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return 0;
  }
  return Math.min(parsed, 1_000_000_000_000);
}

export function formatNominalInputDisplay(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) {
    return '';
  }
  return formatThousandDots(Math.round(amount));
}

export function getBudgetStatus(spent: number, limit: number | null): BudgetStatusSummary {
  const safeSpent = Math.max(0, Math.round(spent));
  if (limit === null || limit <= 0) {
    return {
      state: 'unbounded',
      label: 'Tanpa batas',
      percentage: 0,
      progressWidth: 0,
      remaining: null,
    };
  }

  const safeLimit = Math.round(limit);
  const exactRatio = (safeSpent / safeLimit) * 100;
  const percentage = Math.round(exactRatio);
  const progressWidth = Math.min(100, Math.max(0, exactRatio));
  const remaining = safeLimit - safeSpent;

  if (exactRatio >= 100) {
    return {
      state: 'exceeded',
      label: 'Melewati batas',
      percentage,
      progressWidth: 100,
      remaining,
    };
  }

  if (exactRatio >= 85) {
    return {
      state: 'warning',
      label: 'Mendekati batas',
      percentage,
      progressWidth,
      remaining,
    };
  }

  return {
    state: 'normal',
    label: 'Aman',
    percentage,
    progressWidth,
    remaining,
  };
}

export function calculateNetCashflow(totalIncome: number, totalSpent: number): {
  net: number;
  status: 'surplus' | 'defisit' | 'seimbang';
} {
  const net = Math.round(totalIncome) - Math.round(totalSpent);
  if (net > 0) {
    return { net, status: 'surplus' };
  }
  if (net < 0) {
    return { net, status: 'defisit' };
  }
  return { net: 0, status: 'seimbang' };
}

export function validatePositiveNominal(amount: number): string | null {
  if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount <= 0) {
    return 'Masukkan nominal lebih dari Rp 0 sebelum menyimpan.';
  }
  if (amount > 1_000_000_000_000) {
    return 'Nominal melebihi batas maksimum pencatatan.';
  }
  return null;
}

export function validateTransferRequest(
  fromWalletId: string,
  toWalletId: string,
  amount: number,
  sourceBalance?: number
): string | null {
  if (!fromWalletId || !toWalletId) {
    return 'Pilih dompet asal dan dompet tujuan terlebih dulu.';
  }
  if (fromWalletId === toWalletId) {
    return 'Dompet tujuan harus berbeda dari dompet asal.';
  }
  const amountError = validatePositiveNominal(amount);
  if (amountError) {
    return amountError;
  }
  if (typeof sourceBalance === 'number' && amount > sourceBalance) {
    return 'Saldo dompet asal tidak mencukupi untuk nominal pindah saldo ini.';
  }
  return null;
}
