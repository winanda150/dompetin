import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useFinance } from '../context/FinanceContext';
import { useAppNavigation } from '../context/NavigationContext';
import type { SavingGoal } from '../types/finance';
import {
  formatNominalInputDisplay,
  formatRupiah,
  parseRupiahInput,
  validatePositiveNominal,
} from '../utils/formatCurrency';
import { Icon } from './Icon';
import { ModalDialog } from './ModalDialog';
import { SelectInput } from './SelectInput';

const QUICK_DEPOSIT_AMOUNTS = [
  { label: '+100rb', value: 100000 },
  { label: '+250rb', value: 250000 },
  { label: '+500rb', value: 500000 },
  { label: '+1jt', value: 1000000 },
];

interface GoalDepositModalProps {
  goal: SavingGoal | null;
  open: boolean;
  onClose: () => void;
}

export function GoalDepositModal({
  goal,
  open,
  onClose,
}: GoalDepositModalProps) {
  const { wallets, depositGoal } = useFinance();
  const { navigateTo } = useAppNavigation();
  const [amount, setAmount] = useState<number>(0);
  const [walletId, setWalletId] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const amountInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setAmount(0);
      setWalletId(wallets[0]?.id || '');
      setErrorMsg(null);
      setSubmitting(false);
    }
  }, [open, wallets]);

  if (!goal) {
    return null;
  }

  const remainingToTarget = Math.max(0, goal.targetAmount - goal.currentAmount);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nominalError = validatePositiveNominal(amount);
    if (nominalError) {
      setErrorMsg(nominalError);
      amountInputRef.current?.focus();
      return;
    }
    if (!walletId) {
      setErrorMsg('Pilih sumber dompet untuk setoran ini.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await depositGoal({
        goalId: goal.id,
        walletId,
        amount,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan setoran tabungan.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={`Tambah ke ${goal.title}`}
      subtitle={`Terkumpul ${formatRupiah(goal.currentAmount)} dari ${formatRupiah(goal.targetAmount)}`}
    >
      {wallets.length === 0 ? (
        <div className="space-y-4 text-center">
          <p className="text-body-md text-on-surface-variant">
            Anda belum memiliki dompet aktif untuk dijadikan sumber setoran tabungan.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              navigateTo('dompet');
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container"
          >
            <Icon name="add_card" size={18} />
            <span>Tambah dompet pertama</span>
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div>
            <label
              htmlFor="goal-deposit-amount"
              className="block text-label-lg text-on-surface"
            >
              Nominal setoran
            </label>
            <div className="mt-1.5 flex items-center rounded-md border border-outline-variant/60 bg-surface-container-low px-3.5 focus-within:border-primary">
              <span className="font-display text-title-md text-on-surface-variant">
                Rp
              </span>
              <input
                ref={amountInputRef}
                id="goal-deposit-amount"
                type="text"
                inputMode="numeric"
                autoFocus
                placeholder="0"
                value={formatNominalInputDisplay(amount)}
                onChange={(e) => {
                  setAmount(parseRupiahInput(e.target.value));
                  if (errorMsg) setErrorMsg(null);
                }}
                className="min-h-[48px] w-full bg-transparent px-2.5 font-display text-headline-md tabular-nums text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none"
              />
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {QUICK_DEPOSIT_AMOUNTS.map((chip) => (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() => {
                    setAmount((prev) => prev + chip.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  className="min-h-[44px] rounded-full border border-outline-variant/50 bg-surface-container-low px-3.5 py-2 text-label-lg tabular-nums text-on-surface transition-colors duration-state ease-state hover:border-primary hover:bg-primary/10 hover:text-primary"
                >
                  {chip.label}
                </button>
              ))}
              {remainingToTarget > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setAmount(remainingToTarget);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  className="min-h-[44px] rounded-full border border-secondary/40 bg-secondary-container/20 px-3.5 py-2 text-label-lg text-secondary transition-colors duration-state ease-state hover:bg-secondary-container/35"
                >
                  Lunasi sisa ({formatRupiah(remainingToTarget)})
                </button>
              ) : null}
            </div>
          </div>

          <div>
            <label
              htmlFor="goal-deposit-wallet"
              className="block text-label-lg text-on-surface"
            >
              Sumber dompet
            </label>
            <SelectInput
              id="goal-deposit-wallet"
              value={walletId}
              onChange={(e) => {
                setWalletId(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              wrapperClassName="mt-1.5"
              className="min-h-[48px] w-full rounded-md border border-outline-variant/60 bg-surface-container-low pl-3.5 text-body-lg text-on-surface focus:border-primary focus:outline-none"
            >
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({formatRupiah(w.balance)})
                </option>
              ))}
            </SelectInput>
          </div>

          {errorMsg ? (
            <p
              role="alert"
              className="rounded-md bg-error-container px-3.5 py-2.5 text-body-md text-error-on-container"
            >
              {errorMsg}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[44px] rounded-md border border-outline-variant/60 px-4 py-2.5 text-label-lg text-on-surface transition-colors duration-state ease-state hover:bg-surface-container-low"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container disabled:opacity-60"
            >
              <Icon name="savings" size={18} />
              <span>{submitting ? 'Menyimpan...' : 'Simpan setoran'}</span>
            </button>
          </div>
        </form>
      )}
    </ModalDialog>
  );
}
