import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { SAMPLE_DESIGNS, SAMPLE_FABRICS } from './catalogDefaults';
import { BRAND, generateOrderCode } from './constants';
import { db, handleFirestoreError, OperationType } from './firebase';
import { buildCompletionMessage } from './i18n';
import type {
  AuditLog,
  DesignItem,
  FabricItem,
  FittingAppointment,
  Language,
  MeasurementHistoryEntry,
  MeasurementRecord,
  MeasurementTemplateType,
  MeasurementUnit,
  NotificationLog,
  OrderMessage,
  OrderRecord,
  PaymentProof,
  UserProfile,
} from './types';

function nowIso(): string {
  return new Date().toISOString();
}

export function isAdminEmail(email?: string | null): boolean {
  return Boolean(email && BRAND.adminEmails.includes(email.toLowerCase() as (typeof BRAND.adminEmails)[number]));
}

export async function ensureUserProfile(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
}): Promise<UserProfile> {
  const path = `profiles/${user.uid}`;
  try {
    const ref = doc(db, 'profiles', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<UserProfile, 'id'>) };
    }
    const ts = nowIso();
    const role = isAdminEmail(user.email) ? 'admin' : 'customer';
    const data: Omit<UserProfile, 'id'> = {
      fullName: (user.displayName || user.email?.split('@')[0] || 'Customer').slice(0, 120),
      email: (user.email || '').toLowerCase(),
      phone: '',
      address: '',
      role,
      preferredLang: 'en',
      notes: '',
      createdAt: ts,
      updatedAt: ts,
    };
    await setDoc(ref, data);
    return { id: user.uid, ...data };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  patch: Partial<Pick<UserProfile, 'fullName' | 'phone' | 'address' | 'preferredLang' | 'notes'>>,
): Promise<void> {
  const path = `profiles/${uid}`;
  try {
    await updateDoc(doc(db, 'profiles', uid), {
      ...patch,
      updatedAt: nowIso(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchPublicCatalog(): Promise<{
  fabrics: FabricItem[];
  designs: DesignItem[];
}> {
  try {
    const [fabSnap, desSnap] = await Promise.all([
      getDocs(query(collection(db, 'fabrics'), limit(60))),
      getDocs(query(collection(db, 'designs'), limit(60))),
    ]);
    return {
      fabrics: fabSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FabricItem, 'id'>) })),
      designs: desSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DesignItem, 'id'>) })),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'fabrics/designs');
  }
}

export async function seedStarterCatalog(): Promise<void> {
  try {
    const batch = writeBatch(db);
    const ts = nowIso();
    SAMPLE_FABRICS.forEach((f, idx) => {
      batch.set(doc(db, 'fabrics', `starter-fab-${idx + 1}`), { ...f, createdAt: ts });
    });
    SAMPLE_DESIGNS.forEach((d, idx) => {
      batch.set(doc(db, 'designs', `starter-des-${idx + 1}`), { ...d, createdAt: ts });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'fabrics/designs');
  }
}

export async function addFabricItem(item: Omit<FabricItem, 'id' | 'createdAt'>): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'fabrics'), { ...item, createdAt: nowIso() });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'fabrics');
  }
}

export async function updateFabricStock(fabric: FabricItem, stockMeters: number): Promise<void> {
  const path = `fabrics/${fabric.id}`;
  try {
    const safeMeters = Math.max(0, stockMeters);
    const stockStatus =
      safeMeters <= 0 ? 'out_of_stock' : safeMeters <= fabric.lowStockThreshold ? 'low_stock' : 'in_stock';
    await updateDoc(doc(db, 'fabrics', fabric.id), { stockMeters: safeMeters, stockStatus });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFabricItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'fabrics', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `fabrics/${id}`);
  }
}

export async function addDesignItem(item: Omit<DesignItem, 'id' | 'createdAt'>): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'designs'), { ...item, createdAt: nowIso() });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'designs');
  }
}

export async function toggleDesignVisibility(design: DesignItem): Promise<void> {
  try {
    await updateDoc(doc(db, 'designs', design.id), { isActive: !design.isActive });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `designs/${design.id}`);
  }
}

export async function deleteDesignItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'designs', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `designs/${id}`);
  }
}

export async function fetchUserWorkspaceData(uid: string, isAdmin: boolean) {
  try {
    const ordersQ = isAdmin
      ? query(collection(db, 'orders'), limit(100))
      : query(collection(db, 'orders'), where('customerId', '==', uid), limit(60));
    const measurementsQ = isAdmin
      ? query(collection(db, 'measurements'), limit(100))
      : query(collection(db, 'measurements'), where('customerId', '==', uid), limit(40));
    const paymentsQ = isAdmin
      ? query(collection(db, 'paymentProofs'), limit(100))
      : query(collection(db, 'paymentProofs'), where('customerId', '==', uid), limit(60));
    const fittingsQ = isAdmin
      ? query(collection(db, 'fittingAppointments'), limit(100))
      : query(collection(db, 'fittingAppointments'), where('customerId', '==', uid), limit(40));

    const [ordersSnap, measSnap, paySnap, fitSnap] = await Promise.all([
      getDocs(ordersQ),
      getDocs(measurementsQ),
      getDocs(paymentsQ),
      getDocs(fittingsQ),
    ]);

    const orders = ordersSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const measurements = measSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<MeasurementRecord, 'id'>) }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const payments = paySnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentProof, 'id'>) }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const fittings = fitSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FittingAppointment, 'id'>) }))
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

    let profiles: UserProfile[] = [];
    let notifications: NotificationLog[] = [];
    let auditLogs: AuditLog[] = [];

    if (isAdmin) {
      const [profSnap, notifSnap, auditSnap] = await Promise.all([
        getDocs(query(collection(db, 'profiles'), limit(100))),
        getDocs(query(collection(db, 'notificationLogs'), limit(100))),
        getDocs(query(collection(db, 'auditLogs'), limit(100))),
      ]);
      profiles = profSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserProfile, 'id'>) }));
      notifications = notifSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationLog, 'id'>) }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      auditLogs = auditSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    const historyByMeasurement: Record<string, MeasurementHistoryEntry[]> = {};
    for (const m of measurements.slice(0, 20)) {
      const hSnap = await getDocs(
        query(collection(db, 'measurements', m.id, 'history'), limit(10)),
      );
      historyByMeasurement[m.id] = hSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<MeasurementHistoryEntry, 'id'>) }))
        .sort((a, b) => b.version - a.version);
    }

    const messagesByOrder: Record<string, OrderMessage[]> = {};
    for (const o of orders.slice(0, 20)) {
      const mSnap = await getDocs(
        query(collection(db, 'orders', o.id, 'messages'), orderBy('createdAt', 'asc'), limit(30)),
      );
      messagesByOrder[o.id] = mSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<OrderMessage, 'id'>),
      }));
    }

    return {
      orders,
      measurements,
      historyByMeasurement,
      payments,
      messagesByOrder,
      fittings,
      profiles,
      notifications,
      auditLogs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'workspace');
  }
}

export async function saveMeasurementRecord(params: {
  actorId: string;
  customerId: string;
  customerName: string;
  templateType: MeasurementTemplateType;
  label: string;
  unit: MeasurementUnit;
  values: Record<string, number>;
  notes: string;
  existingId?: string;
}): Promise<string> {
  const ts = nowIso();
  try {
    if (params.existingId) {
      const ref = doc(db, 'measurements', params.existingId);
      const prevSnap = await getDoc(ref);
      const prev = prevSnap.data() as Omit<MeasurementRecord, 'id'> | undefined;
      const nextVersion = (prev?.version ?? 1) + 1;
      const batch = writeBatch(db);
      if (prev) {
        const histRef = doc(collection(db, 'measurements', params.existingId, 'history'));
        batch.set(histRef, {
          measurementId: params.existingId,
          customerId: prev.customerId,
          templateType: prev.templateType,
          unit: prev.unit,
          values: prev.values,
          version: prev.version,
          notes: prev.notes ?? '',
          changedBy: params.actorId,
          createdAt: ts,
        });
      }
      batch.update(ref, {
        label: params.label.slice(0, 120),
        unit: params.unit,
        values: params.values,
        version: nextVersion,
        notes: params.notes.slice(0, 1500),
        updatedBy: params.actorId,
        updatedAt: ts,
      });
      await batch.commit();
      return params.existingId;
    }

    const created = await addDoc(collection(db, 'measurements'), {
      customerId: params.customerId,
      customerName: params.customerName.slice(0, 120),
      templateType: params.templateType,
      label: params.label.slice(0, 120),
      unit: params.unit,
      values: params.values,
      version: 1,
      notes: params.notes.slice(0, 1500),
      updatedBy: params.actorId,
      createdAt: ts,
      updatedAt: ts,
    });
    return created.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'measurements');
  }
}

export async function createOrderRecord(params: {
  customerId: string;
  customerEmail: string;
  data: Omit<
    OrderRecord,
    'id' | 'orderCode' | 'customerId' | 'customerEmail' | 'quotedPrice' | 'discountAmount' | 'finalPrice' | 'paidAmount' | 'status' | 'paymentStatus' | 'assignedTailor' | 'rackCode' | 'fittingDate' | 'createdAt' | 'updatedAt'
  > & { estimatedPrice: number };
}): Promise<OrderRecord> {
  const ts = nowIso();
  const orderCode = generateOrderCode();
  const record: Omit<OrderRecord, 'id'> = {
    orderCode,
    customerId: params.customerId,
    customerName: params.data.customerName.slice(0, 120),
    customerEmail: params.customerEmail.toLowerCase(),
    customerPhone: params.data.customerPhone.slice(0, 32),
    customerAddress: params.data.customerAddress.slice(0, 300),
    ...(params.data.measurementId ? { measurementId: params.data.measurementId } : {}),
    ...(params.data.measurementSnapshot ? { measurementSnapshot: params.data.measurementSnapshot } : {}),
    source: params.data.source,
    purchaseType: params.data.purchaseType,
    garmentType: params.data.garmentType,
    ...(params.data.fabricId ? { fabricId: params.data.fabricId } : {}),
    ...(params.data.fabricName ? { fabricName: params.data.fabricName } : {}),
    ...(params.data.fabricPricePerMeter !== undefined ? { fabricPricePerMeter: params.data.fabricPricePerMeter } : {}),
    customerOwnFabric: params.data.customerOwnFabric,
    ...(params.data.designId ? { designId: params.data.designId } : {}),
    ...(params.data.designTitle ? { designTitle: params.data.designTitle } : {}),
    customDesignUrls: params.data.customDesignUrls.slice(0, 3),
    description: params.data.description.slice(0, 2000),
    desiredDate: params.data.desiredDate,
    isExpress: params.data.isExpress,
    quotedPrice: params.data.estimatedPrice,
    discountAmount: 0,
    finalPrice: params.data.estimatedPrice,
    paidAmount: 0,
    status: 'pending_quote',
    paymentMode: params.data.paymentMode,
    paymentStatus: 'unpaid',
    assignedTailor: '',
    rackCode: '',
    fittingDate: '',
    createdAt: ts,
    updatedAt: ts,
  };
  try {
    const ref = await addDoc(collection(db, 'orders'), record);
    return { id: ref.id, ...record };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'orders');
  }
}

export async function logAudit(params: {
  actorId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
}) {
  try {
    await addDoc(collection(db, 'auditLogs'), {
      ...params,
      summary: params.summary.slice(0, 500),
      createdAt: nowIso(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'auditLogs');
  }
}

export async function updateOrderQuote(params: {
  actor: UserProfile;
  order: OrderRecord;
  quotedPrice: number;
  discountAmount: number;
  reason: string;
}): Promise<void> {
  const ts = nowIso();
  const safeQuote = Math.max(0, Math.round(params.quotedPrice));
  const safeDiscount = Math.max(0, Math.min(safeQuote, Math.round(params.discountAmount)));
  const finalPrice = safeQuote - safeDiscount;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', params.order.id), {
      quotedPrice: safeQuote,
      discountAmount: safeDiscount,
      finalPrice,
      status: 'awaiting_confirmation',
      updatedAt: ts,
    });
    batch.set(doc(collection(db, 'orders', params.order.id, 'priceHistory')), {
      orderId: params.order.id,
      oldQuotedPrice: params.order.quotedPrice,
      newQuotedPrice: safeQuote,
      oldFinalPrice: params.order.finalPrice,
      newFinalPrice: finalPrice,
      discountAmount: safeDiscount,
      reason: params.reason.slice(0, 300),
      changedBy: params.actor.id,
      createdAt: ts,
    });
    batch.set(doc(collection(db, 'auditLogs')), {
      actorId: params.actor.id,
      actorName: params.actor.fullName,
      action: 'QUOTE_UPDATED',
      entityType: 'order',
      entityId: params.order.id,
      summary: `${params.order.orderCode} quoted LKR ${safeQuote} (discount ${safeDiscount}) — ${params.reason}`,
      createdAt: ts,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${params.order.id}`);
  }
}

export async function updateOrderFields(params: {
  actor: UserProfile;
  order: OrderRecord;
  patch: Partial<OrderRecord>;
}): Promise<void> {
  const ts = nowIso();
  const isCompletingNow = params.patch.status === 'completed' && params.order.status !== 'completed';
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', params.order.id), {
      ...params.patch,
      ...(isCompletingNow ? { completedAt: ts } : {}),
      updatedAt: ts,
    });
    if (isCompletingNow) {
      const balanceDue = Math.max(0, params.order.finalPrice - params.order.paidAmount);
      batch.set(doc(collection(db, 'notificationLogs')), {
        orderId: params.order.id,
        orderCode: params.order.orderCode,
        customerId: params.order.customerId,
        customerName: params.order.customerName,
        channel: 'gmail',
        recipient: params.order.customerEmail || params.order.customerPhone,
        templateKey: 'order_completed',
        message: buildCompletionMessage(params.order.orderCode, params.order.customerName, balanceDue),
        status: 'queued',
        createdAt: ts,
      });
    }
    batch.set(doc(collection(db, 'auditLogs')), {
      actorId: params.actor.id,
      actorName: params.actor.fullName,
      action: 'ORDER_UPDATED',
      entityType: 'order',
      entityId: params.order.id,
      summary: `${params.order.orderCode} updated (${Object.keys(params.patch).join(', ')})`,
      createdAt: ts,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${params.order.id}`);
  }
}

export async function confirmOrderQuoteByCustomer(order: OrderRecord): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', order.id), {
      status: 'confirmed',
      updatedAt: nowIso(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function postOrderMessage(params: {
  order: OrderRecord;
  sender: UserProfile;
  body: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'orders', params.order.id, 'messages'), {
      orderId: params.order.id,
      senderId: params.sender.id,
      senderName: params.sender.fullName,
      senderRole: params.sender.role,
      body: params.body.slice(0, 1500),
      createdAt: nowIso(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${params.order.id}/messages`);
  }
}

export async function submitPaymentSlip(params: {
  order: OrderRecord;
  customerId: string;
  customerName: string;
  amount: number;
  referenceCode: string;
  proofUrl?: string;
}): Promise<void> {
  const ts = nowIso();
  try {
    const batch = writeBatch(db);
    batch.set(doc(collection(db, 'paymentProofs')), {
      orderId: params.order.id,
      orderCode: params.order.orderCode,
      customerId: params.customerId,
      customerName: params.customerName,
      amount: Math.max(0, Math.round(params.amount)),
      method: 'bank_transfer',
      referenceCode: params.referenceCode.slice(0, 80),
      ...(params.proofUrl ? { proofUrl: params.proofUrl } : {}),
      status: 'pending',
      createdAt: ts,
    });
    batch.update(doc(db, 'orders', params.order.id), {
      paymentStatus: 'pending_review',
      updatedAt: ts,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'paymentProofs');
  }
}

export async function reviewPaymentProof(params: {
  actor: UserProfile;
  payment: PaymentProof;
  order: OrderRecord;
  approve: boolean;
  rejectionReason?: string;
}): Promise<void> {
  const ts = nowIso();
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'paymentProofs', params.payment.id), {
      status: params.approve ? 'approved' : 'rejected',
      reviewedBy: params.actor.id,
      reviewedAt: ts,
      ...(params.rejectionReason ? { rejectionReason: params.rejectionReason.slice(0, 300) } : {}),
    });
    if (params.approve) {
      const nextPaid = params.order.paidAmount + params.payment.amount;
      const paymentStatus = nextPaid >= params.order.finalPrice ? 'paid' : 'partial';
      batch.update(doc(db, 'orders', params.order.id), {
        paidAmount: nextPaid,
        paymentStatus,
        updatedAt: ts,
      });
    } else {
      batch.update(doc(db, 'orders', params.order.id), {
        paymentStatus: 'rejected',
        updatedAt: ts,
      });
    }
    batch.set(doc(collection(db, 'auditLogs')), {
      actorId: params.actor.id,
      actorName: params.actor.fullName,
      action: params.approve ? 'PAYMENT_APPROVED' : 'PAYMENT_REJECTED',
      entityType: 'paymentProof',
      entityId: params.payment.id,
      summary: `${params.payment.orderCode} LKR ${params.payment.amount} (${params.approve ? 'approved' : 'rejected'})`,
      createdAt: ts,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'paymentProofs');
  }
}

export async function recordPhysicalPayment(params: {
  actor: UserProfile;
  order: OrderRecord;
  amount: number;
  method: 'cash' | 'card';
}): Promise<void> {
  const ts = nowIso();
  const safeAmt = Math.max(0, Math.round(params.amount));
  const nextPaid = params.order.paidAmount + safeAmt;
  const paymentStatus = nextPaid >= params.order.finalPrice ? 'paid' : 'partial';
  try {
    const batch = writeBatch(db);
    batch.set(doc(collection(db, 'paymentProofs')), {
      orderId: params.order.id,
      orderCode: params.order.orderCode,
      customerId: params.order.customerId,
      customerName: params.order.customerName,
      amount: safeAmt,
      method: params.method,
      referenceCode: `SHOP-${params.method.toUpperCase()}-${Date.now().toString().slice(-5)}`,
      status: 'approved',
      reviewedBy: params.actor.id,
      reviewedAt: ts,
      createdAt: ts,
    });
    batch.update(doc(db, 'orders', params.order.id), {
      paidAmount: nextPaid,
      paymentStatus,
      updatedAt: ts,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'paymentProofs');
  }
}

export async function updateNotificationStatus(
  id: string,
  status: 'queued' | 'sent' | 'failed',
  errorMessage?: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'notificationLogs', id), {
      status,
      ...(status === 'sent' ? { sentAt: nowIso() } : {}),
      ...(errorMessage ? { errorMessage: errorMessage.slice(0, 400) } : {}),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notificationLogs/${id}`);
  }
}

export async function createFittingAppointment(params: {
  order: OrderRecord;
  scheduledAt: string;
  locationMode: 'in_shop' | 'virtual';
  notes: string;
}): Promise<void> {
  const ts = nowIso();
  try {
    const batch = writeBatch(db);
    batch.set(doc(collection(db, 'fittingAppointments')), {
      orderId: params.order.id,
      orderCode: params.order.orderCode,
      customerId: params.order.customerId,
      customerName: params.order.customerName,
      scheduledAt: params.scheduledAt,
      locationMode: params.locationMode,
      notes: params.notes.slice(0, 400),
      status: 'scheduled',
      createdAt: ts,
    });
    batch.update(doc(db, 'orders', params.order.id), {
      fittingDate: params.scheduledAt,
      updatedAt: ts,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'fittingAppointments');
  }
}

export async function savePreferredLanguage(uid: string | undefined, lang: Language) {
  if (!uid) return;
  try {
    await updateDoc(doc(db, 'profiles', uid), { preferredLang: lang, updatedAt: nowIso() });
  } catch {
    // Non-blocking UI preference sync
  }
}
