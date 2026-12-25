import React, { useState } from 'react';
import { ZoomIn, X } from 'lucide-react';
import { formatLkr } from '../lib/constants';
import { GARMENT_LABELS, STOCK_STATUS_LABELS } from '../lib/i18n';
import type { DesignItem, FabricItem, Language } from '../lib/types';

interface CatalogViewProps {
  lang: Language;
  designs: DesignItem[];
  fabrics: FabricItem[];
  onPickDesign: (design: DesignItem) => void;
  onPickFabric: (fabric: FabricItem) => void;
}

export function CatalogView({
  lang,
  designs,
  fabrics,
  onPickDesign,
  onPickFabric,
}: CatalogViewProps) {
  const [section, setSection] = useState<'designs' | 'fabrics'>('designs');
  const [zoomFabric, setZoomFabric] = useState<FabricItem | null>(null);

  const visibleDesigns = designs.filter((d) => d.isActive);
  const visibleFabrics = fabrics.filter((f) => f.isActive);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-semibold text-[#1E1618]">
            {lang === 'si' ? 'මෝස්තර සහ රෙදි වර්ග' : 'Lookbook & Fabrics (Redi Warga)'}
          </h2>
          <p className="text-sm text-[#6B5E62] mt-1">
            {lang === 'si'
              ? 'ඕනෑම මෝස්තරයක් හෝ රෙදි වර්ගයක් තෝරා කෙළින්ම ඇණවුම ආරම්භ කරන්න.'
              : 'Tap any design or fabric swatch to pre-fill your custom order.'}
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-white border border-[#E6DDD4] rounded-lg">
          <button
            type="button"
            onClick={() => setSection('designs')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              section === 'designs' ? 'bg-[#4A1525] text-white' : 'text-[#6B5E62] hover:text-[#1E1618]'
            }`}
          >
            {lang === 'si' ? `මෝස්තර (${visibleDesigns.length})` : `Designs (${visibleDesigns.length})`}
          </button>
          <button
            type="button"
            onClick={() => setSection('fabrics')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              section === 'fabrics' ? 'bg-[#4A1525] text-white' : 'text-[#6B5E62] hover:text-[#1E1618]'
            }`}
          >
            {lang === 'si' ? `රෙදි වර්ග (${visibleFabrics.length})` : `Fabrics (${visibleFabrics.length})`}
          </button>
        </div>
      </div>

      {section === 'designs' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {visibleDesigns.map((d) => (
            <article
              key={d.id}
              className="bg-white border border-[#E6DDD4] rounded-xl overflow-hidden flex flex-col hover:border-[#C59B5F] transition-colors"
            >
              <div className="aspect-[3/4] bg-[#EFE7DD] overflow-hidden">
                {d.imageUrl ? (
                  <img
                    src={d.imageUrl}
                    alt={d.titleEn}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-6 text-center text-sm text-[#6B5E62]">
                    {lang === 'si' ? d.titleSi : d.titleEn}
                  </div>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col gap-2">
                <div className="text-xs text-[#6B5E62]">
                  {lang === 'si' ? GARMENT_LABELS[d.garmentType].si : GARMENT_LABELS[d.garmentType].en}
                </div>
                <h3 className="text-lg font-semibold text-[#1E1618] leading-snug">
                  {lang === 'si' ? d.titleSi : d.titleEn}
                </h3>
                <p className="text-xs text-[#6B5E62] line-clamp-2 flex-1">{d.description}</p>
                <div className="pt-3 mt-1 border-t border-[#EFE7DD] flex items-center justify-between gap-2">
                  <span className="font-mono tabular-nums text-sm font-semibold text-[#4A1525]">
                    {formatLkr(d.basePrice, lang)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onPickDesign(d)}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#4A1525] hover:bg-[#350E1A] rounded-md transition-colors whitespace-nowrap"
                  >
                    {lang === 'si' ? 'තෝරන්න' : 'Select'}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {visibleFabrics.map((f) => (
            <article
              key={f.id}
              className="bg-white border border-[#E6DDD4] rounded-xl overflow-hidden flex flex-col hover:border-[#C59B5F] transition-colors"
            >
              <div className="aspect-[4/3] relative bg-[#EFE7DD] overflow-hidden">
                {f.imageUrl ? (
                  <img
                    src={f.imageUrl}
                    alt={f.nameEn}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div
                    className="w-full h-full"
                    style={{ backgroundColor: f.swatchColor || '#E8C9C3' }}
                  />
                )}
                <button
                  type="button"
                  onClick={() => setZoomFabric(f)}
                  className="absolute bottom-2.5 right-2.5 p-2 rounded-lg bg-white/90 text-[#1E1618] hover:bg-white shadow-sm transition-colors"
                  aria-label="Zoom swatch"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 flex-1 flex flex-col gap-1.5">
                <div className="text-xs text-[#6B5E62]">
                  {f.category} · <span className="font-mono">{f.code}</span>
                </div>
                <h3 className="text-lg font-semibold text-[#1E1618] leading-snug">
                  {lang === 'si' ? f.nameSi : f.nameEn}
                </h3>
                <div className="text-xs text-[#6B5E62]">
                  {lang === 'si'
                    ? STOCK_STATUS_LABELS[f.stockStatus].si
                    : STOCK_STATUS_LABELS[f.stockStatus].en}
                  {' · '}
                  <span className="font-mono tabular-nums">{f.stockMeters}m</span>
                </div>
                <div className="pt-3 mt-auto border-t border-[#EFE7DD] flex items-center justify-between gap-2">
                  <span className="font-mono tabular-nums text-sm font-semibold text-[#4A1525]">
                    {formatLkr(f.pricePerMeter, lang)}/m
                  </span>
                  <button
                    type="button"
                    disabled={f.stockStatus === 'out_of_stock'}
                    onClick={() => onPickFabric(f)}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#4A1525] hover:bg-[#350E1A] rounded-md transition-colors disabled:opacity-40 whitespace-nowrap"
                  >
                    {lang === 'si' ? 'තෝරන්න' : 'Use Fabric'}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {zoomFabric && (
        <div
          className="fixed inset-0 z-50 bg-[#1E1618]/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomFabric(null)}
        >
          <div
            className="max-w-lg w-full bg-white rounded-xl overflow-hidden border border-[#E6DDD4]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[4/3] bg-[#EFE7DD]">
              {zoomFabric.imageUrl ? (
                <img
                  src={zoomFabric.imageUrl}
                  alt={zoomFabric.nameEn}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full" style={{ backgroundColor: zoomFabric.swatchColor }} />
              )}
            </div>
            <div className="p-5 flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-[#1E1618]">
                  {lang === 'si' ? zoomFabric.nameSi : zoomFabric.nameEn}
                </div>
                <div className="text-xs text-[#6B5E62] mt-0.5">
                  {zoomFabric.code} · {formatLkr(zoomFabric.pricePerMeter, lang)}/m · {zoomFabric.stockMeters}m
                </div>
              </div>
              <button
                type="button"
                onClick={() => setZoomFabric(null)}
                className="p-2 rounded-lg text-[#6B5E62] hover:bg-[#FAF6F0]"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
