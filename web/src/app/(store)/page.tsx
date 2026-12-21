import { HomeClient } from '@/components/store/HomeClient';

export const revalidate = 60;

export default function HomePage() {
  return <HomeClient initialProducts={[]} initialCategories={[]} initialHouses={[]} />;
}
