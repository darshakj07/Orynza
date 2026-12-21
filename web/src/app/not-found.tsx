import Link from 'next/link';
import { BrandLogo } from '@/components/ui/BrandLogo';

export default function NotFound() {
  return (
    <div className="min-h-screen oz-page flex flex-col items-center justify-center px-6 text-center">
      <BrandLogo variant="auto" />
      <p className="mt-10 text-xs uppercase tracking-[0.3em] text-[#C6A15B] font-semibold">404 · Not Found</p>
      <h1 className="font-serif text-4xl sm:text-5xl oz-text mt-3">
        This Jewel Could Not Be Found
      </h1>
      <p className="text-sm oz-muted max-w-md mt-4 leading-relaxed">
        The piece or collection you requested may have been acquired or moved from our vault.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="px-7 py-3 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#C6A15B] dark:hover:bg-[#D4AF76] hover:text-[#111111] transition-colors"
        >
          Return Home
        </Link>
        <Link
          href="/jewellery"
          className="px-7 py-3 border border-[#C6A15B] oz-text text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#C6A15B]/15 transition-colors"
        >
          Explore Collection
        </Link>
      </div>
    </div>
  );
}
