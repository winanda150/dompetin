import {
  MATERIAL_SYMBOL_PATHS,
  type MaterialSymbolName,
} from './materialSymbolIcons';

interface IconProps {
  name: string;
  filled?: boolean;
  className?: string;
  size?: number;
  ariaLabel?: string;
}

/** Merender ikon Material Symbols sebagai SVG inline (tanpa font eksternal). */
export function Icon({
  name,
  filled = false,
  className = '',
  size = 22,
  ariaLabel,
}: IconProps) {
  const entry =
    MATERIAL_SYMBOL_PATHS[name as MaterialSymbolName] ??
    MATERIAL_SYMBOL_PATHS.category;
  const pathData = filled ? entry.filled : entry.outlined;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 -960 960 960"
      width={size}
      height={size}
      fill="currentColor"
      className={`inline-block shrink-0 select-none ${className}`.trim()}
      aria-hidden={ariaLabel ? undefined : true}
      aria-label={ariaLabel}
      role={ariaLabel ? 'img' : undefined}
      focusable="false"
    >
      <path d={pathData} />
    </svg>
  );
}
