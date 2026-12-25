import { z } from 'zod';
import type { MeasurementTemplateType, MeasurementUnit, GarmentType } from './types';

export interface MeasurementFieldDef {
  key: string;
  si: string;
  en: string;
  hintEn: string;
  hintSi: string;
  minInch: number;
  maxInch: number;
  defaultInch: number;
}

/**
 * 2A. Saree Jacket Measurements (template_type = 'saree_jacket') — 13 Exact Required Fields
 */
export const SAREE_JACKET_FIELDS: readonly MeasurementFieldDef[] = [
  { key: 'urahisa', si: 'උරහිස', en: 'Shoulder Width', hintEn: 'Bone to bone across back', hintSi: 'උරහිස් දෙක අතර දිග', minInch: 10, maxInch: 24, defaultInch: 14.5 },
  { key: 'papuwata', si: 'පපුවට', en: 'Bust / Chest', hintEn: 'Fullest part around bust', hintSi: 'පපුවේ පළලම කොටස වටා', minInch: 24, maxInch: 60, defaultInch: 36 },
  { key: 'inawata', si: 'ඉණට', en: 'Waist', hintEn: 'Under-rib band circumference', hintSi: 'ඉණ වට ප්‍රමාණය', minInch: 20, maxInch: 56, defaultInch: 30 },
  { key: 'point_usa', si: 'පොයින්ට් උස', en: 'Apex / Bust Point Height', hintEn: 'Shoulder seam to bust apex', hintSi: 'උරහිසේ සිට පපුවේ මුදුනට', minInch: 6, maxInch: 16, defaultInch: 10 },
  { key: 'adi_usa', si: 'අඩි උස', en: 'Under-Bust / Band Length', hintEn: 'Shoulder seam to under-bust', hintSi: 'උරහිසේ සිට පපුව යටට', minInch: 9, maxInch: 20, defaultInch: 13 },
  { key: 'jacket_usa', si: 'ජැකට් උස', en: 'Jacket Length (Front)', hintEn: 'Shoulder seam to front hem', hintSi: 'ඉදිරිපස ජැකට් උස', minInch: 11, maxInch: 24, defaultInch: 14.5 },
  { key: 'front_kara', si: 'ෆ්‍රන්ට් කර', en: 'Front Neck Depth', hintEn: 'Collar bone to front neckline', hintSi: 'ඉදිරිපස කරේ ගැඹුර', minInch: 2, maxInch: 12, defaultInch: 6.5 },
  { key: 'pitupasa_kara', si: 'පිටුපස කර', en: 'Back Neck Depth', hintEn: 'Nape to back neckline drop', hintSi: 'පිටුපස කරේ ගැඹුර', minInch: 1, maxInch: 14, defaultInch: 9 },
  { key: 'pitupasa_jacket_usa', si: 'පිටුපස ජැකට් උස', en: 'Back Jacket Length', hintEn: 'Nape to back hem', hintSi: 'පිටුපස ජැකට් මුළු උස', minInch: 11, maxInch: 24, defaultInch: 14 },
  { key: 'athadiga', si: 'අතදිග', en: 'Full Sleeve Length', hintEn: 'Shoulder cap to sleeve edge', hintSi: 'උරහිසේ සිට අතේ අගට', minInch: 2, maxInch: 28, defaultInch: 11 },
  { key: 'athawata', si: 'අතවට', en: 'Sleeve Circumference / Bicep', hintEn: 'Widest upper arm girth', hintSi: 'අතේ මහතම කොටස වටා', minInch: 7, maxInch: 24, defaultInch: 12.5 },
  { key: 'kihili_kata', si: 'කිහිලි කට', en: 'Armhole', hintEn: 'Around shoulder joint curve', hintSi: 'කිහිලි වට ප්‍රමාණය', minInch: 10, maxInch: 28, defaultInch: 16.5 },
  { key: 'ath_kada', si: 'අත් කඩ', en: 'Sleeve Cuff / Hem Opening', hintEn: 'Opening around sleeve edge', hintSi: 'අත අග වට ප්‍රමාණය', minInch: 6, maxInch: 22, defaultInch: 10.5 },
] as const;

/**
 * 2B. Normal Garments / Dresses Measurements (template_type = 'normal_garment') — 11 Exact Required Fields
 */
export const NORMAL_GARMENT_FIELDS: readonly MeasurementFieldDef[] = [
  { key: 'urahisa', si: 'උරහිස', en: 'Shoulder Width', hintEn: 'Bone to bone across back', hintSi: 'උරහිස් දෙක අතර දිග', minInch: 9, maxInch: 24, defaultInch: 15 },
  { key: 'papuwata', si: 'පපුවට', en: 'Chest / Bust', hintEn: 'Fullest part around chest', hintSi: 'පපුව වට ප්‍රමාණය', minInch: 20, maxInch: 60, defaultInch: 36 },
  { key: 'inawata', si: 'ඉණට', en: 'Waist', hintEn: 'Natural waistline circumference', hintSi: 'ඉණ වට ප්‍රමාණය', minInch: 18, maxInch: 56, defaultInch: 30 },
  { key: 'ukulawata', si: 'උකුලට', en: 'Hip', hintEn: 'Fullest part around hips', hintSi: 'උකුල වට ප්‍රමාණය', minInch: 22, maxInch: 66, defaultInch: 39 },
  { key: 'ina_usa', si: 'ඉණ උස', en: 'Waist Length (Torso)', hintEn: 'Shoulder seam to waist line', hintSi: 'උරහිසේ සිට ඉණට උස', minInch: 10, maxInch: 24, defaultInch: 15.5 },
  { key: 'saya_usa', si: 'සාය උස', en: 'Skirt Length', hintEn: 'Waist line to desired hem', hintSi: 'ඉණේ සිට සාය අගට උස', minInch: 12, maxInch: 50, defaultInch: 28 },
  { key: 'athadiga', si: 'අතදිග', en: 'Sleeve Length', hintEn: 'Shoulder cap to sleeve hem', hintSi: 'අතේ දිග', minInch: 2, maxInch: 28, defaultInch: 12 },
  { key: 'athawata', si: 'අතවට', en: 'Sleeve Opening / Bicep', hintEn: 'Upper arm circumference', hintSi: 'අත වට ප්‍රමාණය', minInch: 6, maxInch: 24, defaultInch: 12 },
  { key: 'kihilikata', si: 'කිහිලි කට', en: 'Armhole', hintEn: 'Around armhole seam curve', hintSi: 'කිහිලි වට ප්‍රමාණය', minInch: 10, maxInch: 28, defaultInch: 17 },
  { key: 'kara_gabua', si: 'කර ගැඹුර', en: 'Neck Depth', hintEn: 'Shoulder neck point to drop', hintSi: 'කරේ ගැඹුර', minInch: 2, maxInch: 12, defaultInch: 5.5 },
  { key: 'gawuma_usa', si: 'ගවුම උස', en: 'Dress / Frock Length', hintEn: 'Shoulder seam to frock hem', hintSi: 'උරහිසේ සිට ගවුමේ අගට උස', minInch: 18, maxInch: 65, defaultInch: 43.5 },
] as const;

export const INCH_TO_CM = 2.54;

export function getMeasurementFields(templateType: MeasurementTemplateType): readonly MeasurementFieldDef[] {
  return templateType === 'saree_jacket' ? SAREE_JACKET_FIELDS : NORMAL_GARMENT_FIELDS;
}

export function templateForGarment(garmentType: GarmentType): MeasurementTemplateType {
  return garmentType === 'saree_jacket' ? 'saree_jacket' : 'normal_garment';
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

/** Deterministic unit conversion (1 inch = 2.54 cm, rounded to 2 decimals on display) */
export function convertMeasurementValue(
  value: number,
  from: MeasurementUnit,
  to: MeasurementUnit,
): number {
  if (!Number.isFinite(value)) return 0;
  if (from === to) return round2(value);
  return from === 'inch' ? round2(value * INCH_TO_CM) : round2(value / INCH_TO_CM);
}

export function convertMeasurementMap(
  values: Record<string, number>,
  from: MeasurementUnit,
  to: MeasurementUnit,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(values)) {
    out[k] = convertMeasurementValue(Number(v), from, to);
  }
  return out;
}

export function defaultMeasurementValues(
  templateType: MeasurementTemplateType,
  unit: MeasurementUnit = 'inch',
): Record<string, number> {
  const fields = getMeasurementFields(templateType);
  const out: Record<string, number> = {};
  for (const f of fields) {
    out[f.key] = unit === 'inch' ? f.defaultInch : round2(f.defaultInch * INCH_TO_CM);
  }
  return out;
}

export function buildMeasurementZodSchema(
  templateType: MeasurementTemplateType,
  unit: MeasurementUnit,
) {
  const fields = getMeasurementFields(templateType);
  const shape: Record<string, z.ZodNumber> = {};
  for (const f of fields) {
    const min = unit === 'inch' ? f.minInch * 0.5 : round2(f.minInch * 0.5 * INCH_TO_CM);
    const max = unit === 'inch' ? f.maxInch * 1.25 : round2(f.maxInch * 1.25 * INCH_TO_CM);
    shape[f.key] = z
      .number({ message: `${f.en} (${f.si}) is required` })
      .finite()
      .min(min, `${f.en} must be ≥ ${round2(min)} ${unit}`)
      .max(max, `${f.en} must be ≤ ${round2(max)} ${unit}`);
  }
  return z.object(shape);
}

export function validateMeasurementValues(
  templateType: MeasurementTemplateType,
  unit: MeasurementUnit,
  values: Record<string, number>,
): { success: true; data: Record<string, number> } | { success: false; errors: Record<string, string> } {
  const schema = buildMeasurementZodSchema(templateType, unit);
  const parsed = schema.safeParse(values);
  if (parsed.success) {
    return { success: true, data: parsed.data };
  }
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? 'form');
    errors[key] = issue.message;
  }
  return { success: false, errors };
}

export function formatMeasurementSummary(
  templateType: MeasurementTemplateType,
  unit: MeasurementUnit,
  values: Record<string, number>,
  lang: 'en' | 'si',
): string {
  const fields = getMeasurementFields(templateType);
  const unitLabel = unit === 'inch' ? 'in' : 'cm';
  return fields
    .map((f) => {
      const v = values[f.key];
      return `${lang === 'si' ? f.si : f.en}: ${v !== undefined ? round2(v) : '-'} ${unitLabel}`;
    })
    .join(' · ');
}
