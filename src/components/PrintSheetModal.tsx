import React from 'react';
import { Printer, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { BRAND, formatLkr } from '../lib/constants';
import { GARMENT_LABELS, ORDER_STATUS_META, PAYMENT_STATUS_LABELS } from '../lib/i18n';
import { convertMeasurementValue, getMeasurementFields } from '../lib/measurements';
import type { Language, MeasurementTemplateType, MeasurementUnit, OrderRecord } from '../lib/types';

export type PrintModalPayload =
  | {
      kind: 'job_sheet';
      customerName: string;
      customerPhone?: string;
      orderCode?: string;
      templateType: MeasurementTemplateType;
      label: string;
      unit: MeasurementUnit;
      values: Record<string, number>;
      notes: string;
      desiredDate?: string;
      garmentLabel?: string;
      rackCode?: string;
      assignedTailor?: string;
    }
  | { kind: 'invoice'; order: OrderRecord }
  | { kind: 'tag'; order: OrderRecord };

interface PrintSheetModalProps {
  lang: Language;
  payload: PrintModalPayload | null;
  onClose: () => void;
}

export function PrintSheetModal({ lang, payload, onClose }: PrintSheetModalProps) {
  if (!payload) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#1E1618]/55 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white rounded-xl shadow-2xl border border-[#E6DDD4] overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 bg-[#FAF6F0] border-b border-[#E6DDD4] no-print">
          <h3 className="text-lg font-semibold text-[#1E1618]">
            {payload.kind === 'job_sheet'
              ? lang === 'si'
                ? 'කැපුම් මාස්ටර් මැහුම් පත්‍රය'
                : 'Cutting-Master Job Sheet'
              : payload.kind === 'invoice'
                ? lang === 'si'
                  ? 'පාරිභෝගික බිල්පත'
                  : 'Thermal / A4 Invoice'
                : lang === 'si'
                  ? 'QR ඇඳුම් ටැගය'
                  : 'Printable Garment Tag'}
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#4A1525] hover:bg-[#350E1A] rounded-lg transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              {lang === 'si' ? 'මුද්‍රණය කරන්න' : 'Print'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-[#6B5E62] hover:bg-white rounded-lg transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-8 print-sheet">
          {/* Shared Brand Header */}
          <div className="flex items-center justify-between pb-5 border-b border-[#1E1618]/20">
            <div className="flex items-center gap-3.5">
              <img
                src={BRAND.logoPath}
                alt={BRAND.nameEn}
                className="w-14 h-14 object-contain rounded-lg border border-[#E6DDD4]"
              />
              <div>
                <h2 className="text-2xl font-semibold text-[#4A1525] leading-tight">
                  {BRAND.nameEn}
                </h2>
                <p className="text-xs text-[#6B5E62]">{BRAND.nameSi}</p>
              </div>
            </div>
            <div className="text-right text-[11px] font-mono text-[#6B5E62] leading-relaxed">
              <div>{BRAND.email}</div>
              <div>{BRAND.phones.join(' / ')}</div>
            </div>
          </div>

          {payload.kind === 'job_sheet' && (
            <div className="mt-6 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-[#6B5E62] block">Customer / පාරිභෝගිකයා</span>
                  <span className="font-semibold text-[#1E1618]">{payload.customerName}</span>
                </div>
                <div>
                  <span className="text-[#6B5E62] block">Sheet / වර්ගය</span>
                  <span className="font-semibold text-[#1E1618]">{payload.label}</span>
                </div>
                <div>
                  <span className="text-[#6B5E62] block">Order Code</span>
                  <span className="font-mono font-semibold text-[#4A1525]">
                    {payload.orderCode || 'VAULT-COPY'}
                  </span>
                </div>
                {payload.desiredDate && (
                  <div>
                    <span className="text-[#6B5E62] block">Target Date</span>
                    <span className="font-mono">{payload.desiredDate}</span>
                  </div>
                )}
                {payload.assignedTailor && (
                  <div>
                    <span className="text-[#6B5E62] block">Tailor</span>
                    <span>{payload.assignedTailor}</span>
                  </div>
                )}
                {payload.rackCode && (
                  <div>
                    <span className="text-[#6B5E62] block">Rack</span>
                    <span className="font-mono">{payload.rackCode}</span>
                  </div>
                )}
              </div>

              <table className="w-full text-sm border-collapse border border-[#D8CFC7]">
                <thead>
                  <tr className="bg-[#FAF6F0]">
                    <th className="text-left p-2.5 border border-[#D8CFC7] font-medium">Sinhala (සිංහල)</th>
                    <th className="text-left p-2.5 border border-[#D8CFC7] font-medium">English</th>
                    <th className="text-right p-2.5 border border-[#D8CFC7] font-medium">
                      {payload.unit === 'inch' ? 'Inches' : 'Cm'}
                    </th>
                    <th className="text-right p-2.5 border border-[#D8CFC7] font-medium">
                      {payload.unit === 'inch' ? 'Cm' : 'Inches'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {getMeasurementFields(payload.templateType).map((f) => {
                    const base = payload.values[f.key] ?? 0;
                    const altUnit: MeasurementUnit = payload.unit === 'inch' ? 'cm' : 'inch';
                    return (
                      <tr key={f.key}>
                        <td className="p-2 border border-[#E6DDD4]">{f.si}</td>
                        <td className="p-2 border border-[#E6DDD4]">{f.en}</td>
                        <td className="p-2 border border-[#E6DDD4] text-right font-mono tabular-nums font-semibold">
                          {convertMeasurementValue(base, payload.unit, payload.unit)}
                        </td>
                        <td className="p-2 border border-[#E6DDD4] text-right font-mono tabular-nums text-[#6B5E62]">
                          {convertMeasurementValue(base, payload.unit, altUnit)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="p-4 bg-[#FAF6F0] border border-[#E6DDD4] text-xs">
                <div className="font-semibold text-[#1E1618] mb-1">Fitting & Cutting Notes</div>
                <p className="text-[#6B5E62] whitespace-pre-wrap">
                  {payload.notes || 'Standard allowance with neat inner lining finish.'}
                </p>
              </div>
            </div>
          )}

          {payload.kind === 'invoice' && (
            <div className="mt-6 space-y-5 text-sm">
              <div className="flex flex-wrap justify-between gap-4">
                <div>
                  <div className="text-xs text-[#6B5E62]">Billed To</div>
                  <div className="font-semibold text-[#1E1618]">{payload.order.customerName}</div>
                  <div className="text-xs text-[#6B5E62]">{payload.order.customerPhone}</div>
                  <div className="text-xs text-[#6B5E62]">{payload.order.customerAddress}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#6B5E62]">Order Invoice</div>
                  <div className="font-mono text-base font-semibold text-[#4A1525]">
                    {payload.order.orderCode}
                  </div>
                  <div className="text-xs text-[#6B5E62]">
                    {new Date(payload.order.createdAt).toLocaleDateString()}
                  </div>
                </div>
              </div>

              <table className="w-full border-collapse border border-[#D8CFC7] text-xs">
                <thead>
                  <tr className="bg-[#FAF6F0]">
                    <th className="p-2.5 text-left border border-[#D8CFC7]">Description</th>
                    <th className="p-2.5 text-right border border-[#D8CFC7]">Amount (LKR)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="p-3 border border-[#E6DDD4]">
                      <div className="font-medium text-[#1E1618]">
                        {GARMENT_LABELS[payload.order.garmentType].en} / {GARMENT_LABELS[payload.order.garmentType].si}
                      </div>
                      <div className="text-[#6B5E62] mt-0.5">
                        {payload.order.customerOwnFabric
                          ? 'Customer Own Fabric'
                          : payload.order.fabricName || 'Selected Atelier Fabric'}
                        {payload.order.isExpress ? ' · Express 4-Day Priority' : ''}
                      </div>
                    </td>
                    <td className="p-3 border border-[#E6DDD4] text-right font-mono tabular-nums">
                      {formatLkr(payload.order.quotedPrice, lang)}
                    </td>
                  </tr>
                  {payload.order.discountAmount > 0 && (
                    <tr>
                      <td className="p-3 border border-[#E6DDD4] text-[#6B5E62]">Discount</td>
                      <td className="p-3 border border-[#E6DDD4] text-right font-mono tabular-nums text-emerald-800">
                        -{formatLkr(payload.order.discountAmount, lang)}
                      </td>
                    </tr>
                  )}
                  <tr className="bg-[#FAF6F0] font-semibold">
                    <td className="p-3 border border-[#D8CFC7]">Final Total</td>
                    <td className="p-3 border border-[#D8CFC7] text-right font-mono tabular-nums text-[#4A1525]">
                      {formatLkr(payload.order.finalPrice, lang)}
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 border border-[#E6DDD4] text-[#6B5E62]">
                      Paid ({PAYMENT_STATUS_LABELS[payload.order.paymentStatus].en})
                    </td>
                    <td className="p-3 border border-[#E6DDD4] text-right font-mono tabular-nums">
                      {formatLkr(payload.order.paidAmount, lang)}
                    </td>
                  </tr>
                  <tr className="font-semibold">
                    <td className="p-3 border border-[#D8CFC7]">Balance Due</td>
                    <td className="p-3 border border-[#D8CFC7] text-right font-mono tabular-nums">
                      {formatLkr(Math.max(0, payload.order.finalPrice - payload.order.paidAmount), lang)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="text-xs text-[#6B5E62] pt-2 border-t border-[#EFE7DD]">
                Bank Transfer: {BRAND.bankDetails.bankName} · {BRAND.bankDetails.branch} · Acc:{' '}
                <span className="font-mono text-[#1E1618]">{BRAND.bankDetails.accountNumber}</span> ({BRAND.bankDetails.accountName})
              </div>
            </div>
          )}

          {payload.kind === 'tag' && (
            <div className="mt-6 max-w-sm mx-auto border-2 border-[#4A1525] p-6 text-center space-y-4">
              <div className="text-xs font-mono text-[#6B5E62]">
                RACK {payload.order.rackCode || 'TBD'} · {payload.order.isExpress ? 'EXPRESS' : 'STANDARD'}
              </div>
              <div className="text-2xl font-mono font-semibold text-[#4A1525]">
                {payload.order.orderCode}
              </div>
              <div className="flex justify-center py-2">
                <QRCodeSVG
                  value={`SUGANDHI|${payload.order.orderCode}|${payload.order.customerPhone}`}
                  size={140}
                  fgColor="#4A1525"
                  bgColor="#FFFFFF"
                />
              </div>
              <div className="space-y-1 text-sm">
                <div className="font-semibold text-[#1E1618]">{payload.order.customerName}</div>
                <div className="text-xs text-[#6B5E62]">{payload.order.customerPhone}</div>
                <div className="text-xs text-[#4A1525] font-medium">
                  {GARMENT_LABELS[payload.order.garmentType].en} · {ORDER_STATUS_META[payload.order.status].en}
                </div>
                <div className="text-xs font-mono text-[#6B5E62]">
                  Due: {payload.order.desiredDate} · Tailor: {payload.order.assignedTailor || 'Unassigned'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
