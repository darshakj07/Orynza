import Link from 'next/link';

interface BrandLogoProps {
  variant?: 'auto' | 'dark' | 'light';
  href?: string;
  compact?: boolean;
}

export function BrandLogo({ variant = 'auto', href = '/', compact = false }: BrandLogoProps) {
  const textColor =
    variant === 'light'
      ? 'text-[#FAF7F0]'
      : variant === 'dark'
      ? 'text-[#111111]'
      : 'text-[var(--oz-text)]';
  const subColor =
    variant === 'light'
      ? 'text-[#E8D8B5]/70'
      : variant === 'dark'
      ? 'text-[#24211D]/60'
      : 'text-[var(--oz-text-muted)]';

  return (
    <Link href={href} className="inline-flex items-center gap-2 sm:gap-3 group select-none shrink-0 whitespace-nowrap">
      <span className="w-7 h-7 sm:w-9 sm:h-9 rounded-sm bg-[#111111] border border-[#C6A15B]/70 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
        <svg viewBox="0 0 36 36" className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true">
          <circle cx="18" cy="19" r="9" fill="none" stroke="#D4AF76" strokeWidth="1.8" />
          <path d="M18 5 L20.4 8.5 L18 10.6 L15.6 8.5 Z" fill="#C6A15B" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className={`font-serif text-[1.05rem] sm:text-[1.3rem] font-semibold tracking-[0.16em] sm:tracking-[0.26em] uppercase ${textColor}`}>
          ORYNZA
        </span>
        {!compact && (
          <span className={`text-[0.46rem] sm:text-[0.58rem] uppercase tracking-[0.2em] sm:tracking-[0.34em] mt-0.5 sm:mt-1 font-medium ${subColor}`}>
            Fine Jewellery
          </span>
        )}
      </span>
    </Link>
  );
}
