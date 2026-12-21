import type { MetadataRoute } from 'next';

const COLLECTIONS = [
  'gold-jewellery',
  'diamond-jewellery',
  'bridal-jewellery',
  'rings',
  'necklaces',
  'earrings',
  'bangles',
  'bracelets',
  'pendants',
  'mangalsutra',
  'platinum-jewellery',
  'silver-jewellery',
  'wedding-collections',
  'gemstone-jewellery'
];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  return [
    { url: `${base}/`, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${base}/jewellery`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    ...COLLECTIONS.map(slug => ({
      url: `${base}/collections/${slug}`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.8
    }))
  ];
}
