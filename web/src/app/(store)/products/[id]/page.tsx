import type { Metadata } from 'next';
import { ProductDetailClient } from '@/components/store/ProductDetailClient';

export async function generateMetadata({
  params
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const readable = id
    .replace(/-[a-f0-9]{6,}$/i, '')
    .split('-')
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  return {
    title: readable || 'Fine Jewellery Piece',
    description:
      'Inspect BIS hallmarked gold, GIA/IGI certified diamonds, provenance details, and insured vault delivery on Orynza.'
  };
}

export default async function ProductDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <ProductDetailClient productId={id} initialProduct={null} initialRelated={[]} />;
}
