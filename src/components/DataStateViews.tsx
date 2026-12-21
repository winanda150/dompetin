import type { ReactNode } from 'react';
import { Icon } from './Icon';

export function ErrorStateCard({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-error/35 bg-error-container/45 p-5 text-on-surface"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-error text-error-on">
          <Icon name="error" size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-title-md text-on-surface">
            Data belum berhasil dimuat
          </h2>
          <p className="mt-1 text-body-md text-on-surface-variant">{message}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-label-lg text-primary-on transition-colors duration-state ease-state hover:bg-primary-container"
          >
            <Icon name="refresh" size={18} />
            <span>Muat ulang data</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function EmptyStateCard({
  icon,
  title,
  description,
  action,
}: {
  icon: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest p-6 text-center shadow-ambient sm:p-8">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-surface-container-low text-primary">
        <Icon name={icon} size={26} />
      </div>
      <h2 className="mt-4 font-display text-headline-md text-on-surface">
        {title}
      </h2>
      <p className="mx-auto mt-1.5 max-w-md text-body-md text-on-surface-variant">
        {description}
      </p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}
