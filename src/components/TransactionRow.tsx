import { CATEGORY_ICONS, type Transaction, type Wallet } from '../types/finance';
import {
  formatRelativeDateHeading,
  formatTimeHHMM,
  toLocalDateKey,
} from '../utils/dateGrouping';
import { formatSignedRupiah } from '../utils/formatCurrency';
import { Icon } from './Icon';

interface TransactionRowProps {
  transaction: Transaction;
  walletsMap: Map<string, Wallet>;
  onSelect?: (tx: Transaction) => void;
  compact?: boolean;
  hideAmount?: boolean;
  hideIconOnTablet?: boolean;
  variant?: 'default' | 'history';
}

export function TransactionRow({
  transaction,
  walletsMap,
  onSelect,
  compact = false,
  hideAmount = false,
  hideIconOnTablet = false,
  variant = 'default',
}: TransactionRowProps) {
  const sourceWallet = walletsMap.get(transaction.walletId);
  const targetWallet = transaction.targetWalletId
    ? walletsMap.get(transaction.targetWalletId)
    : undefined;

  const iconName = CATEGORY_ICONS[transaction.category] || 'category';
  const titleText =
    transaction.note && transaction.note.trim()
      ? transaction.note
      : transaction.category;

  const walletDescriptor =
    transaction.type === 'transfer'
      ? `${sourceWallet?.name || 'Dompet asal'} ke ${targetWallet?.name || 'Dompet tujuan'}`
      : sourceWallet?.name || 'Dompet';

  const amountDisplay = hideAmount
    ? transaction.type === 'income'
      ? '+Rp ••••••'
      : transaction.type === 'expense'
        ? '-Rp ••••••'
        : 'Rp ••••••'
    : formatSignedRupiah(transaction.amount, transaction.type);

  const amountColorClass =
    transaction.type === 'income'
      ? 'text-primary'
      : transaction.type === 'expense'
        ? 'text-error'
        : 'text-on-surface';

  const badgeLabel =
    transaction.type === 'income'
      ? 'Masuk'
      : transaction.type === 'expense'
        ? 'Keluar'
        : 'Transfer';

  const relativeDateLabel = formatRelativeDateHeading(transaction.occurredAt);
  const isTodayTx =
    toLocalDateKey(transaction.occurredAt) === toLocalDateKey(new Date());
  const compactDateText = isTodayTx
    ? `${relativeDateLabel}, ${formatTimeHHMM(transaction.occurredAt)}`
    : relativeDateLabel;

  const timeHHMM = formatTimeHHMM(transaction.occurredAt);

  if (variant === 'history') {
    const historyContent = (
      <>
        <div className="flex min-w-0 items-center gap-3 sm:gap-4 lg:col-span-5">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
              transaction.type === 'income'
                ? 'bg-surface-variant text-primary'
                : transaction.type === 'transfer'
                  ? 'bg-surface-variant/70 text-on-surface-variant'
                  : 'bg-surface-container-low text-on-surface-variant'
            }`}
          >
            <Icon name={iconName} size={20} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-label-lg text-on-surface">
              {titleText}
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-label-sm text-on-surface-variant lg:hidden">
              <span className="truncate">{walletDescriptor}</span>
              <span aria-hidden="true">•</span>
              <span className="tabular-nums">{timeHHMM}</span>
            </p>
          </div>
        </div>

        <span className="hidden truncate text-label-sm text-on-surface-variant lg:col-span-3 lg:block">
          {transaction.category}
        </span>

        <span className="hidden truncate text-label-sm text-on-surface-variant lg:col-span-2 lg:block">
          {walletDescriptor} • <span className="tabular-nums">{timeHHMM}</span>
        </span>

        <span
          className={`ml-3 shrink-0 text-right font-mono text-mono-md tabular-nums lg:col-span-2 lg:ml-0 ${amountColorClass}`}
        >
          {amountDisplay}
        </span>
      </>
    );

    if (onSelect) {
      return (
        <button
          type="button"
          onClick={() => onSelect(transaction)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors duration-state ease-state hover:bg-surface-container-low/80 sm:-mx-3 sm:w-[calc(100%+1.5rem)] sm:rounded-lg sm:px-3 sm:py-3 lg:grid lg:grid-cols-12 lg:gap-4"
        >
          {historyContent}
        </button>
      );
    }

    return (
      <div className="flex items-center justify-between gap-3 py-3.5 sm:py-3 lg:grid lg:grid-cols-12 lg:gap-4">
        {historyContent}
      </div>
    );
  }

  const content = (
    <>
      <div className="flex min-w-0 items-center gap-3 lg:gap-4">
        <div
          className={`${hideIconOnTablet ? 'flex sm:hidden lg:flex' : 'flex'} h-10 w-10 shrink-0 items-center justify-center rounded-full ${
            transaction.type === 'income'
              ? 'bg-surface-variant text-primary'
              : transaction.type === 'transfer'
                ? 'bg-surface-variant/70 text-on-surface-variant'
                : 'bg-surface-container-low text-on-surface-variant'
          }`}
        >
          <Icon name={iconName} size={20} />
        </div>
        <div className="min-w-0">
          <p className="truncate text-label-lg text-on-surface">
            {titleText}
          </p>
          {compact ? (
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-label-sm text-on-surface-variant">
              <span className="truncate">{walletDescriptor}</span>
              <span aria-hidden="true">•</span>
              <span className="tabular-nums">{compactDateText}</span>
            </p>
          ) : (
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-label-sm text-on-surface-variant">
              <span>{transaction.category}</span>
              <span aria-hidden="true">•</span>
              <span className="truncate">{walletDescriptor}</span>
              <span aria-hidden="true">•</span>
              <span className="tabular-nums">{timeHHMM}</span>
            </p>
          )}
        </div>
      </div>

      <div className="ml-3 shrink-0 text-right">
        <p className={`font-mono text-mono-md tabular-nums ${amountColorClass}`}>
          {amountDisplay}
        </p>
        {!compact ? (
          <p className="mt-0.5 text-label-sm text-on-surface-variant">
            {badgeLabel}
          </p>
        ) : null}
      </div>
    </>
  );

  if (onSelect) {
    return (
      <button
        type="button"
        onClick={() => onSelect(transaction)}
        className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-left transition-colors duration-state ease-state hover:bg-surface-container-low"
      >
        {content}
      </button>
    );
  }

  return (
    <div className="flex items-center justify-between py-3 sm:py-2.5 lg:py-3.5">
      {content}
    </div>
  );
}
