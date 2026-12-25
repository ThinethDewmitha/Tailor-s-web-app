import React, { useMemo, useState } from 'react';
import { Printer, Ruler, Save } from 'lucide-react';
import {
  convertMeasurementMap,
  defaultMeasurementValues,
  getMeasurementFields,
  round2,
  validateMeasurementValues,
} from '../lib/measurements';
import type { Language, MeasurementTemplateType, MeasurementUnit } from '../lib/types';

interface MeasurementFormProps {
  lang: Language;
  templateType: MeasurementTemplateType;
  initialLabel?: string;
  initialUnit?: MeasurementUnit;
  initialValues?: Record<string, number>;
  initialNotes?: string;
  allowTemplateSwitch?: boolean;
  onTemplateChange?: (t: MeasurementTemplateType) => void;
  submitLabel?: string;
  onSubmit: (payload: {
    templateType: MeasurementTemplateType;
    label: string;
    unit: MeasurementUnit;
    values: Record<string, number>;
    notes: string;
  }) => void | Promise<void>;
  onPrint?: (payload: {
    templateType: MeasurementTemplateType;
    label: string;
    unit: MeasurementUnit;
    values: Record<string, number>;
    notes: string;
  }) => void;
  busy?: boolean;
}

export function MeasurementForm({
  lang,
  templateType,
  initialLabel,
  initialUnit = 'inch',
  initialValues,
  initialNotes = '',
  allowTemplateSwitch = false,
  onTemplateChange,
  submitLabel,
  onSubmit,
  onPrint,
  busy = false,
}: MeasurementFormProps) {
  const [unit, setUnit] = useState<MeasurementUnit>(initialUnit);
  const [label, setLabel] = useState<string>(
    initialLabel ?? (templateType === 'saree_jacket' ? 'My Saree Jacket' : 'My Dress Fit'),
  );
  const [values, setValues] = useState<Record<string, number>>(() =>
    initialValues && Object.keys(initialValues).length > 0
      ? initialValues
      : defaultMeasurementValues(templateType, initialUnit),
  );
  const [notes, setNotes] = useState<string>(initialNotes);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const fields = useMemo(() => getMeasurementFields(templateType), [templateType]);

  const handleUnitToggle = (nextUnit: MeasurementUnit) => {
    if (nextUnit === unit) return;
    setValues((prev) => convertMeasurementMap(prev, unit, nextUnit));
    setUnit(nextUnit);
    setErrors({});
  };

  const handleTemplateSelect = (next: MeasurementTemplateType) => {
    if (next === templateType) return;
    setValues(defaultMeasurementValues(next, unit));
    setErrors({});
    onTemplateChange?.(next);
  };

  const handleFieldChange = (key: string, raw: string) => {
    const parsed = raw === '' ? NaN : Number(raw);
    setValues((prev) => ({ ...prev, [key]: parsed }));
    if (errors[key]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateMeasurementValues(templateType, unit, values);
    if (!validation.success) {
      setErrors(validation.errors);
      return;
    }
    setErrors({});
    await onSubmit({
      templateType,
      label: label.trim() || (templateType === 'saree_jacket' ? 'Saree Jacket Sheet' : 'Normal Garment Sheet'),
      unit,
      values: validation.data,
      notes: notes.trim(),
    });
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E6DDD4]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#4A1525]">
            <Ruler className="w-4 h-4" />
            <h3 className="text-xl font-semibold">
              {templateType === 'saree_jacket'
                ? lang === 'si'
                  ? 'සාරි ජැකට් මිණුම් පත්‍රය'
                  : 'Saree Jacket Measurement Sheet'
                : lang === 'si'
                  ? 'සාමාන්‍ය ඇඳුම් / ගවුම් මිණුම්'
                  : 'Normal Garment / Dress Sheet'}
            </h3>
          </div>
          <p className="text-xs text-[#6B5E62]">
            {fields.length} {lang === 'si' ? 'අනිවාර්ය ක්ෂේත්‍ර' : 'required fields'} ·{' '}
            {lang === 'si' ? '1 අඟල = සෙ.මී. 2.54' : '1 inch = 2.54 cm'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {allowTemplateSwitch && (
            <div className="inline-flex items-center p-1 bg-[#FAF6F0] border border-[#E6DDD4] rounded-lg">
              <button
                type="button"
                onClick={() => handleTemplateSelect('saree_jacket')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  templateType === 'saree_jacket'
                    ? 'bg-[#4A1525] text-white'
                    : 'text-[#6B5E62] hover:text-[#1E1618]'
                }`}
              >
                {lang === 'si' ? 'සාරි ජැකට් (13)' : 'Saree Jacket (13)'}
              </button>
              <button
                type="button"
                onClick={() => handleTemplateSelect('normal_garment')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  templateType === 'normal_garment'
                    ? 'bg-[#4A1525] text-white'
                    : 'text-[#6B5E62] hover:text-[#1E1618]'
                }`}
              >
                {lang === 'si' ? 'ඇඳුම් / ගවුම් (11)' : 'Dress / Normal (11)'}
              </button>
            </div>
          )}

          <div className="inline-flex items-center p-1 bg-[#FAF6F0] border border-[#E6DDD4] rounded-lg">
            <button
              type="button"
              onClick={() => handleUnitToggle('inch')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                unit === 'inch'
                  ? 'bg-white text-[#4A1525] shadow-sm'
                  : 'text-[#6B5E62] hover:text-[#1E1618]'
              }`}
            >
              {lang === 'si' ? 'අඟල් (in)' : 'Inches (in)'}
            </button>
            <button
              type="button"
              onClick={() => handleUnitToggle('cm')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                unit === 'cm'
                  ? 'bg-white text-[#4A1525] shadow-sm'
                  : 'text-[#6B5E62] hover:text-[#1E1618]'
              }`}
            >
              {lang === 'si' ? 'සෙ.මී. (cm)' : 'Centimeters (cm)'}
            </button>
          </div>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[#6B5E62] mb-1.5">
          {lang === 'si' ? 'මිණුම් පැතිකඩ නම' : 'Profile Label'}
        </label>
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={lang === 'si' ? 'උදා: මංගල සාරි ජැකට්' : 'e.g., Bridal Saree Jacket'}
          className="w-full sm:max-w-sm px-3.5 py-2.5 text-sm bg-white border border-[#D8CFC7] rounded-lg focus:outline-none focus:border-[#4A1525] focus:ring-1 focus:ring-[#4A1525]"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {fields.map((field) => {
          const val = values[field.key];
          const displayVal = Number.isFinite(val) ? String(round2(val)) : '';
          const fieldError = errors[field.key];
          return (
            <div
              key={field.key}
              className={`p-3.5 rounded-lg border transition-colors ${
                fieldError
                  ? 'border-red-400 bg-red-50/40'
                  : 'border-[#E6DDD4] bg-[#FAF6F0]/55 hover:border-[#C59B5F]'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor={`m-${field.key}`} className="text-sm font-medium text-[#1E1618]">
                  {lang === 'si' ? field.si : field.en}
                </label>
                <span className="text-xs text-[#6B5E62] whitespace-nowrap">
                  {lang === 'si' ? field.en : field.si}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <input
                  id={`m-${field.key}`}
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  value={displayVal}
                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#D8CFC7] rounded-md focus:outline-none focus:border-[#4A1525] focus:ring-1 focus:ring-[#4A1525]"
                />
                <span className="text-xs font-mono text-[#6B5E62] w-7 text-right shrink-0">
                  {unit === 'inch' ? 'in' : 'cm'}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-[#6B5E62]">
                {lang === 'si' ? field.hintSi : field.hintEn}
              </p>
              {fieldError && <p className="mt-1 text-xs text-red-700">{fieldError}</p>}
            </div>
          );
        })}
      </div>

      <div>
        <label className="block text-xs font-medium text-[#6B5E62] mb-1.5">
          {lang === 'si' ? 'ඇඳ බැලීමේ හා මැහුම් සටහන්' : 'Fitting & Cutting-Master Notes'}
        </label>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={
            lang === 'si'
              ? 'පෑඩ්, සිප්, ලයිනිං, කෙටි හෝ දිග අත් පිළිබඳ විශේෂ සටහන්...'
              : 'Padding preference, invisible zip side, dart shaping, lining softness, shoulder slope notes...'
          }
          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8CFC7] rounded-lg focus:outline-none focus:border-[#4A1525] focus:ring-1 focus:ring-[#4A1525]"
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        {onPrint && (
          <button
            type="button"
            onClick={() =>
              onPrint({
                templateType,
                label: label.trim() || 'Measurement Sheet',
                unit,
                values,
                notes: notes.trim(),
              })
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#4A1525] border border-[#C59B5F] bg-white hover:bg-[#FAF6F0] rounded-lg transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            {lang === 'si' ? 'මුද්‍රණය කරන්න' : 'Print Sheet'}
          </button>
        )}
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#4A1525] hover:bg-[#350E1A] rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          {busy
            ? lang === 'si'
              ? 'සුරකිමින්...'
              : 'Saving...'
            : submitLabel ?? (lang === 'si' ? 'මිණුම් සුරකින්න' : 'Save Measurement Version')}
        </button>
      </div>
    </form>
  );
}
