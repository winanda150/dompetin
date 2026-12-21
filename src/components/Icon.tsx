interface IconProps {
  name: string;
  filled?: boolean;
  className?: string;
  size?: number;
  ariaLabel?: string;
}

export function Icon({
  name,
  filled = false,
  className = '',
  size = 22,
  ariaLabel,
}: IconProps) {
  return (
    <span
      className={`material-symbols-outlined ${filled ? 'material-symbols-filled' : ''} ${className}`.trim()}
      style={{ fontSize: `${size}px` }}
      aria-hidden={ariaLabel ? undefined : true}
      aria-label={ariaLabel}
      role={ariaLabel ? 'img' : undefined}
    >
      {name}
    </span>
  );
}
