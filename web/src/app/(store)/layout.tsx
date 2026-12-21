import { StoreHeader } from '@/components/store/StoreHeader';
import { StoreFooter } from '@/components/store/StoreFooter';
import { ConciergeWidget } from '@/components/store/ConciergeWidget';
import { PageEnter } from '@/components/ui/LuxuryMotion';

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col oz-page">
      <StoreHeader />
      <main className="flex-1">
        <PageEnter>{children}</PageEnter>
      </main>
      <StoreFooter />
      <ConciergeWidget />
    </div>
  );
}
