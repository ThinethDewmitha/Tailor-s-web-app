import { GENERATED_IMAGES } from './constants';
import type { DesignItem, FabricItem } from './types';

export const SAMPLE_FABRICS: Omit<FabricItem, 'id' | 'createdAt'>[] = [
  {
    nameEn: 'Kandyan Burgundy Raw Silk',
    nameSi: 'මහනුවර බර්ගන්ඩි අමු සිල්ක්',
    code: 'ST-FAB-01',
    category: 'Silk',
    imageUrl: GENERATED_IMAGES.kandyanSilk,
    swatchColor: '#4A1525',
    pricePerMeter: 3850,
    stockMeters: 24,
    lowStockThreshold: 6,
    stockStatus: 'in_stock',
    isActive: true,
  },
  {
    nameEn: 'Blush Handloom Cotton Linen',
    nameSi: 'රෝස පැහැ හෑන්ඩ්ලූම් කපු ලිනන්',
    code: 'ST-FAB-02',
    category: 'Cotton & Linen',
    imageUrl: GENERATED_IMAGES.cottonBlush,
    swatchColor: '#E8C9C3',
    pricePerMeter: 2150,
    stockMeters: 18,
    lowStockThreshold: 5,
    stockStatus: 'in_stock',
    isActive: true,
  },
  {
    nameEn: 'Champagne Gold Tissue Brocade',
    nameSi: 'ෂැම්පේන් රන් ටිෂූ බ්‍රොකේඩ්',
    code: 'ST-FAB-03',
    category: 'Bridal',
    imageUrl: GENERATED_IMAGES.kandyanSilk,
    swatchColor: '#C59B5F',
    pricePerMeter: 4900,
    stockMeters: 4,
    lowStockThreshold: 6,
    stockStatus: 'low_stock',
    isActive: true,
  },
  {
    nameEn: 'Ivory Bridal Duchess Satin',
    nameSi: 'ඇත්දළ පැහැ මනාලියන් සැටින්',
    code: 'ST-FAB-04',
    category: 'Bridal',
    imageUrl: GENERATED_IMAGES.cottonBlush,
    swatchColor: '#F3ECE2',
    pricePerMeter: 3200,
    stockMeters: 14,
    lowStockThreshold: 5,
    stockStatus: 'in_stock',
    isActive: true,
  },
  {
    nameEn: 'Classic School Uniform Poplin',
    nameSi: 'පාසල් නිල ඇඳුම් සුදු පොප්ලින්',
    code: 'ST-FAB-05',
    category: 'Uniform',
    swatchColor: '#F9FAFB',
    pricePerMeter: 980,
    stockMeters: 42,
    lowStockThreshold: 10,
    stockStatus: 'in_stock',
    isActive: true,
  },
];

export const SAMPLE_DESIGNS: Omit<DesignItem, 'id' | 'createdAt'>[] = [
  {
    titleEn: 'Royal Kandyan Zardozi Jacket',
    titleSi: 'රාජකීය මහනුවර සර්දෝසි සාරි ජැකට්',
    garmentType: 'saree_jacket',
    description: 'High mandarin collar with antique gold thread collar embroidery, cloth-covered buttons, and elbow sleeves.',
    imageUrl: GENERATED_IMAGES.sareeJacket,
    basePrice: 6500,
    isActive: true,
  },
  {
    titleEn: 'Pleated Ivory & Blush Midi Frock',
    titleSi: 'රැලි දැමූ ඇත්දළ හා රෝස ගවුම',
    garmentType: 'frock',
    description: 'Tailored modest elbow-sleeve bodice with contrast blush knife-pleat inset panels and invisible back zipper.',
    imageUrl: GENERATED_IMAGES.bridalFrock,
    basePrice: 8200,
    isActive: true,
  },
  {
    titleEn: 'Scalloped Back-Keyhole Silk Blouse',
    titleSi: 'පිටුපස කැපුම් මෝස්තර සිල්ක් ජැකට්',
    garmentType: 'saree_jacket',
    description: 'Deep scalloped back neckline with pearl tassel dori, full cotton voile lining, and princess-cut dart shaping.',
    imageUrl: GENERATED_IMAGES.sareeJacket,
    basePrice: 5400,
    isActive: true,
  },
  {
    titleEn: 'Bridal Party A-Line Silk Gown',
    titleSi: 'මනාලියන්ගේ පිරිවර A-Line සිල්ක් ගවුම',
    garmentType: 'bridal_party',
    description: 'Floor-length silhouette with contoured waistline, soft gathered sleeves, and breathable satin lining.',
    imageUrl: GENERATED_IMAGES.bridalFrock,
    basePrice: 14500,
    isActive: true,
  },
];

export function csvEscape(value: unknown): string {
  const s = String(value ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function triggerCsvDownload(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((r) => r.map(csvEscape).join(',')),
  ];
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
