import { Suspense } from 'react';
import type { Metadata } from 'next';
import { CatalogueView } from '@/components/store/CatalogueView';
import { ProductCardSkeleton } from '@/components/ui/LuxuryMotion';

function titleFromSlug(slug: string) {
  return slug
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const label = titleFromSlug(slug);
  return {
    title: `${label} Collection`,
    description: `Explore certified luxury ${label.toLowerCase()} crafted by verified jewellery houses on Orynza.`
  };
}

export default async function CollectionSlugPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-16">
          <ProductCardSkeleton count={6} />
        </div>
      }
    >
      <CatalogueView
        initialCategorySlug={slug}
        heading={titleFromSlug(slug)}
        subheading="Curated creations from verified Orynza jewellery houses with complete hallmark and certification transparency."
      />
    </Suspense>
  );
}
