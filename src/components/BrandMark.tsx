interface BrandMarkProps {
  variant?: 'navy' | 'teal' | 'bare';
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  xs: 'w-5 h-5',
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
};

/**
 * Shared GENCARE brand emblem matching /public/favicon.svg and /public/gencare-logo.svg.
 * Reuse this component wherever the clinic logo or sidebar mark appears.
 */
export function BrandMark({ variant = 'navy', size = 'sm', className = '' }: BrandMarkProps) {
  const sizeClass = SIZE_CLASSES[size];

  if (variant === 'bare') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        aria-hidden="true"
        className={`${sizeClass} shrink-0 ${className}`}
      >
        <path
          d="M11 33h10l5-14 7 26 6-18 4 6h10"
          fill="none"
          stroke="currentColor"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="49" cy="18" r="4.5" fill="#167D89" />
      </svg>
    );
  }

  const bg = variant === 'teal' ? '#167D89' : '#102A43';
  const dotPrimary = variant === 'teal' ? '#102A43' : '#167D89';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={`${sizeClass} shrink-0 ${className}`}
    >
      <rect width="64" height="64" rx="14" fill={bg} />
      <path
        d="M11 33h10l5-14 7 26 6-18 4 6h10"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="49" cy="18" r="4" fill={dotPrimary} />
      <circle cx="15" cy="46" r="3" fill="#9FE0D7" />
    </svg>
  );
}
