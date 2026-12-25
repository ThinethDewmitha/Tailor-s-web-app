import React, { useState } from 'react';
import { History, Pencil, Printer } from 'lucide-react';
import { convertMeasurementValue, getMeasurementFields } from '../lib/measurements';
import type { Language, MeasurementHistoryEntry, MeasurementRecord, MeasurementUnit } from '../lib/types';

interface MeasurementVaultCardProps {
  lang: Language;
  record: MeasurementRecord;
  history?: MeasurementHistoryEntry[];
  onEdit?: (record: MeasurementRecord) => void;
  onPrint?: (record: MeasurementRecord, unit: MeasurementUnit) => void;
  onSelectForOrder?: (record: MeasurementRecord) => void;
}

export function MeasurementVaultCard({
  lang,
  record,
  history = [],
  onEdit,
  onPrint,
  onSelectForOrder,
}: MeasurementVaultCardProps) {
  const [viewUnit, setViewUnit] = useState<MeasurementUnit>(record.unit);
  const [showHistory, setShowHistory] = useState(false);

  const fields = getMeasurementFields(record.templateType);

  return (
    <div className="bg-white border border-[#E6DDD4] rounded-xl p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-lg font-semibold text-[#1E1618]">{record.label}</h4>
          <p className="text-xs text-[#6B5E62] mt-0.5">
            {record.templateType === 'saree_jacket'
              ? lang === 'si'
                ? 'සාරි ජැකට් · ක්ෂේත්‍ර 13'
                : 'Saree Jacket · 13 fields'
              : lang === 'si'
                ? 'සාමාන්‍ය ඇඳුම් · ක්ෂේත්‍ර 11'
                : 'Normal Garment · 11 fields'}
            {' · '}
            v{record.version}
            {record.customerName ? ` · ${record.customerName}` : ''}
          </p>
        </div>

        <div className="inline-flex items-center p-0.5 bg-[#FAF6F0] border border-[#E6DDD4] rounded-md">
          <button
            type="button"
            onClick={() => setViewUnit('inch')}
            className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
              viewUnit === 'inch' ? 'bg-white text-[#4A1525] shadow-sm' : 'text-[#6B5E62]'
            }`}
          >
            in
          </button>
          <button
            type="button"
            onClick={() => setViewUnit('cm')}
            className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
              viewUnit === 'cm' ? 'bg-white text-[#4A1525] shadow-sm' : 'text-[#6B5E62]'
            }`}
          >
            cm
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 text-xs border-t border-b border-[#EFE7DD] py-3">
        {fields.map((f) => {
          const raw = record.values[f.key] ?? 0;
          const val = convertMeasurementValue(raw, record.unit, viewUnit);
          return (
            <div key={f.key} className="flex items-baseline justify-between gap-2">
              <span className="text-[#6B5E62] truncate">{lang === 'si' ? f.si : f.en}</span>
              <span className="font-mono tabular-nums font-medium text-[#1E1618] shrink-0">
                {val} {viewUnit === 'inch' ? '"' : 'cm'}
              </span>
            </div>
          );
        })}
      </div>

      {record.notes && (
        <p className="text-xs text-[#6B5E62] leading-relaxed">
          <span className="font-medium text-[#1E1618]">{lang === 'si' ? 'සටහන්: ' : 'Notes: '}</span>
          {record.notes}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(record)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#4A1525] bg-[#FAF6F0] hover:bg-[#EFE7DD] rounded-md transition-colors whitespace-nowrap"
            >
              <Pencil className="w-3.5 h-3.5" />
              {lang === 'si' ? 'සංස්කරණය' : 'Update'}
            </button>
          )}
          {onPrint && (
            <button
              type="button"
              onClick={() => onPrint(record, viewUnit)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E1618] bg-[#FAF6F0] hover:bg-[#EFE7DD] rounded-md transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              {lang === 'si' ? 'මුද්‍රණය' : 'Print'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#6B5E62] hover:text-[#1E1618] rounded-md transition-colors whitespace-nowrap"
          >
            <History className="w-3.5 h-3.5" />
            {lang === 'si' ? 'ඉතිහාසය' : 'History'} ({history.length})
          </button>
        </div>

        {onSelectForOrder && (
          <button
            type="button"
            onClick={() => onSelectForOrder(record)}
            className="px-3 py-1.5 text-xs font-medium text-white bg-[#4A1525] hover:bg-[#350E1A] rounded-md transition-colors whitespace-nowrap"
          >
            {lang === 'si' ? 'ඇණවුමට යොදන්න' : 'Use in Order'}
          </button>
        )}
      </div>

      {showHistory && (
        <div className="pt-3 border-t border-[#E6DDD4] space-y-2">
          {history.length === 0 ? (
            <p className="text-xs text-[#6B5E62]">
              {lang === 'si' ? 'පෙර අනුවාද සටහන් නොමැත.' : 'No previous versions archived yet.'}
            </p>
          ) : (
            history.map((entry) => (
              <div key={entry.id} className="text-xs bg-[#FAF6F0] rounded-lg p-3 space-y-1">
                <div className="flex items-center justify-between text-[#1E1618] font-medium">
                  <span>
                    v{entry.version} · {entry.unit}
                  </span>
                  <span className="font-mono text-[11px] text-[#6B5E62]">
                    {new Date(entry.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-[11px] text-[#6B5E62] font-mono">
                  {fields
                    .slice(0, 6)
                    .map((f) => `${f.en.split(' ')[0]}: ${convertMeasurementValue(entry.values[f.key] ?? 0, entry.unit, viewUnit)}`)
                    .join(' · ')}
                  {fields.length > 6 ? ' ...' : ''}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
