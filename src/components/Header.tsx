import { ShoppingBag } from 'lucide-react';
import { AskimLogo } from './AskimLogo';

interface HeaderProps {
  cartCount: number;
  onOpenCart: () => void;
  onSelectGroup: (group: 'offers' | 'drinks' | 'all') => void;
}

export function Header({ cartCount, onOpenCart, onSelectGroup }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#0a0a0a]/95 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-8 px-4 sm:px-6 py-3">
        {/* Zone 1: Brand Logo */}
        <a
          href="#top"
          aria-label="أشكيم فود - الصفحة الرئيسية"
          className="focus-visible:outline-2 focus-visible:outline-[#f7e300] focus-visible:outline-offset-4 rounded-lg"
        >
          <AskimLogo size="sm" />
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-7 text-sm font-bold text-neutral-300"
        >
          <a
            href="#menu"
            onClick={() => onSelectGroup('all')}
            className="hover:text-[#f7e300] transition-colors whitespace-nowrap shrink-0"
          >
            القائمة
          </a>
          <a
            href="#menu"
            onClick={() => onSelectGroup('offers')}
            className="hover:text-[#f7e300] transition-colors whitespace-nowrap shrink-0"
          >
            العروض
          </a>
          <a
            href="#menu"
            onClick={() => onSelectGroup('drinks')}
            className="hover:text-[#f7e300] transition-colors whitespace-nowrap shrink-0"
          >
            المشروبات
          </a>
          <a
            href="#branches"
            className="hover:text-[#f7e300] transition-colors whitespace-nowrap shrink-0"
          >
            الفروع
          </a>
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`فتح السلة، عدد العناصر ${cartCount}`}
            className="inline-flex items-center gap-2 rounded-lg bg-[#f7e300] px-4 py-2.5 text-sm font-black text-[#0a0a0a] transition-colors hover:bg-[#ffed29] focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>السلة</span>
            <span
              data-testid="cart-count"
              className="font-latin text-base leading-none font-extrabold tabular-nums border-r border-[#0a0a0a]/25 pr-2"
            >
              {cartCount}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
