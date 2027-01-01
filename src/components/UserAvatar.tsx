import { useEffect, useId, useState } from 'react';
import type { AvatarThemeId, ResolvedAvatarTheme } from '../utils/seasonalTheme';

export type UserAvatarSize = 'sm' | 'md' | 'lg' | 'xl';

export function toHdAvatarUrl(url?: string | null): string {
  const clean = (url || '').trim();
  if (!clean) return '';
  if (clean.includes('googleusercontent.com')) {
    if (/=s\d+(-c)?(\?|$)/.test(clean)) {
      return clean.replace(/=s\d+(-c)?(\?|$)/, '=s512-c$2');
    }
    if (!clean.includes('=') && !clean.includes('?')) {
      return `${clean}=s512-c`;
    }
  }
  return clean;
}

export function getUserInitials(nameOrEmail: string | undefined): string {
  const clean = (nameOrEmail || '').trim();
  if (!clean) return 'P';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

interface MedallionPalette {
  innerRingColor: string;
  innerRingOpacity: number;
  sideStudFill: string;
  sideStudStroke: string;
  bottomGemFill: string;
}

const MEDALLION_PALETTES: Record<
  Exclude<AvatarThemeId, 'standard'>,
  MedallionPalette
> = {
  developer: {
    innerRingColor: '#022C22',
    innerRingOpacity: 0.45,
    sideStudFill: '#FEF3C7',
    sideStudStroke: '#92400E',
    bottomGemFill: '#10B981',
  },
  birthday: {
    innerRingColor: '#BE185D',
    innerRingOpacity: 0.45,
    sideStudFill: '#FFFBEB',
    sideStudStroke: '#B45309',
    bottomGemFill: '#F43F5E',
  },
  idulfitri: {
    innerRingColor: '#064E3B',
    innerRingOpacity: 0.5,
    sideStudFill: '#FFFBEB',
    sideStudStroke: '#B45309',
    bottomGemFill: '#10B981',
  },
  natal: {
    innerRingColor: '#991B1B',
    innerRingOpacity: 0.45,
    sideStudFill: '#FFFFFF',
    sideStudStroke: '#B45309',
    bottomGemFill: '#DC2626',
  },
  tahun_baru: {
    innerRingColor: '#1E293B',
    innerRingOpacity: 0.5,
    sideStudFill: '#FFFBEB',
    sideStudStroke: '#B45309',
    bottomGemFill: '#3B82F6',
  },
  kemerdekaan: {
    innerRingColor: '#991B1B',
    innerRingOpacity: 0.45,
    sideStudFill: '#FFFFFF',
    sideStudStroke: '#B45309',
    bottomGemFill: '#DC2626',
  },
};

const BADGE_STYLES: Record<Exclude<AvatarThemeId, 'standard'>, string> = {
  developer:
    'from-[#022C22] to-[#064E3B] text-amber-100 border-amber-400/55',
  birthday:
    'from-[#831843] to-[#BE185D] text-amber-100 border-amber-300/60',
  idulfitri:
    'from-[#064E3B] to-[#047857] text-amber-100 border-amber-300/65',
  natal: 'from-[#7F1D1D] to-[#991B1B] text-amber-100 border-amber-400/55',
  tahun_baru:
    'from-[#0F172A] to-[#1E3A8A] text-amber-100 border-amber-300/60',
  kemerdekaan:
    'from-[#991B1B] to-[#DC2626] text-amber-50 border-amber-300/60',
};

const TOP_PADDING_BY_THEME: Record<
  Exclude<AvatarThemeId, 'standard'>,
  Record<UserAvatarSize, string>
> = {
  developer: { sm: 'pt-[11px]', md: 'pt-[16px]', lg: 'pt-[20px]', xl: 'pt-[30px]' },
  birthday: { sm: 'pt-[13px]', md: 'pt-[19px]', lg: 'pt-[24px]', xl: 'pt-[36px]' },
  idulfitri: { sm: 'pt-[14px]', md: 'pt-[20px]', lg: 'pt-[26px]', xl: 'pt-[38px]' },
  natal: { sm: 'pt-[12px]', md: 'pt-[18px]', lg: 'pt-[22px]', xl: 'pt-[34px]' },
  tahun_baru: { sm: 'pt-[12px]', md: 'pt-[17px]', lg: 'pt-[22px]', xl: 'pt-[34px]' },
  kemerdekaan: { sm: 'pt-[13px]', md: 'pt-[19px]', lg: 'pt-[24px]', xl: 'pt-[36px]' },
};

const ORNAMENT_SIZE_BY_THEME: Record<
  Exclude<AvatarThemeId, 'standard'>,
  Record<UserAvatarSize, string>
> = {
  developer: {
    sm: 'w-[28px] h-[20px] -top-0.5 drop-shadow-[0_2px_3px_rgba(120,53,15,0.28)]',
    md: 'w-10 h-[29px] top-0 drop-shadow-[0_2px_4px_rgba(120,53,15,0.28)]',
    lg: 'w-[50px] h-[36px] -top-0.5 drop-shadow-[0_3px_5px_rgba(120,53,15,0.28)]',
    xl: 'w-16 h-[46px] top-0 drop-shadow-[0_4px_6px_rgba(120,53,15,0.3)]',
  },
  birthday: {
    sm: 'w-[32px] h-[26px] -top-0.5 drop-shadow-[0_2px_3px_rgba(131,24,67,0.28)]',
    md: 'w-[44px] h-[36px] -top-0.5 drop-shadow-[0_2px_4px_rgba(131,24,67,0.28)]',
    lg: 'w-[56px] h-[46px] -top-0.5 drop-shadow-[0_3px_5px_rgba(131,24,67,0.28)]',
    xl: 'w-[72px] h-[59px] -top-0.5 drop-shadow-[0_4px_6px_rgba(131,24,67,0.3)]',
  },
  idulfitri: {
    sm: 'w-[35px] h-[27px] -top-0.5 drop-shadow-[0_2px_3px_rgba(6,78,59,0.28)]',
    md: 'w-[48px] h-[38px] -top-0.5 drop-shadow-[0_2px_4px_rgba(6,78,59,0.28)]',
    lg: 'w-[62px] h-[48px] -top-0.5 drop-shadow-[0_3px_5px_rgba(6,78,59,0.28)]',
    xl: 'w-[80px] h-[62px] -top-0.5 drop-shadow-[0_4px_6px_rgba(6,78,59,0.3)]',
  },
  natal: {
    sm: 'w-[31px] h-[24px] -top-0.5 drop-shadow-[0_2px_3px_rgba(127,29,29,0.28)]',
    md: 'w-[42px] h-[33px] -top-0.5 drop-shadow-[0_2px_4px_rgba(127,29,29,0.28)]',
    lg: 'w-[54px] h-[42px] -top-0.5 drop-shadow-[0_3px_5px_rgba(127,29,29,0.28)]',
    xl: 'w-[70px] h-[54px] -top-0.5 drop-shadow-[0_4px_6px_rgba(127,29,29,0.3)]',
  },
  tahun_baru: {
    sm: 'w-[43px] h-[20px] top-0 drop-shadow-[0_2px_3px_rgba(15,23,42,0.26)]',
    md: 'w-[58px] h-[27px] top-0 drop-shadow-[0_2px_4px_rgba(15,23,42,0.26)]',
    lg: 'w-[74px] h-[34px] top-0 drop-shadow-[0_3px_5px_rgba(15,23,42,0.26)]',
    xl: 'w-[96px] h-[44px] top-0 drop-shadow-[0_4px_6px_rgba(15,23,42,0.28)]',
  },
  kemerdekaan: {
    sm: 'w-[35px] h-[25px] -top-0.5 drop-shadow-[0_2px_3px_rgba(127,29,29,0.26)]',
    md: 'w-[48px] h-[34px] -top-0.5 drop-shadow-[0_2px_4px_rgba(127,29,29,0.26)]',
    lg: 'w-[62px] h-[44px] -top-0.5 drop-shadow-[0_3px_5px_rgba(127,29,29,0.26)]',
    xl: 'w-[80px] h-[57px] -top-0.5 drop-shadow-[0_4px_6px_rgba(127,29,29,0.28)]',
  },
};

function AvatarOrnamentSvg({
  theme,
  size,
  uid,
}: {
  theme: Exclude<AvatarThemeId, 'standard'>;
  size: UserAvatarSize;
  uid: string;
  plaqueYear?: number;
}) {
  const sizeClass = ORNAMENT_SIZE_BY_THEME[theme][size];
  const baseClass = `${sizeClass} pointer-events-none absolute left-1/2 z-20 -translate-x-1/2`;

  switch (theme) {
    case 'developer':
      return (
        <svg
          className={baseClass}
          viewBox="0 0 68 48"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={`${uid}-devInner`}
              x1="34"
              y1="12"
              x2="34"
              y2="36"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#78350F" />
              <stop offset="100%" stopColor="#451A03" />
            </linearGradient>
            <linearGradient
              id={`${uid}-devGoldBody`}
              x1="10"
              y1="10"
              x2="58"
              y2="40"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="28%" stopColor="#F59E0B" />
              <stop offset="65%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
            <linearGradient
              id={`${uid}-devBand`}
              x1="12"
              y1="38"
              x2="56"
              y2="38"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#92400E" />
              <stop offset="30%" stopColor="#F59E0B" />
              <stop offset="50%" stopColor="#FEF08A" />
              <stop offset="72%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#78350F" />
            </linearGradient>
            <radialGradient
              id={`${uid}-devPearl`}
              cx="0"
              cy="0"
              r="1"
              gradientUnits="userSpaceOnUse"
              gradientTransform="translate(33.5 7) rotate(135) scale(4.5)"
            >
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="45%" stopColor="#FEF08A" />
              <stop offset="100%" stopColor="#B45309" />
            </radialGradient>
          </defs>
          <path
            d="M14 34L21 15L34 25L47 15L54 34Z"
            fill={`url(#${uid}-devInner)`}
          />
          <circle cx="21" cy="13.2" r="2.1" fill="#B45309" />
          <circle cx="47" cy="13.2" r="2.1" fill="#B45309" />
          <path
            d="M11 36L7.5 16L21 25L34 9.5L47 25L60.5 16L57 36C45.5 40.5 22.5 40.5 11 36Z"
            fill={`url(#${uid}-devGoldBody)`}
            stroke="#78350F"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <path
            d="M34 9.5L47 25L34 36.5Z"
            fill="#92400E"
            fillOpacity="0.18"
          />
          <path
            d="M12.5 34.5L9.5 18.5M22 26.5L33.5 11.5"
            stroke="#FEF9C3"
            strokeWidth="1"
            strokeLinecap="round"
            strokeOpacity="0.7"
          />
          <path
            d="M11.5 36.2C22.5 40.6 45.5 40.6 56.5 36.2L55 41.5C44.5 45.8 23.5 45.8 13 41.5Z"
            fill={`url(#${uid}-devBand)`}
            stroke="#78350F"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <circle
            cx="7.2"
            cy="14.2"
            r="2.4"
            fill="#FEF08A"
            stroke="#78350F"
            strokeWidth="1"
          />
          <circle
            cx="34"
            cy="7.6"
            r="2.9"
            fill={`url(#${uid}-devPearl)`}
            stroke="#78350F"
            strokeWidth="1"
          />
          <circle
            cx="60.8"
            cy="14.2"
            r="2.4"
            fill="#FDE68A"
            stroke="#78350F"
            strokeWidth="1"
          />
          <circle
            cx="21"
            cy="39.8"
            r="1.3"
            fill="#FEF3C7"
            stroke="#78350F"
            strokeWidth="0.6"
          />
          <circle
            cx="47"
            cy="39.8"
            r="1.3"
            fill="#FEF3C7"
            stroke="#78350F"
            strokeWidth="0.6"
          />
          <path
            d="M34 25L37.2 29.5L34 34L30.8 29.5Z"
            fill="#059669"
            stroke="#FEF3C7"
            strokeWidth="0.9"
          />
          <path
            d="M34 25L37.2 29.5L34 29.5Z"
            fill="#34D399"
            fillOpacity="0.55"
          />
        </svg>
      );

    case 'birthday':
      return (
        <svg
          className={baseClass}
          viewBox="0 0 70 56"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={`${uid}-bdaySatin`}
              x1="18"
              y1="10"
              x2="52"
              y2="42"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#F43F5E" />
              <stop offset="38%" stopColor="#BE185D" />
              <stop offset="78%" stopColor="#831843" />
              <stop offset="100%" stopColor="#500724" />
            </linearGradient>
            <linearGradient
              id={`${uid}-bdayHighlight`}
              x1="21"
              y1="12"
              x2="36"
              y2="32"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FDA4AF" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#BE185D" stopOpacity="0" />
            </linearGradient>
            <linearGradient
              id={`${uid}-bdayGold`}
              x1="16"
              y1="14"
              x2="54"
              y2="42"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="45%" stopColor="#F59E0B" />
              <stop offset="75%" stopColor="#FDE68A" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <linearGradient
              id={`${uid}-bdayBrim`}
              x1="35"
              y1="34"
              x2="35"
              y2="46"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="60%" stopColor="#FEF3C7" />
              <stop offset="100%" stopColor="#D97706" stopOpacity="0.55" />
            </linearGradient>
            <radialGradient
              id={`${uid}-bdayPom`}
              cx="0"
              cy="0"
              r="1"
              gradientUnits="userSpaceOnUse"
              gradientTransform="translate(33 8) rotate(135) scale(7)"
            >
              <stop offset="0%" stopColor="#FFFBEB" />
              <stop offset="55%" stopColor="#FDE68A" />
              <stop offset="100%" stopColor="#B45309" />
            </radialGradient>
          </defs>
          <path
            d="M11 16L12.1 18.4L14.5 19.5L12.1 20.6L11 23L9.9 20.6L7.5 19.5L9.9 18.4L11 16Z"
            fill="#F59E0B"
            fillOpacity="0.85"
          />
          <path
            d="M58 14L58.9 15.9L60.8 16.8L58.9 17.7L58 19.6L57.1 17.7L55.2 16.8L57.1 15.9L58 14Z"
            fill="#FBBF24"
            fillOpacity="0.9"
          />
          <circle cx="15" cy="28" r="1.2" fill="#F43F5E" fillOpacity="0.75" />
          <circle cx="55" cy="27" r="1.2" fill="#F59E0B" fillOpacity="0.8" />
          <path
            d="M18.5 39L34.2 9.5C34.6 8.8 35.4 8.8 35.8 9.5L51.5 39Z"
            fill={`url(#${uid}-bdaySatin)`}
            stroke="#500724"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <path
            d="M35 9.5L51.5 39L35 37.5Z"
            fill="#500724"
            fillOpacity="0.32"
          />
          <path
            d="M21 37L34.2 11.5L31.5 36.5Z"
            fill={`url(#${uid}-bdayHighlight)`}
          />
          <path
            d="M27.5 22C31.5 21 36.5 22.5 41.5 26"
            stroke={`url(#${uid}-bdayGold)`}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M22.5 31.5C29 29.8 38.5 31.5 46.8 35.2"
            stroke={`url(#${uid}-bdayGold)`}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle
            cx="35"
            cy="9.2"
            r="4.8"
            fill={`url(#${uid}-bdayPom)`}
            stroke="#B45309"
            strokeWidth="0.75"
          />
          <circle cx="33.5" cy="7.6" r="1.5" fill="#FFFBEB" fillOpacity="0.9" />
          <path
            d="M15.5 38.2C19 36.2 25.5 34.8 35 34.8C44.5 34.8 51 36.2 54.5 38.2C56.2 39.2 56.2 42.6 54 43.5C50.2 45 43.5 41.8 35 41.8C26.5 41.8 19.8 45 16 43.5C13.8 42.6 13.8 39.2 15.5 38.2Z"
            fill={`url(#${uid}-bdayBrim)`}
            stroke="#D97706"
            strokeWidth="0.85"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'idulfitri':
      return (
        <svg
          className={baseClass}
          viewBox="0 0 74 56"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={`${uid}-eidGold`}
              x1="16"
              y1="8"
              x2="58"
              y2="42"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="35%" stopColor="#F59E0B" />
              <stop offset="70%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#78350F" />
            </linearGradient>
            <linearGradient
              id={`${uid}-eidEmerald`}
              x1="26"
              y1="14"
              x2="48"
              y2="38"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#34D399" />
              <stop offset="45%" stopColor="#059669" />
              <stop offset="100%" stopColor="#022C22" />
            </linearGradient>
            <linearGradient
              id={`${uid}-eidGoldWeave`}
              x1="26"
              y1="14"
              x2="48"
              y2="38"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="55%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
          </defs>
          <path
            d="M23.5 13.5A12 12 0 1 0 24.5 36.5A10.2 10.2 0 0 1 23.5 13.5Z"
            fill={`url(#${uid}-eidGold)`}
            stroke="#78350F"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          <path
            d="M20.2 15.6A10.5 10.5 0 0 0 19.8 34"
            stroke="#FFFBEB"
            strokeWidth="0.9"
            strokeOpacity="0.65"
            strokeLinecap="round"
          />
          <path
            d="M56 15L57.2 17.6L59.8 18.8L57.2 20L56 22.6L54.8 20L52.2 18.8L54.8 17.6L56 15Z"
            fill="#FDE68A"
            stroke="#92400E"
            strokeWidth="0.5"
          />
          <circle cx="54" cy="30" r="1.2" fill="#FBBF24" />
          <path
            d="M37 8V14"
            stroke="#B45309"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle
            cx="37"
            cy="7.5"
            r="2"
            fill="#FEF08A"
            stroke="#92400E"
            strokeWidth="0.8"
          />
          <path
            d="M37 13.5L51 27.5L37 41.5L23 27.5Z"
            fill={`url(#${uid}-eidEmerald)`}
            stroke="#022C22"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <path
            d="M30 20.5L44 34.5M26.5 24L40.5 38"
            stroke={`url(#${uid}-eidGoldWeave)`}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M44 20.5L30 34.5M47.5 24L33.5 38"
            stroke={`url(#${uid}-eidGoldWeave)`}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeOpacity="0.9"
          />
          <path
            d="M37 14.5L24 27.5L37 21Z"
            fill="#A7F3D0"
            fillOpacity="0.28"
          />
          <path
            d="M35 41L32.5 45.5M39 41L41.5 45.5"
            stroke={`url(#${uid}-eidGold)`}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'natal':
      return (
        <svg
          className={baseClass}
          viewBox="0 0 68 52"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={`${uid}-velvetCrimson`}
              x1="14"
              y1="8"
              x2="52"
              y2="36"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#EF4444" />
              <stop offset="35%" stopColor="#DC2626" />
              <stop offset="75%" stopColor="#991B1B" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </linearGradient>
            <linearGradient
              id={`${uid}-velvetHighlight`}
              x1="16"
              y1="10"
              x2="36"
              y2="26"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FCA5A5" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#DC2626" stopOpacity="0" />
            </linearGradient>
            <linearGradient
              id={`${uid}-plushFur`}
              x1="34"
              y1="28"
              x2="34"
              y2="41"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="65%" stopColor="#F8FAFC" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </linearGradient>
            <radialGradient
              id={`${uid}-pomPom3D`}
              cx="0"
              cy="0"
              r="1"
              gradientUnits="userSpaceOnUse"
              gradientTransform="translate(54 20) rotate(135) scale(7)"
            >
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="65%" stopColor="#F1F5F9" />
              <stop offset="100%" stopColor="#94A3B8" />
            </radialGradient>
            <linearGradient
              id={`${uid}-goldTrim`}
              x1="12"
              y1="32"
              x2="56"
              y2="36"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#FDE68A" />
            </linearGradient>
          </defs>
          <path
            d="M13 33C13.5 17.5 23.5 7 37 7C46 7 52.5 12 55.5 20.5C52 19.5 47.5 21 45 24.5C45 24.5 48.5 28 51.5 33Z"
            fill={`url(#${uid}-velvetCrimson)`}
            stroke="#7F1D1D"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <path
            d="M35 16C40 17.5 44 20.5 45 24.5C42 23 38.5 22.5 34.5 23.5C37 20.5 37 18 35 16Z"
            fill="#7F1D1D"
            fillOpacity="0.45"
          />
          <path
            d="M16.5 30C17.5 19 25 10.5 36.5 10C30.5 13 24 19.5 21.5 29Z"
            fill={`url(#${uid}-velvetHighlight)`}
          />
          <path
            d="M12.5 32.5C22 28.5 46 28.5 52 32.5"
            stroke={`url(#${uid}-goldTrim)`}
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <circle
            cx="55.5"
            cy="22"
            r="4.6"
            fill={`url(#${uid}-pomPom3D)`}
            stroke="#CBD5E1"
            strokeWidth="0.7"
          />
          <circle cx="54" cy="20.5" r="1.4" fill="#FFFFFF" fillOpacity="0.9" />
          <path
            d="M10.5 33.2C14 31.2 22 29.6 34 29.6C46 29.6 54 31.2 57.5 33.2C59.2 34.2 59.2 37.8 57 38.8C53.2 40.4 45 36.8 34 36.8C23 36.8 14.8 40.4 11 38.8C8.8 37.8 8.8 34.2 10.5 33.2Z"
            fill={`url(#${uid}-plushFur)`}
            stroke="#CBD5E1"
            strokeWidth="0.85"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'tahun_baru':
      return null;

    case 'kemerdekaan':
      return (
        <svg
          className={baseClass}
          viewBox="0 0 74 52"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={`${uid}-idRed`}
              x1="12"
              y1="12"
              x2="62"
              y2="38"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#EF4444" />
              <stop offset="45%" stopColor="#DC2626" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </linearGradient>
            <linearGradient
              id={`${uid}-idWhite`}
              x1="12"
              y1="22"
              x2="62"
              y2="42"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="65%" stopColor="#F1F5F9" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </linearGradient>
            <linearGradient
              id={`${uid}-idGold`}
              x1="28"
              y1="14"
              x2="46"
              y2="34"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="45%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
          </defs>
          <path
            d="M37 22C27 16 16 16 10 21L14 27C20 23.5 28 24 37 28Z"
            fill={`url(#${uid}-idRed)`}
            stroke="#7F1D1D"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          <path
            d="M37 28C28 24 20 23.5 14 27L17.5 32.5C23 29.5 30 30 37 33Z"
            fill={`url(#${uid}-idWhite)`}
            stroke="#94A3B8"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          <path
            d="M37 22C47 16 58 16 64 21L60 27C54 23.5 46 24 37 28Z"
            fill={`url(#${uid}-idRed)`}
            stroke="#7F1D1D"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          <path
            d="M37 28C46 24 54 23.5 60 27L56.5 32.5C51 29.5 44 30 37 33Z"
            fill={`url(#${uid}-idWhite)`}
            stroke="#94A3B8"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          <circle
            cx="37"
            cy="25.5"
            r="9.5"
            fill={`url(#${uid}-idGold)`}
            stroke="#78350F"
            strokeWidth="1"
          />
          <circle
            cx="37"
            cy="25.5"
            r="7.5"
            fill="#991B1B"
            stroke="#FEF08A"
            strokeWidth="0.7"
          />
          <path
            d="M37 19.8L38.6 23.4L42.5 23.8L39.5 26.4L40.4 30.2L37 28.2L33.6 30.2L34.5 26.4L31.5 23.8L35.4 23.4Z"
            fill="#FEF9C3"
            stroke="#B45309"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

function NewYearPlaqueSvg({
  size,
  uid,
  yearLabel,
}: {
  size: UserAvatarSize;
  uid: string;
  yearLabel: number;
}) {
  const sizeClass = ORNAMENT_SIZE_BY_THEME.tahun_baru[size];
  return (
    <svg
      className={`${sizeClass} pointer-events-none absolute left-1/2 z-20 -translate-x-1/2`}
      viewBox="0 0 84 38"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={`${uid}-plaqueBgNY`}
          x1="12"
          y1="8"
          x2="72"
          y2="30"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="50%" stopColor="#1E3A8A" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient
          id={`${uid}-plaqueGoldNY`}
          x1="12"
          y1="6"
          x2="72"
          y2="30"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="80%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#92400E" />
        </linearGradient>
      </defs>
      <path
        d="M12 22C8 19 7 14 10 10"
        stroke={`url(#${uid}-plaqueGoldNY)`}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M72 22C76 19 77 14 74 10"
        stroke={`url(#${uid}-plaqueGoldNY)`}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M15 12C24 7 60 7 69 12L66 28C57 24 27 24 18 28Z"
        fill={`url(#${uid}-plaqueBgNY)`}
        stroke={`url(#${uid}-plaqueGoldNY)`}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M19 13.5C27 9.5 57 9.5 65 13.5"
        stroke="#93C5FD"
        strokeWidth="0.7"
        strokeOpacity="0.45"
        strokeLinecap="round"
      />
      <text
        x="42"
        y="21.5"
        textAnchor="middle"
        fill="#FEF08A"
        fontFamily="'Plus Jakarta Sans', sans-serif"
        fontSize="11"
        fontWeight="800"
        letterSpacing="1.2"
      >
        {yearLabel}
      </text>
    </svg>
  );
}

export function UserAvatar({
  initials,
  theme,
  size = 'lg',
  photoUrl,
  activeInSidebar = false,
}: {
  initials: string;
  theme: ResolvedAvatarTheme;
  size?: UserAvatarSize;
  photoUrl?: string | null;
  activeInSidebar?: boolean;
}) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const hdPhotoUrl = toHdAvatarUrl(photoUrl);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [hdPhotoUrl]);

  const showPhoto = Boolean(hdPhotoUrl) && !imgFailed;

  if (theme.id === 'standard' || !theme.isThemed) {
    if (size === 'sm') {
      return (
        <span
          aria-hidden="true"
          className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full font-display text-label-lg ${
            activeInSidebar
              ? 'bg-primary text-primary-on'
              : 'bg-surface-variant text-primary'
          }`}
        >
          {showPhoto ? (
            <img
              src={hdPhotoUrl}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            initials
          )}
        </span>
      );
    }
    if (size === 'md') {
      return (
        <div
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary font-display text-title-md text-primary-on"
        >
          {showPhoto ? (
            <img
              src={hdPhotoUrl}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            initials
          )}
        </div>
      );
    }
    if (size === 'xl') {
      return (
        <div
          aria-hidden="true"
          className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary font-display text-3xl text-primary-on shadow-inner"
        >
          {showPhoto ? (
            <img
              src={hdPhotoUrl}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            initials
          )}
        </div>
      );
    }
    return (
      <div
        aria-hidden="true"
        className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary font-display text-headline-md text-primary-on"
      >
        {showPhoto ? (
          <img
            src={hdPhotoUrl}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          initials
        )}
      </div>
    );
  }

  const themedId = theme.id;
  const palette = MEDALLION_PALETTES[themedId];
  const topPad = TOP_PADDING_BY_THEME[themedId][size];
  const yearLabel = theme.plaqueYear ?? new Date().getFullYear();

  const medallionSizeClass =
    size === 'sm'
      ? 'w-[42px] h-[42px]'
      : size === 'md'
        ? 'w-[58px] h-[58px]'
        : size === 'xl'
          ? 'w-[136px] h-[136px]'
          : 'w-[76px] h-[76px]';

  const circleSizeClass =
    size === 'sm'
      ? 'w-9 h-9 text-label-lg'
      : size === 'md'
        ? 'w-12 h-12 text-title-md'
        : size === 'xl'
          ? 'w-28 h-28 text-3xl'
          : 'w-16 h-16 text-headline-md';

  return (
    <div
      data-avatar-theme={themedId}
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center ${topPad}`}
    >
      {themedId === 'tahun_baru' ? (
        <NewYearPlaqueSvg size={size} uid={uid} yearLabel={yearLabel} />
      ) : (
        <AvatarOrnamentSvg theme={themedId} size={size} uid={uid} />
      )}

      <div className="relative flex items-center justify-center">
        {size === 'sm' ? (
          <svg
            className={`${medallionSizeClass} pointer-events-none`}
            viewBox="0 0 42 42"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id={`${uid}-medGoldSm`}
                x1="4"
                y1="4"
                x2="38"
                y2="38"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="45%" stopColor="#D97706" />
                <stop offset="75%" stopColor="#FDE68A" />
                <stop offset="100%" stopColor="#78350F" />
              </linearGradient>
            </defs>
            <circle
              cx="21"
              cy="21"
              r="19.5"
              stroke={`url(#${uid}-medGoldSm)`}
              strokeWidth="1.35"
            />
            <circle
              cx="21"
              cy="21"
              r="18.2"
              stroke={palette.innerRingColor}
              strokeWidth="0.65"
              strokeOpacity={palette.innerRingOpacity}
            />
            <circle
              cx="40.5"
              cy="21"
              r="1.15"
              fill={palette.sideStudFill}
              stroke={palette.sideStudStroke}
              strokeWidth="0.6"
            />
            <rect
              x="19.8"
              y="39.3"
              width="2.4"
              height="2.4"
              rx="0.4"
              transform="rotate(45 21 40.5)"
              fill={palette.bottomGemFill}
              stroke="#FEF3C7"
              strokeWidth="0.6"
            />
            <circle
              cx="1.5"
              cy="21"
              r="1.15"
              fill={palette.sideStudFill}
              stroke={palette.sideStudStroke}
              strokeWidth="0.6"
            />
          </svg>
        ) : (
          <svg
            className={`${medallionSizeClass} pointer-events-none`}
            viewBox="0 0 76 76"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id={`${uid}-medGoldLg`}
                x1="8"
                y1="8"
                x2="68"
                y2="68"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="45%" stopColor="#D97706" />
                <stop offset="75%" stopColor="#FDE68A" />
                <stop offset="100%" stopColor="#78350F" />
              </linearGradient>
            </defs>
            <circle
              cx="38"
              cy="38"
              r="35"
              stroke={`url(#${uid}-medGoldLg)`}
              strokeWidth={size === 'md' ? '1.85' : '1.75'}
            />
            <circle
              cx="38"
              cy="38"
              r="33.2"
              stroke={palette.innerRingColor}
              strokeWidth={size === 'md' ? '0.9' : '0.85'}
              strokeOpacity={palette.innerRingOpacity}
            />
            <circle
              cx="73"
              cy="38"
              r="1.7"
              fill={palette.sideStudFill}
              stroke={palette.sideStudStroke}
              strokeWidth="0.85"
            />
            <rect
              x="36.3"
              y="71.3"
              width="3.4"
              height="3.4"
              rx="0.6"
              transform="rotate(45 38 73)"
              fill={palette.bottomGemFill}
              stroke="#FEF3C7"
              strokeWidth="0.8"
            />
            <circle
              cx="3"
              cy="38"
              r="1.7"
              fill={palette.sideStudFill}
              stroke={palette.sideStudStroke}
              strokeWidth="0.85"
            />
          </svg>
        )}

        <div
          className={`${circleSizeClass} absolute flex items-center justify-center overflow-hidden rounded-full font-display text-amber-50 shadow-inner`}
          style={{
            background:
              'radial-gradient(circle at 30% 25%, #059669 0%, #006948 52%, #022C22 100%)',
          }}
        >
          {showPhoto ? (
            <img
              src={hdPhotoUrl}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <span>{initials}</span>
          )}
        </div>
      </div>
    </div>
  );
}

export function AvatarThemeBadge({
  theme,
  compact = false,
}: {
  theme: ResolvedAvatarTheme;
  compact?: boolean;
}) {
  if (theme.id === 'standard' || !theme.badgeLabel) {
    return null;
  }

  const badgeColors = BADGE_STYLES[theme.id];
  const sizingClass = compact
    ? 'px-2 py-0.5 text-[11px]'
    : 'px-2.5 py-0.5 text-label-sm';

  return (
    <span
      data-avatar-badge={theme.id}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-gradient-to-r font-medium shadow-xs ${badgeColors} ${sizingClass}`}
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rotate-45 bg-amber-300"
      />
      <span>{theme.badgeLabel}</span>
    </span>
  );
}
