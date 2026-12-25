import React from 'react';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { BRAND, buildWhatsAppUrl, GENERATED_IMAGES } from '../lib/constants';
import { t } from '../lib/i18n';
import type { Language } from '../lib/types';

interface HeroSectionProps {
  lang: Language;
  onStartOrder: () => void;
  onBrowseCatalog: () => void;
}

export function HeroSection({ lang, onStartOrder, onBrowseCatalog }: HeroSectionProps) {
  return (
    <section className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-6 py-4 lg:py-8">
          <div className="flex items-center gap-3 text-xs text-[#6B5E62]">
            <span>{t(lang, 'heroKicker')}</span>
            <span aria-hidden="true">·</span>
            <span>{lang === 'si' ? BRAND.nameEn : BRAND.nameSi}</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold leading-[1.08] tracking-tight text-[#1E1618]">
            {t(lang, 'heroTitle')}
          </h1>

          <p className="text-base text-[#6B5E62] leading-relaxed max-w-xl">
            {t(lang, 'heroSubtitle')}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onStartOrder}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#4A1525] hover:bg-[#350E1A] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              {t(lang, 'heroCtaPrimary')}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onBrowseCatalog}
              className="px-6 py-3 bg-white border border-[#C59B5F] hover:bg-[#FAF6F0] text-[#4A1525] text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              {t(lang, 'heroCtaSecondary')}
            </button>
            <a
              href={buildWhatsAppUrl(
                BRAND.phones[0],
                'Hello Sugandhi Tailors! I would like to inquire about a custom garment order.',
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-medium text-[#6B5E62] hover:text-[#4A1525] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              {BRAND.phones[0]}
            </a>
          </div>
        </div>

        <div className="lg:col-span-6 relative rounded-2xl overflow-hidden bg-[#E8C9C3]/35 min-h-[300px] lg:min-h-[420px]">
          <img
            src={GENERATED_IMAGES.hero}
            alt="Sugandhi Tailors bespoke silk saree cutting table"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover lg:absolute lg:inset-0"
          />
          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#1E1618]/70 via-[#1E1618]/25 to-transparent flex items-end p-5">
            <p className="text-xs text-white/95 font-medium">
              {BRAND.nameEn} · {BRAND.phones.join(' / ')}
            </p>
          </div>
        </div>
      </div>

      {/* Balanced 4-column studio promise row below hero split */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 border-t border-b border-[#E6DDD4] py-5 text-sm">
        <div>
          <div className="font-semibold text-[#1E1618]">{t(lang, 'trustCraft')}</div>
          <div className="text-xs text-[#6B5E62] mt-0.5">
            {lang === 'si' ? 'සාරි ජැකට් සහ ගවුම් සඳහා' : 'Exact inch ↔ cm history vault'}
          </div>
        </div>
        <div>
          <div className="font-semibold text-[#1E1618]">{t(lang, 'trustBilingual')}</div>
          <div className="text-xs text-[#6B5E62] mt-0.5">
            {lang === 'si' ? 'ඕනෑම වේලාවක භාෂාව මාරු කරන්න' : 'Switch seamlessly anytime'}
          </div>
        </div>
        <div>
          <div className="font-semibold text-[#1E1618]">{t(lang, 'trustQuotes')}</div>
          <div className="text-xs text-[#6B5E62] mt-0.5">
            {lang === 'si' ? 'ඔබේ අනුමැතියෙන් පසු මැහුම් ඇරඹේ' : 'Approve pricing before cutting'}
          </div>
        </div>
        <div>
          <div className="font-semibold text-[#1E1618]">{t(lang, 'trustContact')}</div>
          <div className="text-xs text-[#6B5E62] mt-0.5">{BRAND.email}</div>
        </div>
      </div>
    </section>
  );
}
