const BRAND = 'Analyse Mon Son';

type BrandLogoProps = {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
};

const SIZE = {
  sm: { mark: 28, text: 'text-lg tracking-[0.08em]' },
  md: { mark: 36, text: 'text-xl tracking-[0.06em]' },
  lg: { mark: 44, text: 'text-2xl tracking-[0.08em]' },
} as const;

export function BrandMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <defs>
        <linearGradient id="amsWaveAdmin" x1="32" y1="8" x2="32" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E4572E" />
          <stop offset="1" stopColor="#7A1F2B" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="#0A0A0A" />
      {[
        [10, 38, 6, 18],
        [20, 28, 6, 28],
        [30, 14, 6, 42],
        [40, 22, 6, 34],
        [50, 34, 6, 22],
      ].map(([x, y, w, h]) => (
        <rect key={x} x={x} y={y} width={w} height={h} rx="2" fill="url(#amsWaveAdmin)" />
      ))}
    </svg>
  );
}

export function BrandLogo({
  size = 'md',
  showWordmark = true,
  className = '',
}: BrandLogoProps) {
  const dims = SIZE[size];

  return (
    <span className={`inline-flex items-center gap-2.5 text-white ${className}`}>
      <BrandMark size={dims.mark} />
      {showWordmark ? (
        <span className={`font-display leading-none ${dims.text}`}>
          ANALYSE MON SON
        </span>
      ) : (
        <span className="sr-only">{BRAND}</span>
      )}
    </span>
  );
}

export const BRAND_NAME = BRAND;
