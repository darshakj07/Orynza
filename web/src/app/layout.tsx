import type { Metadata, Viewport } from 'next';
import { AppProviders } from '@/components/providers/AppProviders';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAF7F0' },
    { media: '(prefers-color-scheme: dark)', color: '#0E0D0B' }
  ]
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: {
    default: 'Orynza — Luxury Fine Jewellery Multi-Vendor Marketplace',
    template: '%s | Orynza Fine Jewellery'
  },
  description:
    'Discover certified 22K BIS hallmarked gold, GIA solitaire diamonds, bridal heirloom jewellery, and 950 platinum creations from India’s most trusted jewellery houses.',
  keywords: [
    'luxury jewellery marketplace',
    'BIS hallmarked gold jewellery',
    'GIA certified diamond rings',
    'bridal jewellery India',
    'platinum jewellery',
    'Orynza'
  ],
  icons: {
    icon: '/favicon.svg'
  },
  openGraph: {
    type: 'website',
    siteName: 'Orynza Fine Jewellery',
    title: 'Orynza — Elegance That Lasts Forever',
    description:
      'Explore fine gold, solitaire diamonds, and heirloom bridal jewellery crafted by verified jewellery houses.',
    images: [{ url: '/images/jewellery/hero-jewellery.jpg', width: 1200, height: 675, alt: 'Orynza Fine Jewellery' }]
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('orynzaTheme');if(t==='dark'){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){}})();`
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col oz-page">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
