import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import savingGoalIllustration from '../../assets/ilustrasi-dompetin.webp';
import {
  EmptyStateCard,
  ErrorStateCard,
} from '../../components/DataStateViews';
import { GoalDepositModal } from '../../components/GoalDepositModal';
import { Icon } from '../../components/Icon';
import { ModalDialog } from '../../components/ModalDialog';
import { useFinance } from '../../context/FinanceContext';
import { useAppNavigation } from '../../context/NavigationContext';
import type { SavingGoal } from '../../types/finance';
import {
  formatNominalInputDisplay,
  formatRupiah,
  parseRupiahInput,
  validatePositiveNominal,
} from '../../utils/formatCurrency';

const GOAL_ICON_OPTIONS = [
  { id: 'shield', label: 'Darurat' },
  { id: 'laptop_mac', label: 'Perangkat' },
  { id: 'flight_takeoff', label: 'Perjalanan' },
  { id: 'school', label: 'Pendidikan' },
  { id: 'home', label: 'Hunian' },
  { id: 'savings', label: 'Tabungan' },
] as const;

export default function TargetTabunganPage() {
  const { goBack } = useAppNavigation();
  const {
    savingGoals,
    loadingData,
    dataError,
    retryListeners,
    addGoal,
  } = useFinance();

  const [depositTarget, setDepositTarget] = useState<SavingGoal | null>(null);
  const [createOpen, setCreateOpen] = useState<boolean>(false);

  const summary = useMemo(() => {
    let totalCollected = 0;
    let totalTarget = 0;
    for (const g of savingGoals) {
      totalCollected += g.currentAmount;
      totalTarget += g.targetAmount;
    }
    const percent =
      totalTarget > 0
        ? Math.min(100, Math.round((totalCollected / totalTarget) * 100))
        : 0;
    return { totalCollected, totalTarget, percent };
  }, [savingGoals]);

  if (loadingData) {
    return null;
  }

  if (dataError) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-headline-lg text-on-surface">
          Target Tabungan
        </h1>
        <ErrorStateCard message={dataError} onRetry={retryListeners} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header Kontekstual: Mobile, Tablet, dan Desktop */}
      <header className="flex items-center justify-between gap-4">
        {/* Mobile & Tablet Back button */}
        <button
          type="button"
          onClick={goBack}
          aria-label="Kembali ke Beranda"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-outline-variant/40 bg-surface-container-lowest text-on-surface-variant transition-colors duration-state ease-state hover:bg-surface-variant sm:h-auto sm:w-auto sm:gap-2 sm:rounded-md sm:border-0 sm:bg-transparent sm:px-1 sm:py-1 sm:text-label-lg sm:hover:bg-transparent sm:hover:text-primary lg:hidden"
        >
          <Icon name="arrow_back" size={20} />
          <span className="hidden sm:inline">Kembali</span>
        </button>

        <span
          aria-hidden="true"
          className="truncate font-display text-title-md text-on-surface sm:text-headline-md lg:hidden"
        >
          Target Tabungan
        </span>

        {/* Desktop Heading */}
        <div className="sr-only lg:not-sr-only lg:flex lg:flex-col lg:gap-1">
          <h1 className="font-display text-headline-lg text-on-surface">
            Target Tabungan
          </h1>
          <p className="text-body-md text-on-surface-variant">
            Pantau progres tujuan finansial Anda dan sisihkan dana secara rutin.
          </p>
        </div>

        <div className="flex shrink-0 items-center">
          {/* Mobile (+) icon button */}
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            aria-label="Buat target tabungan baru"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-on transition-colors duration-state ease-state hover:bg-primary-container sm:hidden"
          >
            <Icon name="add" size={20} />
          </button>

          {/* Tablet Buat target button */}
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="hidden min-h-[42px] items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container sm:inline-flex lg:hidden"
          >
            <Icon name="add_circle" size={18} />
            <span>Buat target</span>
          </button>

          {/* Desktop Buat target baru button */}
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="hidden min-h-[44px] items-center justify-center gap-2 rounded-md bg-primary px-6 py-2.5 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container lg:inline-flex"
          >
            <Icon name="add_circle" size={20} />
            <span>Buat target baru</span>
          </button>
        </div>
      </header>

      {/* Ringkasan Total Tabungan Terkumpul (Sesuai Desain Stitch dengan Ilustrasi) */}
      <section
        aria-label="Ringkasan Tabungan"
        className="flex flex-col gap-2.5 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 shadow-ambient sm:flex-row sm:items-center sm:justify-between sm:gap-6 lg:gap-8"
      >
        {/* Mobile & Tablet layout left/top */}
        <div className="flex flex-1 flex-col gap-2.5 lg:hidden">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-label-sm text-on-surface-variant">
                <span className="sm:hidden">Total Terkumpul</span>
                <span className="hidden sm:inline">
                  Total Terkumpul ({savingGoals.length} Target Aktif)
                </span>
              </span>
              <span className="w-fit rounded-full bg-surface-container-low px-2.5 py-0.5 text-label-sm text-secondary sm:hidden">
                {summary.percent}% tercapai
              </span>
            </div>

            <span className="hidden shrink-0 rounded-full bg-surface-container-low px-3 py-0.5 text-label-sm text-secondary sm:inline-flex">
              {summary.percent}%
            </span>

            <img
              src={savingGoalIllustration}
              alt="Ilustrasi menabung Dompetin"
              width={360}
              height={269}
              loading="lazy"
              decoding="async"
              className="h-16 w-20 shrink-0 rounded-lg object-cover sm:hidden"
            />
          </div>

          <p className="font-display text-display-lg-mobile tabular-nums text-on-surface sm:text-display-lg">
            {formatRupiah(summary.totalCollected)}
          </p>

          <div
            role="progressbar"
            aria-label="Progres gabungan seluruh target tabungan"
            aria-valuenow={summary.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container"
          >
            <div
              className="h-full rounded-full bg-secondary-container transition-all duration-surface-enter"
              style={{ width: `${summary.percent}%` }}
            />
          </div>

          <p className="text-body-md tabular-nums text-on-surface-variant">
            <span className="sm:hidden">
              {summary.totalTarget > 0
                ? `Dari total target ${formatRupiah(summary.totalTarget)} (${savingGoals.length} target aktif)`
                : 'Belum ada target nominal aktif'}
            </span>
            <span className="hidden sm:inline">
              {summary.totalTarget > 0
                ? `dari total target ${formatRupiah(summary.totalTarget)}`
                : 'Belum ada target nominal aktif'}
            </span>
          </p>
        </div>

        {/* Tablet Right Illustration */}
        <img
          src={savingGoalIllustration}
          alt="Ilustrasi menabung Dompetin"
          width={360}
          height={269}
          loading="lazy"
          decoding="async"
          className="hidden h-28 w-36 shrink-0 rounded-xl object-cover sm:block lg:hidden"
        />

        {/* Desktop 3-Part Horizontal Banner */}
        <div className="hidden flex-1 items-center justify-between gap-8 lg:flex">
          <div className="flex flex-col gap-1">
            <span className="text-label-sm text-on-surface-variant">
              Total Tabungan Terkumpul ({savingGoals.length} Target Aktif)
            </span>
            <p className="font-display text-display-lg tabular-nums text-on-surface">
              {formatRupiah(summary.totalCollected)}
            </p>
          </div>

          <div className="flex max-w-xl flex-1 flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-label-sm text-secondary">
                Progres Keseluruhan
              </span>
              <span className="font-mono text-mono-md tabular-nums text-on-surface">
                {summary.totalTarget > 0
                  ? `${summary.percent}% dari ${formatRupiah(summary.totalTarget)}`
                  : 'Belum ada target'}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Progres gabungan seluruh target tabungan desktop"
              aria-valuenow={summary.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-3 w-full overflow-hidden rounded-full bg-surface-container"
            >
              <div
                className="h-full rounded-full bg-secondary-container transition-all duration-surface-enter"
                style={{ width: `${summary.percent}%` }}
              />
            </div>
          </div>

          <img
            src={savingGoalIllustration}
            alt="Ilustrasi menabung Dompetin"
            width={360}
            height={269}
            loading="lazy"
            decoding="async"
            className="h-24 w-36 shrink-0 rounded-xl object-cover"
          />
        </div>
      </section>

      {savingGoals.length === 0 ? (
        <EmptyStateCard
          icon="savings"
          title="Belum ada target tabungan"
          description="Tetapkan tujuan seperti Dana Darurat, perangkat kerja, atau rencana liburan agar tabungan terukur setiap bulan."
          action={
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-label-lg text-primary-on hover:bg-primary-container"
            >
              <Icon name="add" size={19} />
              <span>Buat target baru</span>
            </button>
          }
        />
      ) : (
        <section
          aria-label="Daftar Target Tabungan"
          className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6"
        >
          {savingGoals.map((goal, idx) => {
            const percent = Math.min(
              100,
              Math.round(
                (goal.currentAmount / Math.max(1, goal.targetAmount)) * 100
              )
            );
            const remaining = Math.max(
              0,
              goal.targetAmount - goal.currentAmount
            );
            const completed = goal.currentAmount >= goal.targetAmount;
            const useSecondaryAccent = !completed && idx === 0;
            const spanTabletWide =
              savingGoals.length % 2 === 1 && idx === savingGoals.length - 1;

            const accentBadgeClass = completed
              ? 'bg-primary/12 text-primary'
              : useSecondaryAccent
                ? 'bg-surface-container-low text-secondary'
                : 'bg-surface-container-low text-primary';

            const accentIconTextClass = completed
              ? 'text-primary'
              : useSecondaryAccent
                ? 'text-secondary'
                : 'text-primary';

            const progressBarFillClass = completed
              ? 'bg-primary'
              : useSecondaryAccent
                ? 'bg-secondary-container'
                : 'bg-primary';

            const deadlineText = goal.deadlineLabel
              ? `Target ${goal.deadlineLabel}`
              : 'Target Fleksibel';

            return (
              <article
                key={goal.id}
                className={`flex h-full flex-col justify-between gap-4 rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 shadow-ambient ${
                  spanTabletWide
                    ? 'sm:col-span-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6 lg:col-span-1 lg:flex-col lg:items-stretch lg:justify-between lg:gap-4'
                    : ''
                }`}
              >
                {/* Mobile & Desktop Body + Tablet Body */}
                <div
                  className={`flex flex-col gap-2.5 lg:gap-4 ${
                    spanTabletWide ? 'sm:flex-1 lg:flex-none' : ''
                  }`}
                >
                  {/* Top Row: Mobile [Icon + Title/Deadline + %], Tablet [Title + %], Desktop Row 1 [Icon + %] & Row 2 [Title + Deadline] */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`order-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-low sm:hidden lg:flex lg:h-11 lg:w-11 ${accentIconTextClass}`}
                    >
                      <Icon name={goal.icon || 'savings'} size={21} />
                    </span>

                    <div className="order-2 flex min-w-0 flex-1 flex-col gap-0.5 lg:order-3 lg:w-full lg:flex-none lg:pt-1.5">
                      <h2 className="truncate font-display text-title-md text-on-surface lg:text-headline-md">
                        {goal.title}
                      </h2>
                      <span className="truncate text-label-sm text-on-surface-variant sm:hidden lg:block">
                        {deadlineText}
                      </span>
                    </div>

                    <span
                      className={`order-3 shrink-0 rounded-full px-2.5 py-1 text-label-sm tabular-nums lg:order-2 lg:ml-auto lg:px-3 ${accentBadgeClass}`}
                    >
                      {completed ? 'Tercapai' : `${percent}%`}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div
                    role="progressbar"
                    aria-label={`Progres ${goal.title}`}
                    aria-valuenow={percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-surface-enter ${progressBarFillClass}`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>

                  {/* Mobile Amounts */}
                  <div className="flex items-center justify-between gap-2 sm:hidden">
                    <span className="font-mono text-mono-md tabular-nums text-on-surface">
                      {formatRupiah(goal.currentAmount)}
                    </span>
                    <span className="text-label-sm tabular-nums text-on-surface-variant">
                      dari {formatRupiah(goal.targetAmount)}
                    </span>
                  </div>

                  {/* Tablet Amounts */}
                  <div
                    className={`hidden sm:flex lg:hidden ${
                      spanTabletWide
                        ? 'items-baseline justify-between gap-2'
                        : 'flex-col gap-1'
                    }`}
                  >
                    <span className="font-mono text-mono-lg tabular-nums text-on-surface">
                      {formatRupiah(goal.currentAmount)}
                    </span>
                    <span className="text-body-md tabular-nums text-on-surface-variant">
                      dari {formatRupiah(goal.targetAmount)} • {deadlineText}
                    </span>
                  </div>

                  {/* Desktop Amounts */}
                  <div className="hidden flex-col gap-1 lg:flex">
                    <span className="font-mono text-mono-lg tabular-nums text-on-surface">
                      {formatRupiah(goal.currentAmount)}
                    </span>
                    <span className="text-body-md tabular-nums text-on-surface-variant">
                      dari {formatRupiah(goal.targetAmount)} •{' '}
                      {completed
                        ? 'Target terpenuhi'
                        : `Kurang ${formatRupiah(remaining)}`}
                    </span>
                  </div>
                </div>

                {/* Footer Action */}
                <footer
                  className={`flex items-center justify-between gap-2 border-t border-outline-variant/30 pt-2.5 sm:border-t-0 sm:pt-0 lg:border-t lg:pt-3 ${
                    spanTabletWide ? 'sm:shrink-0 lg:w-full' : ''
                  }`}
                >
                  <span className="text-label-sm tabular-nums text-on-surface-variant sm:hidden">
                    {completed
                      ? 'Target tercapai'
                      : `Kurang ${formatRupiah(remaining)}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDepositTarget(goal)}
                    className={`shrink-0 rounded-md bg-surface-container-low px-4 py-2 text-label-sm text-primary transition-colors duration-state ease-state hover:bg-surface-variant sm:py-2.5 sm:text-label-lg ${
                      spanTabletWide ? 'sm:px-6 lg:w-full' : 'sm:w-full'
                    }`}
                  >
                    Tambah tabungan
                  </button>
                </footer>
              </article>
            );
          })}
        </section>
      )}

      <GoalDepositModal
        goal={depositTarget}
        open={Boolean(depositTarget)}
        onClose={() => setDepositTarget(null)}
      />

      <CreateGoalModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={addGoal}
      />
    </div>
  );
}

function CreateGoalModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (input: {
    title: string;
    targetAmount: number;
    deadlineLabel: string;
    icon?: string;
  }) => Promise<void>;
}) {
  const [title, setTitle] = useState<string>('');
  const [targetAmount, setTargetAmount] = useState<number>(0);
  const [deadlineLabel, setDeadlineLabel] = useState<string>('');
  const [icon, setIcon] = useState<string>('shield');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const amountRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setTitle('');
      setTargetAmount(0);
      setDeadlineLabel('');
      setIcon('shield');
      setSubmitting(false);
      setErrorMsg(null);
    }
  }, [open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Nama target tabungan wajib diisi.');
      return;
    }
    const err = validatePositiveNominal(targetAmount);
    if (err) {
      setErrorMsg(err);
      amountRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onCreate({
        title,
        targetAmount,
        deadlineLabel: deadlineLabel.trim() || 'Fleksibel',
        icon,
      });
      onClose();
    } catch (createErr) {
      setErrorMsg(
        createErr instanceof Error
          ? createErr.message
          : 'Gagal membuat target tabungan baru.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Buat Target Baru"
      subtitle="Tentukan nama tujuan, target nominal, dan perkiraan waktu tercapai."
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="goal-title-input"
            className="block text-label-sm text-on-surface-variant"
          >
            Nama Target
          </label>
          <input
            id="goal-title-input"
            type="text"
            required
            autoFocus
            maxLength={100}
            placeholder="Misal: Beli Motor atau Nikah"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            className="mt-1.5 min-h-[44px] w-full rounded-md border border-outline-variant bg-surface-container-low px-4 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="goal-amount-input"
            className="block text-label-sm text-on-surface-variant"
          >
            Target Nominal (Rp)
          </label>
          <input
            ref={amountRef}
            id="goal-amount-input"
            type="text"
            inputMode="numeric"
            placeholder="Contoh: 10.000.000"
            value={formatNominalInputDisplay(targetAmount)}
            onChange={(e) => {
              setTargetAmount(parseRupiahInput(e.target.value));
              if (errorMsg) setErrorMsg(null);
            }}
            className="mt-1.5 min-h-[48px] w-full rounded-md border border-outline-variant bg-surface-container-low px-4 py-3 font-mono text-mono-lg tabular-nums text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="goal-deadline-input"
            className="block text-label-sm text-on-surface-variant"
          >
            Target Tercapai
          </label>
          <input
            id="goal-deadline-input"
            type="text"
            maxLength={60}
            placeholder="Misal: Agustus 2027"
            value={deadlineLabel}
            onChange={(e) => setDeadlineLabel(e.target.value)}
            className="mt-1.5 min-h-[44px] w-full rounded-md border border-outline-variant bg-surface-container-low px-4 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
          />
        </div>

        <fieldset>
          <legend className="text-label-sm text-on-surface-variant">
            Ikon kategori target
          </legend>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {GOAL_ICON_OPTIONS.map((opt) => {
              const selected = icon === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setIcon(opt.id)}
                  className={`flex min-h-[44px] items-center justify-center gap-2 rounded-md border px-2.5 py-2 text-label-sm transition-colors duration-state ${
                    selected
                      ? 'border-primary bg-primary/12 font-semibold text-primary'
                      : 'border-outline-variant/55 bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Icon name={opt.id} size={18} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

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
            className="min-h-[44px] rounded-md border border-outline-variant/60 px-4 py-2 text-label-lg text-on-surface"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] rounded-md bg-primary px-5 py-2 text-label-lg text-primary-on hover:bg-primary-container disabled:opacity-60"
          >
            {submitting ? 'Menyimpan...' : 'Simpan target'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
