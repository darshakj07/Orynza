import Link from 'next/link';
import { ShieldCheck, Award, Lock, Truck } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';

export function StoreFooter() {
  return (
    <footer className="oz-card-alt border-t oz-border">
      {/* Luxury Assurance Strip */}
      <div className="border-b oz-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {[
            { icon: ShieldCheck, title: 'BIS Hallmarked Gold', sub: 'HUID purity verified' },
            { icon: Award, title: 'GIA & IGI Certified', sub: 'Graded natural diamonds' },
            { icon: Truck, title: 'Insured Vault Transit', sub: 'Tamper-proof delivery' },
            { icon: Lock, title: 'Verified Houses Only', sub: 'Vetted master jewellers' }
          ].map(item => (
            <div key={item.title} className="flex items-start gap-2.5 sm:gap-3">
              <item.icon className="w-4 h-4 sm:w-5 sm:h-5 text-[#C6A15B] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs uppercase tracking-[0.1em] sm:tracking-[0.16em] font-semibold oz-text leading-snug">
                  {item.title}
                </p>
                <p className="text-[11px] sm:text-xs oz-muted mt-0.5">{item.sub}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Footer Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 grid grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-10">
        <div className="col-span-2 lg:col-span-1">
          <BrandLogo variant="auto" />
          <p className="text-xs oz-muted leading-relaxed mt-4 sm:mt-5 max-w-sm">
            Orynza curates certified fine and high jewellery from India&apos;s most respected
            independent jewellery houses — uniting heritage karigari with transparent provenance.
          </p>
        </div>

        <div>
          <h4 className="text-[11px] uppercase tracking-[0.2em] sm:tracking-[0.24em] text-[#C6A15B] font-sans font-semibold mb-3.5 sm:mb-4">
            Collections
          </h4>
          <ul className="space-y-2.5 text-xs oz-muted">
            <li><Link href="/collections/gold-jewellery" className="hover:text-[#C6A15B]">Gold Jewellery</Link></li>
            <li><Link href="/collections/diamond-jewellery" className="hover:text-[#C6A15B]">Diamond Jewellery</Link></li>
            <li><Link href="/collections/bridal-jewellery" className="hover:text-[#C6A15B]">Bridal High Jewellery</Link></li>
            <li><Link href="/collections/platinum-jewellery" className="hover:text-[#C6A15B]">950 Platinum</Link></li>
            <li><Link href="/collections/gemstone-jewellery" className="hover:text-[#C6A15B]">Precious Gemstones</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-[11px] uppercase tracking-[0.2em] sm:tracking-[0.24em] text-[#C6A15B] font-sans font-semibold mb-3.5 sm:mb-4">
            Client Services
          </h4>
          <ul className="space-y-2.5 text-xs oz-muted">
            <li><Link href="/jewellery" className="hover:text-[#C6A15B]">Complete Catalogue</Link></li>
            <li><Link href="/account" className="hover:text-[#C6A15B]">Track Your Order</Link></li>
            <li><Link href="/account?tab=wishlist" className="hover:text-[#C6A15B]">Saved Wishlist</Link></li>
            <li><Link href="/cart" className="hover:text-[#C6A15B]">Shopping Bag</Link></li>
            <li><Link href="/contact" className="hover:text-[#C6A15B]">Contact &amp; Support</Link></li>
          </ul>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <h4 className="text-[11px] uppercase tracking-[0.2em] sm:tracking-[0.24em] text-[#C6A15B] font-sans font-semibold mb-3.5 sm:mb-4">
            Jewellery Houses
          </h4>
          <ul className="space-y-2.5 text-xs oz-muted">
            <li><Link href="/seller-register" className="hover:text-[#C6A15B]">Apply as a Verified Seller</Link></li>
            <li><Link href="/seller/dashboard" className="hover:text-[#C6A15B]">Seller Atelier Portal</Link></li>
            <li><Link href="/login" className="hover:text-[#C6A15B]">Partner Sign In</Link></li>
          </ul>
          <p className="text-[11px] oz-muted mt-4 sm:mt-5">
            Private Concierge: concierge@orynza.com
          </p>
        </div>
      </div>

      <div className="border-t oz-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] oz-muted text-center sm:text-left">
          <span>© {new Date().getFullYear()} Orynza Fine Jewellery Marketplace. All rights reserved.</span>
          <span>BIS Hallmarked · GIA / IGI Verified Provenance</span>
        </div>
      </div>
    </footer>
  );
}
