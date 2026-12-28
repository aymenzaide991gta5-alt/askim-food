import { Facebook, Instagram, MapPin, MessageCircle, Phone } from 'lucide-react';
import {
  DELIVERY_AREAS,
  FACEBOOK_URL,
  INSTAGRAM_URL,
  WHATSAPP_NUMBER,
} from '../data/menu';
import { BranchInfo, EvaluatedBranchStatus } from '../types/menu';
import { getBranchPhones } from '../utils/analytics';
import { formatWhatsappDisplay } from '../utils/store';
import { sanitizeDigitsOnly, sanitizeTelHref } from '../utils/security';
import { AskimLogo } from './AskimLogo';

interface FooterProps {
  branches: BranchInfo[];
  branchStatuses?: Record<string, EvaluatedBranchStatus>;
  wilayaName?: string;
  whatsappNumber?: string;
  onViewBranchMap: (branch: BranchInfo) => void;
}

export function Footer({
  branches,
  branchStatuses,
  wilayaName = 'عنابة',
  whatsappNumber = WHATSAPP_NUMBER,
  onViewBranchMap,
}: FooterProps) {
  return (
    <footer className="border-t border-white/10 bg-[#070707] text-neutral-300">
      <div className="askim-stripe" aria-hidden="true" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
        {/* Logo & delivery coverage */}
        <div className="space-y-4">
          <AskimLogo size="lg" showArabic />
          <p className="text-sm text-neutral-400 leading-relaxed max-w-sm">
            {wilayaName === 'عنابة'
              ? `التوصيل متوفر إلى ${DELIVERY_AREAS}`
              : `التوصيل متوفر في ولاية ${wilayaName} حسب الفروع والمناطق المضافة.`}
          </p>
        </div>

        {/* Branches preserved & extensible */}
        <div className="space-y-3">
          <h3 className="text-sm font-black text-[#f7e300]">فروع ولاية {wilayaName}</h3>
          <ul className="space-y-2.5 text-sm">
            {branches.length === 0 && (
              <li className="text-xs text-neutral-400">لا توجد فروع مضافة لهذه الولاية حالياً.</li>
            )}
            {branches.map((branch) => {
              const phones = getBranchPhones(branch);
              const status = branchStatuses?.[branch.id];
              const isOpen = status ? status.isOpen : true;
              const reason = status?.reason?.trim() ?? '';
              return (
                <li key={branch.id} className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-white">{branch.address || branch.name}</p>
                    {status && (
                      <span
                        data-testid={`footer-branch-status-${branch.id}`}
                        className={`rounded-full px-2 py-0.5 text-[10px] font-black leading-none whitespace-nowrap ${
                          isOpen ? 'bg-emerald-600/90 text-white' : 'bg-red-600/90 text-white'
                        }`}
                      >
                        {isOpen ? 'مفتوح' : 'مغلق'}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onViewBranchMap(branch)}
                      aria-label={`موقع فرع ${branch.name} على الخريطة`}
                      title={`عرض موقع فرع ${branch.name}`}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[#f7e300]/40 bg-[#f7e300]/10 text-[#f7e300] transition-colors hover:bg-[#f7e300] hover:text-[#0a0a0a] cursor-pointer shrink-0"
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  {reason && (
                    <p className={`text-xs leading-snug ${isOpen ? 'text-neutral-300' : 'text-red-300 font-bold'}`}>
                      {isOpen ? reason : `السبب: ${reason}`}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {phones.map((phone) => (
                      <a
                        key={phone}
                        dir="ltr"
                        href={sanitizeTelHref(phone) || undefined}
                        className="inline-flex items-center gap-1.5 font-latin text-sm sm:text-base font-bold text-[#f7e300] hover:underline tabular-nums"
                      >
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        {phone}
                      </a>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Direct order links */}
        <div className="space-y-3">
          <h3 className="text-sm font-black text-[#f7e300]">تواصل معنا</h3>
          <div className="flex flex-col gap-2 text-sm">
            <a
              dir="ltr"
              target="_blank"
              rel="noopener noreferrer"
              href={`https://wa.me/${sanitizeDigitsOnly(whatsappNumber, WHATSAPP_NUMBER)}`}
              className="inline-flex items-center gap-2 text-neutral-200 hover:text-[#f7e300] w-fit font-latin text-base font-bold tabular-nums"
            >
              <MessageCircle className="h-4 w-4 text-[#f7e300]" aria-hidden="true" />
              <span>WhatsApp: {formatWhatsappDisplay(whatsappNumber)}</span>
            </a>
            <a
              dir="ltr"
              target="_blank"
              rel="noopener noreferrer"
              href={INSTAGRAM_URL}
              className="inline-flex items-center gap-2 text-neutral-200 hover:text-[#f7e300] w-fit font-latin text-base font-bold"
            >
              <Instagram className="h-4 w-4 text-[#f7e300]" aria-hidden="true" />
              <span>@askimfood</span>
            </a>
            <a
              dir="ltr"
              target="_blank"
              rel="noopener noreferrer"
              href={FACEBOOK_URL}
              className="inline-flex items-center gap-2 text-neutral-200 hover:text-[#f7e300] w-fit font-latin text-base font-bold"
            >
              <Facebook className="h-4 w-4 text-[#f7e300]" aria-hidden="true" />
              <span>Askim Food Annaba</span>
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 py-4 text-center text-xs text-neutral-500">
        جميع الحقوق محفوظة © {new Date().getFullYear()} أشكيم فود (Askim Food) — {wilayaName}
      </div>
    </footer>
  );
}
