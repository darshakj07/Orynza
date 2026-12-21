import { Suspense } from 'react';
import type { Metadata } from 'next';
import { CatalogueView } from '@/components/store/CatalogueView';
import { ProductCardSkeleton } from '@/components/ui/LuxuryMotion';

export const metadata: Metadata = {
  title: 'Fine Jewellery Catalogue',
  description: 'Filter certified gold, diamond, bridal, platinum, and gemstone jewellery across India’s finest jewellery houses.'
};

export default function JewelleryPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-16">
          <ProductCardSkeleton count={6} />
        </div>
      }
    >
      <CatalogueView />
    </Suspense>
  );
}
