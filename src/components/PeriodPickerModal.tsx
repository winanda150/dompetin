import { useEffect, useId, useMemo, useState } from 'react';
import { Icon } from './Icon';
import { ModalDialog } from './ModalDialog';
import {
  formatPeriodLabel,
  getPresetDateRange,
  getRecentMonthOptions,
  toLocalDateKey,
  toLocalMonthKey,
  type PeriodFilter,
} from '../utils/dateGrouping';

interface PeriodTriggerButtonProps {
  period: PeriodFilter;
  onClick: () => void;
  size?: 'sm' | 'md';
  ariaLabel?: string;
}

export function PeriodTriggerButton({
  period,
  onClick,
  size = 'sm',
  ariaLabel,
}: PeriodTriggerButtonProps) {
  const label = formatPeriodLabel(period, { includeSameYear: false });
  const paddingClass = size === 'md' ? 'px-3.5 py-2' : 'px-3 py-1.5';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel || `Pilih periode (${label})`}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border border-primary/25 bg-surface-variant ${paddingClass} text-label-sm text-primary transition-colors duration-state ease-state hover:bg-primary-container/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
    >
      <Icon name="date_range" size={16} />
      <span>{label}</span>
      <Icon name="expand_more" size={16} />
    </button>
  );
}

interface PeriodPickerModalProps {
  open: boolean;
  period: PeriodFilter;
  onClose: () => void;
  onApply: (nextPeriod: PeriodFilter) => void;
  referenceDate?: Date;
}

export function PeriodPickerModal({
  open,
  period,
  onClose,
  onApply,
  referenceDate,
}: PeriodPickerModalProps) {
  const today = useMemo(() => referenceDate ?? new Date(), [referenceDate]);
  const todayKey = useMemo(() => toLocalDateKey(today), [today]);
  const defaultMonthKey = useMemo(() => toLocalMonthKey(today), [today]);
  const monthOptions = useMemo(() => getRecentMonthOptions(today, 6), [today]);

  const preset7d = useMemo(() => getPresetDateRange('7d', today), [today]);
  const preset30d = useMemo(() => getPresetDateRange('30d', today), [today]);
  const presetCross = useMemo(() => getPresetDateRange('cross', today), [today]);

  const crossPresetLabel = useMemo(
    () =>
      formatPeriodLabel(
        {
          kind: 'range',
          startDate: presetCross.startDate,
          endDate: presetCross.endDate,
        },
        { includeSameYear: false }
      ),
    [presetCross]
  );

  const [draftMode, setDraftMode] = useState<'month' | 'range'>(period.kind);
  const [draftMonthKey, setDraftMonthKey] = useState<string>(
    period.kind === 'month' ? period.monthKey : defaultMonthKey
  );
  const [draftStartDate, setDraftStartDate] = useState<string>(
    period.kind === 'range' ? period.startDate : presetCross.startDate
  );
  const [draftEndDate, setDraftEndDate] = useState<string>(
    period.kind === 'range' ? period.endDate : presetCross.endDate
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fromInputId = useId();
  const toInputId = useId();

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setDraftMode(period.kind);
    if (period.kind === 'month') {
      setDraftMonthKey(period.monthKey);
      setDraftStartDate(presetCross.startDate);
      setDraftEndDate(presetCross.endDate);
    } else {
      setDraftStartDate(period.startDate);
      setDraftEndDate(period.endDate);
    }
  }, [open, period, presetCross.startDate, presetCross.endDate]);

  const activePreset = useMemo(() => {
    if (
      draftStartDate === preset7d.startDate &&
      draftEndDate === preset7d.endDate
    ) {
      return '7d';
    }
    if (
      draftStartDate === preset30d.startDate &&
      draftEndDate === preset30d.endDate
    ) {
      return '30d';
    }
    if (
      draftStartDate === presetCross.startDate &&
      draftEndDate === presetCross.endDate
    ) {
      return 'cross';
    }
    return null;
  }, [draftStartDate, draftEndDate, preset7d, preset30d, presetCross]);

  const handleApply = () => {
    if (draftMode === 'month') {
      onApply({ kind: 'month', monthKey: draftMonthKey });
      onClose();
      return;
    }

    if (!draftStartDate || !draftEndDate) {
      setErrorMsg('Pilih tanggal mulai dan tanggal akhir terlebih dulu.');
      return;
    }
    if (draftStartDate > draftEndDate) {
      setErrorMsg(
        'Tanggal mulai tidak boleh lebih lambat dari tanggal akhir.'
      );
      return;
    }

    onApply({
      kind: 'range',
      startDate: draftStartDate,
      endDate: draftEndDate,
    });
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Pilih Periode"
      subtitle="Per bulan atau rentang tanggal lintas bulan"
      maxWidthClass="max-w-md"
    >
      <div className="flex flex-col gap-4">
        <div
          className="grid grid-cols-2 rounded-xl border border-outline-variant/40 bg-surface-container-low p-1"
          role="group"
          aria-label="Mode filter periode"
        >
          <button
            type="button"
            aria-pressed={draftMode === 'month'}
            onClick={() => {
              setDraftMode('month');
              setErrorMsg(null);
            }}
            className={`rounded-lg py-2 text-label-sm transition-colors duration-state ease-state ${
              draftMode === 'month'
                ? 'bg-primary text-primary-on'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Per Bulan
          </button>
          <button
            type="button"
            aria-pressed={draftMode === 'range'}
            onClick={() => {
              setDraftMode('range');
              setErrorMsg(null);
            }}
            className={`rounded-lg py-2 text-label-sm transition-colors duration-state ease-state ${
              draftMode === 'range'
                ? 'bg-primary text-primary-on'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Rentang Kustom
          </button>
        </div>

        {draftMode === 'month' ? (
          <div className="grid grid-cols-3 gap-2">
            {monthOptions.map((option) => {
              const selected = draftMonthKey === option.monthKey;
              return (
                <button
                  key={option.monthKey}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setDraftMonthKey(option.monthKey)}
                  className={`rounded-lg px-3 py-2 text-label-sm transition-colors duration-state ease-state ${
                    selected
                      ? 'bg-surface-variant font-semibold text-primary'
                      : 'bg-surface-container-low text-on-surface hover:bg-surface-variant'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: '7d', label: '7 Hari', range: preset7d },
                  { id: '30d', label: '30 Hari', range: preset30d },
                  { id: 'cross', label: crossPresetLabel, range: presetCross },
                ] as const
              ).map((item) => {
                const isActive = activePreset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      setDraftStartDate(item.range.startDate);
                      setDraftEndDate(item.range.endDate);
                      setErrorMsg(null);
                    }}
                    className={`rounded-full px-3 py-1.5 text-label-sm transition-colors duration-state ease-state ${
                      isActive
                        ? 'bg-surface-variant font-semibold text-primary'
                        : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-variant hover:text-primary'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor={fromInputId}
                  className="text-label-sm text-on-surface-variant"
                >
                  Dari tanggal
                </label>
                <input
                  id={fromInputId}
                  type="date"
                  max={todayKey}
                  value={draftStartDate}
                  onChange={(e) => {
                    setDraftStartDate(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  className="min-h-[42px] w-full rounded-lg border border-outline-variant/50 bg-surface-container-low px-3 py-2 text-label-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor={toInputId}
                  className="text-label-sm text-on-surface-variant"
                >
                  Sampai tanggal
                </label>
                <input
                  id={toInputId}
                  type="date"
                  max={todayKey}
                  value={draftEndDate}
                  onChange={(e) => {
                    setDraftEndDate(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  className="min-h-[42px] w-full rounded-lg border border-outline-variant/50 bg-surface-container-low px-3 py-2 text-label-sm text-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            {errorMsg ? (
              <p role="alert" className="text-label-sm text-error">
                {errorMsg}
              </p>
            ) : null}
          </div>
        )}

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-md bg-surface-container-low px-4 py-2.5 text-label-lg text-on-surface transition-colors duration-state ease-state hover:bg-surface-variant"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="min-h-[44px] flex-1 rounded-md bg-primary px-4 py-2.5 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container"
          >
            Terapkan periode
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
