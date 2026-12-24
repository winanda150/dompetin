import type { SelectHTMLAttributes } from 'react';
import { Icon } from './Icon';

interface SelectInputProps extends SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string;
}

/**
 * Pembungkus <select> native dengan ikon panah bawah yang memiliki jarak lega
 * dari tepi kanan agar tidak menempel ke border.
 */
export function SelectInput({
  wrapperClassName = '',
  className = '',
  children,
  ...props
}: SelectInputProps) {
  return (
    <div className={`relative ${wrapperClassName}`.trim()}>
      <select
        {...props}
        className={`appearance-none pr-11 ${className}`.trim()}
      >
        {children}
      </select>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-on-surface-variant"
      >
        <Icon name="expand_more" size={20} />
      </span>
    </div>
  );
}
