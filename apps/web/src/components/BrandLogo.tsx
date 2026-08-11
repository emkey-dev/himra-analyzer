const BRAND = 'Analyse Mon Son';

type BrandLogoProps = {
  size?: 'sm' | 'md' | 'lg' | 'hero';
  showWordmark?: boolean;
  className?: string;
};

const SIZE = {
  sm: { mark: 28, text: 'text-lg tracking-[0.08em]' },
  md: { mark: 36, text: 'text-2xl tracking-[0.06em]' },
  lg: { mark: 48, text: 'text-3xl tracking-[0.08em]' },
  hero: { mark: 0, text: '' },
} as const;

/** Waveform mark — matches generated brand (bordeaux → ember) */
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
        <linearGradient id="amsWave" x1="32" y1="8" x2="32" y2="56" gradientUnits="userSpaceOnUse">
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
        <rect key={x} x={x} y={y} width={w} height={h} rx="2" fill="url(#amsWave)" />
      ))}
    </svg>
  );
}

export function BrandLogo({
  size = 'md',
  showWordmark = true,
  className = '',
}: BrandLogoProps) {
  if (size === 'hero') {
    return (
      <img
        src="/logo.png"
        alt={BRAND}
        className={`h-[min(42vw,18rem)] w-[min(42vw,18rem)] rounded-[1.75rem] object-cover shadow-[0_0_0_1px_rgba(255,255,255,0.08)] md:h-72 md:w-72 ${className}`}
        width={288}
        height={288}
      />
    );
  }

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
