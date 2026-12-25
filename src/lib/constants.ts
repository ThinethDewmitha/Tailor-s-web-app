export const BRAND = {
  nameEn: 'Sugandhi Tailors',
  nameSi: 'සුගන්ධි ටේලර්ස්',
  email: 'sugandhitailors@gmail.com',
  phones: ['0741349403', '0726551780', '0759234092'] as const,
  whatsappPrimary: '94741349403',
  currencyEn: 'LKR',
  currencyPrefixEn: 'Rs.',
  currencyPrefixSi: 'රු.',
  logoPath: '/assets/aistudio/Gemini_Generated_Image_9774627cf4cc0d98_46de1fa4.jpeg',
  adminEmails: ['sugandhitailors@gmail.com'] as const,
  bankDetails: {
    bankName: 'Commercial Bank of Ceylon',
    accountName: 'Sugandhi Tailors',
    accountNumber: '8004 2910 3845',
    branch: 'Maharagama',
  },
} as const;

export const GENERATED_IMAGES = {
  hero: '/src/assets/images/hero_saree_atelier_1798215672110.jpg',
  sareeJacket: '/src/assets/images/design_saree_jacket_1798215672067.jpg',
  bridalFrock: '/src/assets/images/design_bridal_frock_1798215672902.jpg',
  kandyanSilk: '/src/assets/images/fabric_kandyan_silk_1798215675246.jpg',
  cottonBlush: '/src/assets/images/fabric_cotton_blush_1798215675258.jpg',
} as const;

export const GMAIL_SCOPES = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.readonly',
] as const;

export const LEAD_TIME_DAYS = {
  standard: 10,
  express: 4,
} as const;

export function formatLkr(amount: number, lang: 'en' | 'si'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-LK', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(safe));
  return lang === 'si' ? `රු. ${formatted}` : `Rs. ${formatted}`;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, '');
  const normalized = digits.startsWith('0') ? `94${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function generateOrderCode(year = new Date().getFullYear(), seq?: number): string {
  const num = seq ?? Math.floor(1000 + Math.random() * 9000);
  return `ST-${year}-${String(num).padStart(4, '0')}`;
}
