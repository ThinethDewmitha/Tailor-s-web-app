export type Language = 'en' | 'si';
export type UserRole = 'customer' | 'admin';
export type OrderSource = 'online' | 'physical';
export type PurchaseType = 'pickup' | 'delivery';
export type PaymentMode = 'online' | 'physical';
export type PaymentStatus = 'unpaid' | 'pending_review' | 'partial' | 'paid' | 'rejected';
export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';
export type MeasurementTemplateType = 'saree_jacket' | 'normal_garment';
export type MeasurementUnit = 'inch' | 'cm';

export type GarmentType =
  | 'saree_jacket'
  | 'frock'
  | 'skirt'
  | 'school_frock'
  | 'blouse'
  | 'womens_wear'
  | 'kids_wear'
  | 'bridal_party'
  | 'custom';

export type OrderStatus =
  | 'pending_quote'
  | 'awaiting_confirmation'
  | 'confirmed'
  | 'cutting'
  | 'stitching'
  | 'fitting'
  | 'ready'
  | 'completed'
  | 'cancelled';

export type ActiveTab =
  | 'studio'
  | 'orders'
  | 'measurements'
  | 'catalog'
  | 'assistant'
  | 'admin';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  role: UserRole;
  preferredLang: Language;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FabricItem {
  id: string;
  nameEn: string;
  nameSi: string;
  code: string;
  category: string;
  imageUrl?: string;
  swatchColor: string;
  pricePerMeter: number;
  stockMeters: number;
  lowStockThreshold: number;
  stockStatus: StockStatus;
  isActive: boolean;
  createdAt: string;
}

export interface DesignItem {
  id: string;
  titleEn: string;
  titleSi: string;
  garmentType: GarmentType;
  description: string;
  imageUrl?: string;
  basePrice: number;
  isActive: boolean;
  createdAt: string;
}

export interface MeasurementRecord {
  id: string;
  customerId: string;
  customerName?: string;
  templateType: MeasurementTemplateType;
  label: string;
  unit: MeasurementUnit;
  values: Record<string, number>;
  version: number;
  notes: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface MeasurementHistoryEntry {
  id: string;
  measurementId: string;
  customerId: string;
  templateType: MeasurementTemplateType;
  unit: MeasurementUnit;
  values: Record<string, number>;
  version: number;
  notes: string;
  changedBy: string;
  createdAt: string;
}

export interface OrderPriceHistoryEntry {
  id: string;
  orderId: string;
  oldQuotedPrice: number;
  newQuotedPrice: number;
  oldFinalPrice: number;
  newFinalPrice: number;
  discountAmount: number;
  reason: string;
  changedBy: string;
  createdAt: string;
}

export interface OrderMessage {
  id: string;
  orderId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  body: string;
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress: string;
  measurementId?: string;
  measurementSnapshot?: {
    templateType: MeasurementTemplateType;
    label: string;
    unit: MeasurementUnit;
    values: Record<string, number>;
    version: number;
    notes: string;
  };
  source: OrderSource;
  purchaseType: PurchaseType;
  garmentType: GarmentType;
  fabricId?: string;
  fabricName?: string;
  fabricPricePerMeter?: number;
  customerOwnFabric: boolean;
  designId?: string;
  designTitle?: string;
  customDesignUrls: string[];
  description: string;
  desiredDate: string;
  isExpress: boolean;
  quotedPrice: number;
  discountAmount: number;
  finalPrice: number;
  paidAmount: number;
  status: OrderStatus;
  paymentMode: PaymentMode;
  paymentStatus: PaymentStatus;
  assignedTailor: string;
  rackCode: string;
  fittingDate: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentProof {
  id: string;
  orderId: string;
  orderCode: string;
  customerId: string;
  customerName: string;
  amount: number;
  method: 'bank_transfer' | 'cash' | 'card' | 'online_gateway';
  referenceCode: string;
  proofUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface NotificationLog {
  id: string;
  orderId: string;
  orderCode: string;
  customerId: string;
  customerName: string;
  channel: 'gmail' | 'whatsapp' | 'sms' | 'in_app';
  recipient: string;
  templateKey: string;
  message: string;
  status: 'queued' | 'sent' | 'failed';
  errorMessage?: string;
  sentAt?: string;
  createdAt: string;
}

export interface FittingAppointment {
  id: string;
  orderId: string;
  orderCode: string;
  customerId: string;
  customerName: string;
  scheduledAt: string;
  locationMode: 'in_shop' | 'virtual';
  notes: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  model?: string;
  thoughtSummary?: string;
  imagePreview?: string;
  timestamp: string;
}
