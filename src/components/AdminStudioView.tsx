import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calendar,
  Download,
  Mail,
  MessageCircle,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { triggerCsvDownload } from '../lib/catalogDefaults';
import { buildWhatsAppUrl, formatLkr } from '../lib/constants';
import { GARMENT_LABELS, ORDER_STATUS_META, ORDER_TIMELINE_STEPS, STOCK_STATUS_LABELS, t } from '../lib/i18n';
import type {
  AuditLog,
  DesignItem,
  FabricItem,
  FittingAppointment,
  GarmentType,
  Language,
  MeasurementHistoryEntry,
  MeasurementRecord,
  MeasurementUnit,
  NotificationLog,
  OrderRecord,
  OrderStatus,
  PaymentProof,
  UserProfile,
} from '../lib/types';
import { MeasurementVaultCard } from './MeasurementVaultCard';
import { MeasurementForm } from './MeasurementForm';

type AdminSection =
  | 'overview'
  | 'orders'
  | 'payments'
  | 'vault'
  | 'catalog'
  | 'dispatch'
  | 'customers'
  | 'audit';

interface AdminStudioViewProps {
  lang: Language;
  orders: OrderRecord[];
  profiles: UserProfile[];
  fabrics: FabricItem[];
  designs: DesignItem[];
  measurements: MeasurementRecord[];
  historyByMeasurement: Record<string, MeasurementHistoryEntry[]>;
  payments: PaymentProof[];
  notifications: NotificationLog[];
  fittings: FittingAppointment[];
  auditLogs: AuditLog[];
  gmailConnected: boolean;
  onUpdateOrderQuote: (order: OrderRecord, quotedPrice: number, discount: number, reason: string) => Promise<void>;
  onUpdateOrderMeta: (order: OrderRecord, patch: Partial<OrderRecord>) => Promise<void>;
  onCreateWalkInOrder: () => void;
  onReviewPayment: (payment: PaymentProof, approve: boolean, reason?: string) => Promise<void>;
  onRecordPhysicalPayment: (order: OrderRecord, amount: number, method: 'cash' | 'card') => Promise<void>;
  onSaveFabric: (fabric: Omit<FabricItem, 'id' | 'createdAt'>) => Promise<void>;
  onUpdateFabricStock: (fabric: FabricItem, meters: number) => Promise<void>;
  onDeleteFabric: (fabric: FabricItem) => Promise<void>;
  onSaveDesign: (design: Omit<DesignItem, 'id' | 'createdAt'>) => Promise<void>;
  onToggleDesign: (design: DesignItem) => Promise<void>;
  onDeleteDesign: (design: DesignItem) => Promise<void>;
  onSeedSampleCatalog: () => Promise<void>;
  onSaveMeasurement: (payload: {
    customerId: string;
    customerName: string;
    templateType: 'saree_jacket' | 'normal_garment';
    label: string;
    unit: MeasurementUnit;
    values: Record<string, number>;
    notes: string;
    existingId?: string;
  }) => Promise<void>;
  onUpdateCustomerProfile: (profile: UserProfile, patch: Partial<UserProfile>) => Promise<void>;
  onRequestSendGmail: (log: NotificationLog) => void;
  onRetryNotification: (log: NotificationLog) => Promise<void>;
  onAddFitting: (payload: {
    order: OrderRecord;
    scheduledAt: string;
    locationMode: 'in_shop' | 'virtual';
    notes: string;
  }) => Promise<void>;
  onPrintJobSheet: (record: MeasurementRecord, unit: MeasurementUnit) => void;
  onPrintInvoice: (order: OrderRecord) => void;
  onPrintTag: (order: OrderRecord) => void;
}

const CHART_COLORS = ['#4A1525', '#C59B5F', '#8C3B4F', '#E8C9C3', '#6B5E62', '#2E5E4E'];

export function AdminStudioView(props: AdminStudioViewProps) {
  const { lang, orders, profiles, fabrics, designs, measurements, payments, notifications, fittings, auditLogs } = props;
  const [section, setSection] = useState<AdminSection>('overview');
  const [orderSearch, setOrderSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string>(orders[0]?.id ?? '');
  const [quoteInput, setQuoteInput] = useState('');
  const [discountInput, setDiscountInput] = useState('0');
  const [quoteReason, setQuoteReason] = useState('Tailoring & fabric estimate');
  const [physicalAmount, setPhysicalAmount] = useState('');
  const [fittingDateInput, setFittingDateInput] = useState('');

  // Vault state
  const [vaultSearch, setVaultSearch] = useState('');
  const [vaultCustomerId, setVaultCustomerId] = useState(profiles[0]?.id ?? '');
  const [editingMeasurement, setEditingMeasurement] = useState<MeasurementRecord | null>(null);
  const [newVaultTemplate, setNewVaultTemplate] = useState<'saree_jacket' | 'normal_garment'>('saree_jacket');

  // Catalog form state
  const [fabNameEn, setFabNameEn] = useState('');
  const [fabNameSi, setFabNameSi] = useState('');
  const [fabCode, setFabCode] = useState('');
  const [fabPrice, setFabPrice] = useState('2500');
  const [fabMeters, setFabMeters] = useState('15');
  const [desTitleEn, setDesTitleEn] = useState('');
  const [desTitleSi, setDesTitleSi] = useState('');
  const [desGarment, setDesGarment] = useState<GarmentType>('saree_jacket');
  const [desPrice, setDesPrice] = useState('5500');
  const [desDesc, setDesDesc] = useState('');

  // Customer editor
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(profiles[0]?.id ?? '');
  const [custNotesDraft, setCustNotesDraft] = useState('');

  const selectedOrder = orders.find((o) => o.id === selectedOrderId) ?? orders[0] ?? null;

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.includes(q)
      );
    });
  }, [orders, orderSearch, statusFilter]);

  const kpis = useMemo(() => {
    const totalRevenue = orders.reduce((sum, o) => sum + (o.paidAmount || 0), 0);
    const pendingQuotes = orders.filter((o) => o.status === 'pending_quote').length;
    const pendingSlips = payments.filter((p) => p.status === 'pending').length;
    const lowStock = fabrics.filter((f) => f.stockMeters <= f.lowStockThreshold).length;
    const overdue = orders.filter(
      (o) =>
        o.status !== 'completed' &&
        o.status !== 'cancelled' &&
        o.desiredDate < new Date().toISOString().slice(0, 10),
    ).length;
    return { totalRevenue, pendingQuotes, pendingSlips, lowStock, overdue };
  }, [orders, payments, fabrics]);

  const monthlyRevenueData = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of orders) {
      const m = (o.createdAt || new Date().toISOString()).slice(0, 7);
      map.set(m, (map.get(m) ?? 0) + (o.finalPrice || o.quotedPrice || 0));
    }
    if (map.size === 0) return [{ month: '2026-12', revenue: 0 }];
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, revenue]) => ({ month, revenue }));
  }, [orders]);

  const statusDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of orders) {
      counts.set(o.status, (counts.get(o.status) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([status, value]) => ({
      name: ORDER_STATUS_META[status as OrderStatus]?.en ?? status,
      value,
    }));
  }, [orders]);

  const navItems: { id: AdminSection; label: string }[] = [
    { id: 'overview', label: lang === 'si' ? 'විශ්ලේෂණය' : 'Analytics' },
    { id: 'orders', label: `${lang === 'si' ? 'ඇණවුම්' : 'Orders'} (${orders.length})` },
    { id: 'payments', label: `${lang === 'si' ? 'ගෙවීම්' : 'Payments'} (${kpis.pendingSlips})` },
    { id: 'vault', label: lang === 'si' ? 'මිණුම් සුරක්ෂිතාගාරය' : 'Measurements Vault' },
    { id: 'catalog', label: lang === 'si' ? 'රෙදි හා මෝස්තර' : 'Catalog & Stock' },
    { id: 'dispatch', label: `${lang === 'si' ? 'දැනුම්දීම්' : 'Dispatch'} (${notifications.length})` },
    { id: 'customers', label: `${lang === 'si' ? 'පාරිභෝගිකයින්' : 'Customers'} (${profiles.length})` },
    { id: 'audit', label: lang === 'si' ? 'විගණන සටහන්' : 'Audit & Fittings' },
  ];

  const handleExportOrdersCsv = () => {
    triggerCsvDownload(
      `sugandhi-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Order Code', 'Customer', 'Phone', 'Garment', 'Status', 'Payment', 'Final LKR', 'Paid LKR', 'Due Date', 'Tailor', 'Rack'],
      orders.map((o) => [
        o.orderCode,
        o.customerName,
        o.customerPhone,
        GARMENT_LABELS[o.garmentType].en,
        o.status,
        o.paymentStatus,
        o.finalPrice,
        o.paidAmount,
        o.desiredDate,
        o.assignedTailor,
        o.rackCode,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      {/* Admin Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DDD4] pb-3">
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                section === item.id
                  ? 'bg-[#4A1525] text-white'
                  : 'text-[#6B5E62] hover:bg-white hover:text-[#1E1618]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportOrdersCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1E1618] bg-white border border-[#E6DDD4] hover:border-[#C59B5F] rounded-lg whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            {t(lang, 'exportCsv')}
          </button>
          <button
            type="button"
            onClick={props.onCreateWalkInOrder}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#4A1525] hover:bg-[#350E1A] rounded-lg whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Walk-In Order
          </button>
        </div>
      </div>

      {/* ANALYTICS OVERVIEW */}
      {section === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white border border-[#E6DDD4] rounded-xl p-4">
              <div className="text-xs text-[#6B5E62]">Collected Revenue</div>
              <div className="text-2xl font-mono tabular-nums font-semibold text-[#4A1525] mt-1">
                {formatLkr(kpis.totalRevenue, lang)}
              </div>
            </div>
            <div className="bg-white border border-[#E6DDD4] rounded-xl p-4">
              <div className="text-xs text-[#6B5E62]">Pending Quotes</div>
              <div className="text-2xl font-mono tabular-nums font-semibold text-[#1E1618] mt-1">
                {kpis.pendingQuotes}
              </div>
            </div>
            <div className="bg-white border border-[#E6DDD4] rounded-xl p-4">
              <div className="text-xs text-[#6B5E62]">Pending Slips</div>
              <div className="text-2xl font-mono tabular-nums font-semibold text-[#1E1618] mt-1">
                {kpis.pendingSlips}
              </div>
            </div>
            <div className="bg-white border border-[#E6DDD4] rounded-xl p-4">
              <div className="text-xs text-[#6B5E62]">Low Stock Fabrics</div>
              <div className={`text-2xl font-mono tabular-nums font-semibold mt-1 ${kpis.lowStock > 0 ? 'text-amber-800' : 'text-[#1E1618]'}`}>
                {kpis.lowStock}
              </div>
            </div>
            <div className="bg-white border border-[#E6DDD4] rounded-xl p-4">
              <div className="text-xs text-[#6B5E62]">Overdue Orders</div>
              <div className={`text-2xl font-mono tabular-nums font-semibold mt-1 ${kpis.overdue > 0 ? 'text-red-800' : 'text-[#1E1618]'}`}>
                {kpis.overdue}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-[#E6DDD4] rounded-xl p-5">
              <h3 className="text-lg font-semibold text-[#1E1618] mb-4">Monthly Order Value (LKR)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyRevenueData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFE7DD" />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#6B5E62' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#6B5E62' }} />
                    <Tooltip
                      formatter={(val: unknown) => formatLkr(Number(val ?? 0), lang)}
                      contentStyle={{ borderRadius: 8, borderColor: '#E6DDD4', fontSize: 12 }}
                    />
                    <Bar dataKey="revenue" fill="#4A1525" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#E6DDD4] rounded-xl p-5">
              <h3 className="text-lg font-semibold text-[#1E1618] mb-4">Status Distribution</h3>
              <div className="h-64">
                {statusDistribution.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-sm text-[#6B5E62]">
                    No orders recorded yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusDistribution}
                        dataKey="value"
                        nameKey="name"
                        outerRadius={88}
                        label={(entry) => `${entry.name} (${entry.value})`}
                      >
                        {statusDistribution.map((_, idx) => (
                          <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* UNIFIED ORDER QUEUE & PRICING ENGINE */}
      {section === 'orders' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search code, name, or phone..."
                className="flex-1 px-3 py-2 text-sm bg-white border border-[#D8CFC7] rounded-lg"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 text-xs bg-white border border-[#D8CFC7] rounded-lg"
              >
                <option value="all">All Statuses</option>
                {ORDER_TIMELINE_STEPS.map((s) => (
                  <option key={s} value={s}>
                    {ORDER_STATUS_META[s].en}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
              {filteredOrders.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    setSelectedOrderId(o.id);
                    setQuoteInput(String(o.quotedPrice || ''));
                    setDiscountInput(String(o.discountAmount || '0'));
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                    selectedOrder?.id === o.id
                      ? 'bg-white border-[#4A1525]'
                      : 'bg-white/80 border-[#E6DDD4] hover:border-[#C59B5F]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[#4A1525]">{o.orderCode}</span>
                    <span className="font-mono text-xs tabular-nums">{formatLkr(o.finalPrice || o.quotedPrice, lang)}</span>
                  </div>
                  <div className="text-sm font-medium text-[#1E1618] mt-1">{o.customerName}</div>
                  <div className="text-xs text-[#6B5E62]">
                    {GARMENT_LABELS[o.garmentType].en} · {ORDER_STATUS_META[o.status].en} · {o.desiredDate}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {selectedOrder && (
            <div className="lg:col-span-7 bg-white border border-[#E6DDD4] rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFE7DD] pb-4">
                <div>
                  <div className="font-mono text-xs text-[#4A1525]">{selectedOrder.orderCode}</div>
                  <h3 className="text-2xl font-semibold text-[#1E1618]">{selectedOrder.customerName}</h3>
                  <div className="text-xs text-[#6B5E62]">
                    {selectedOrder.customerPhone} · {selectedOrder.customerAddress}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => props.onPrintInvoice(selectedOrder)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-[#E6DDD4] rounded-lg hover:bg-[#FAF6F0]"
                  >
                    <Printer className="w-3.5 h-3.5" /> Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() => props.onPrintTag(selectedOrder)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-[#C59B5F] text-[#4A1525] rounded-lg hover:bg-[#FAF6F0]"
                  >
                    <QrCode className="w-3.5 h-3.5" /> QR Tag
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="text-[#6B5E62] block mb-1">Status</label>
                  <select
                    value={selectedOrder.status}
                    onChange={(e) => props.onUpdateOrderMeta(selectedOrder, { status: e.target.value as OrderStatus })}
                    className="w-full px-2.5 py-2 bg-white border border-[#D8CFC7] rounded-lg"
                  >
                    {[...ORDER_TIMELINE_STEPS, 'cancelled' as OrderStatus].map((s) => (
                      <option key={s} value={s}>
                        {ORDER_STATUS_META[s].en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[#6B5E62] block mb-1">Assigned Tailor</label>
                  <input
                    type="text"
                    defaultValue={selectedOrder.assignedTailor}
                    key={`t-${selectedOrder.id}`}
                    onBlur={(e) => props.onUpdateOrderMeta(selectedOrder, { assignedTailor: e.target.value.trim() })}
                    placeholder="e.g., Nimal / Kumari"
                    className="w-full px-2.5 py-2 bg-white border border-[#D8CFC7] rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-[#6B5E62] block mb-1">Rack Code</label>
                  <input
                    type="text"
                    defaultValue={selectedOrder.rackCode}
                    key={`r-${selectedOrder.id}`}
                    onBlur={(e) => props.onUpdateOrderMeta(selectedOrder, { rackCode: e.target.value.trim() })}
                    placeholder="e.g., R-04"
                    className="w-full px-2.5 py-2 font-mono bg-white border border-[#D8CFC7] rounded-lg"
                  />
                </div>
              </div>

              {/* Pricing & Discount Engine */}
              <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#E6DDD4] space-y-3">
                <div className="text-sm font-semibold text-[#1E1618]">Quote & Discount Engine (Logs Price History)</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="number"
                    value={quoteInput}
                    onChange={(e) => setQuoteInput(e.target.value)}
                    placeholder={`Quoted (${selectedOrder.quotedPrice})`}
                    className="px-3 py-2 text-sm font-mono bg-white border border-[#D8CFC7] rounded-lg"
                  />
                  <input
                    type="number"
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    placeholder="Discount LKR"
                    className="px-3 py-2 text-sm font-mono bg-white border border-[#D8CFC7] rounded-lg"
                  />
                  <input
                    type="text"
                    value={quoteReason}
                    onChange={(e) => setQuoteReason(e.target.value)}
                    placeholder="Reason for quote/edit"
                    className="px-3 py-2 text-sm bg-white border border-[#D8CFC7] rounded-lg"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    props.onUpdateOrderQuote(
                      selectedOrder,
                      Number(quoteInput) || selectedOrder.quotedPrice,
                      Number(discountInput) || 0,
                      quoteReason.trim() || 'Admin quote update',
                    )
                  }
                  className="px-4 py-2 text-xs font-medium text-white bg-[#4A1525] rounded-lg hover:bg-[#350E1A]"
                >
                  Send / Update Quote
                </button>
              </div>

              {/* Physical payment + Fitting appointment */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-[#E6DDD4] space-y-2.5">
                  <div className="text-xs font-semibold text-[#1E1618]">Record Physical Payment</div>
                  <input
                    type="number"
                    value={physicalAmount}
                    onChange={(e) => setPhysicalAmount(e.target.value)}
                    placeholder="Amount LKR"
                    className="w-full px-3 py-1.5 text-sm font-mono border border-[#D8CFC7] rounded-lg"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const amt = Number(physicalAmount);
                        if (amt > 0) {
                          await props.onRecordPhysicalPayment(selectedOrder, amt, 'cash');
                          setPhysicalAmount('');
                        }
                      }}
                      className="flex-1 py-1.5 text-xs font-medium bg-[#4A1525] text-white rounded-md"
                    >
                      Log Cash
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const amt = Number(physicalAmount);
                        if (amt > 0) {
                          await props.onRecordPhysicalPayment(selectedOrder, amt, 'card');
                          setPhysicalAmount('');
                        }
                      }}
                      className="flex-1 py-1.5 text-xs font-medium border border-[#4A1525] text-[#4A1525] rounded-md"
                    >
                      Log Card
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-[#E6DDD4] space-y-2.5">
                  <div className="text-xs font-semibold text-[#1E1618] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> Schedule Fitting
                  </div>
                  <input
                    type="date"
                    value={fittingDateInput}
                    onChange={(e) => setFittingDateInput(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm font-mono border border-[#D8CFC7] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!fittingDateInput) return;
                      await props.onAddFitting({
                        order: selectedOrder,
                        scheduledAt: fittingDateInput,
                        locationMode: 'in_shop',
                        notes: 'In-shop fitting check',
                      });
                      setFittingDateInput('');
                    }}
                    className="w-full py-1.5 text-xs font-medium bg-[#FAF6F0] border border-[#C59B5F] text-[#4A1525] rounded-md"
                  >
                    Save Fitting Appointment
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PAYMENT REVIEW QUEUE */}
      {section === 'payments' && (
        <div className="bg-white border border-[#E6DDD4] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EFE7DD]">
            <h3 className="text-xl font-semibold text-[#1E1618]">Payment Approval Queue</h3>
          </div>
          {payments.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#6B5E62]">No payment proofs submitted yet.</div>
          ) : (
            <div className="divide-y divide-[#EFE7DD]">
              {payments.map((p) => (
                <div key={p.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="font-mono text-xs text-[#4A1525] font-semibold">
                      {p.orderCode} · {p.referenceCode}
                    </div>
                    <div className="text-sm font-medium text-[#1E1618]">
                      {p.customerName} — <span className="font-mono tabular-nums">{formatLkr(p.amount, lang)}</span>
                    </div>
                    <div className="text-xs text-[#6B5E62]">
                      {p.method} · Status: {p.status}
                    </div>
                    {p.proofUrl && (
                      <a
                        href={p.proofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block text-xs text-[#4A1525] underline mt-1"
                      >
                        View Attached Slip
                      </a>
                    )}
                  </div>
                  {p.status === 'pending' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => props.onReviewPayment(p, true)}
                        className="px-4 py-2 text-xs font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => props.onReviewPayment(p, false, 'Reference could not be verified.')}
                        className="px-4 py-2 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MEASUREMENTS VAULT */}
      {section === 'vault' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E6DDD4] rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="text-xl font-semibold text-[#1E1618]">
                {editingMeasurement ? `Update: ${editingMeasurement.label}` : 'Add / Edit Customer Measurement Sheet'}
              </h3>
              <select
                value={vaultCustomerId}
                onChange={(e) => setVaultCustomerId(e.target.value)}
                className="px-3 py-2 text-xs bg-white border border-[#D8CFC7] rounded-lg"
              >
                {profiles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName || c.email}
                  </option>
                ))}
              </select>
            </div>
            <MeasurementForm
              key={editingMeasurement?.id ?? newVaultTemplate}
              lang={lang}
              templateType={editingMeasurement?.templateType ?? newVaultTemplate}
              initialLabel={editingMeasurement?.label}
              initialUnit={editingMeasurement?.unit ?? 'inch'}
              initialValues={editingMeasurement?.values}
              initialNotes={editingMeasurement?.notes}
              allowTemplateSwitch={!editingMeasurement}
              onTemplateChange={setNewVaultTemplate}
              onSubmit={async (payload) => {
                const cust = profiles.find((c) => c.id === vaultCustomerId) ?? profiles[0];
                if (!cust) return;
                await props.onSaveMeasurement({
                  customerId: editingMeasurement?.customerId ?? cust.id,
                  customerName: editingMeasurement?.customerName ?? cust.fullName,
                  existingId: editingMeasurement?.id,
                  ...payload,
                });
                setEditingMeasurement(null);
              }}
            />
          </div>

          <input
            type="text"
            value={vaultSearch}
            onChange={(e) => setVaultSearch(e.target.value)}
            placeholder="Search saved sheets by customer name or label..."
            className="w-full sm:max-w-sm px-3.5 py-2 text-sm bg-white border border-[#D8CFC7] rounded-lg"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {measurements
              .filter(
                (m) =>
                  !vaultSearch.trim() ||
                  m.label.toLowerCase().includes(vaultSearch.toLowerCase()) ||
                  (m.customerName ?? '').toLowerCase().includes(vaultSearch.toLowerCase()),
              )
              .map((m) => (
                <MeasurementVaultCard
                  key={m.id}
                  lang={lang}
                  record={m}
                  history={props.historyByMeasurement[m.id] ?? []}
                  onEdit={(rec) => {
                    setEditingMeasurement(rec);
                    setVaultCustomerId(rec.customerId);
                  }}
                  onPrint={props.onPrintJobSheet}
                />
              ))}
          </div>
        </div>
      )}

      {/* CATALOG & INVENTORY */}
      {section === 'catalog' && (
        <div className="space-y-6">
          {fabrics.length === 0 && designs.length === 0 && (
            <div className="bg-[#E8C9C3]/30 border border-[#C59B5F] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-[#1E1618]">
                Load starter Sri Lankan tailoring fabrics (redi warga) and designs to get started quickly.
              </p>
              <button
                type="button"
                onClick={props.onSeedSampleCatalog}
                className="px-4 py-2 text-xs font-medium bg-[#4A1525] text-white rounded-lg"
              >
                Load Starter Catalog
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E6DDD4] rounded-xl p-6 space-y-4">
              <h3 className="text-xl font-semibold text-[#1E1618]">Add Fabric (Redi Warga)</h3>
              <div className="grid grid-cols-2 gap-2.5 text-sm">
                <input value={fabNameEn} onChange={(e) => setFabNameEn(e.target.value)} placeholder="Name (EN)" className="px-3 py-2 border border-[#D8CFC7] rounded-lg" />
                <input value={fabNameSi} onChange={(e) => setFabNameSi(e.target.value)} placeholder="නම (SI)" className="px-3 py-2 border border-[#D8CFC7] rounded-lg" />
                <input value={fabCode} onChange={(e) => setFabCode(e.target.value)} placeholder="Code (ST-FAB-09)" className="px-3 py-2 font-mono border border-[#D8CFC7] rounded-lg" />
                <input type="number" value={fabPrice} onChange={(e) => setFabPrice(e.target.value)} placeholder="LKR / meter" className="px-3 py-2 font-mono border border-[#D8CFC7] rounded-lg" />
                <input type="number" value={fabMeters} onChange={(e) => setFabMeters(e.target.value)} placeholder="Stock meters" className="px-3 py-2 font-mono border border-[#D8CFC7] rounded-lg" />
                <button
                  type="button"
                  onClick={async () => {
                    if (!fabNameEn.trim()) return;
                    const m = Number(fabMeters) || 0;
                    await props.onSaveFabric({
                      nameEn: fabNameEn.trim(),
                      nameSi: fabNameSi.trim() || fabNameEn.trim(),
                      code: fabCode.trim() || `ST-FAB-${Date.now().toString().slice(-3)}`,
                      category: 'Atelier',
                      swatchColor: '#4A1525',
                      pricePerMeter: Number(fabPrice) || 2000,
                      stockMeters: m,
                      lowStockThreshold: 6,
                      stockStatus: m <= 0 ? 'out_of_stock' : m <= 6 ? 'low_stock' : 'in_stock',
                      isActive: true,
                    });
                    setFabNameEn('');
                    setFabNameSi('');
                    setFabCode('');
                  }}
                  className="bg-[#4A1525] text-white text-xs font-medium rounded-lg"
                >
                  Save Fabric
                </button>
              </div>
              <div className="divide-y divide-[#EFE7DD]">
                {fabrics.map((f) => (
                  <div key={f.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-medium text-[#1E1618]">{f.nameEn}</div>
                      <div className="text-[#6B5E62]">
                        {f.code} · {formatLkr(f.pricePerMeter, lang)}/m · {STOCK_STATUS_LABELS[f.stockStatus].en}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        defaultValue={f.stockMeters}
                        onBlur={(e) => props.onUpdateFabricStock(f, Number(e.target.value))}
                        className="w-16 px-2 py-1 font-mono border border-[#D8CFC7] rounded"
                      />
                      <button
                        type="button"
                        onClick={() => props.onDeleteFabric(f)}
                        className="p-1 text-red-700 hover:bg-red-50 rounded"
                        aria-label="Delete fabric"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#E6DDD4] rounded-xl p-6 space-y-4">
              <h3 className="text-xl font-semibold text-[#1E1618]">Add Design Lookbook Entry</h3>
              <div className="grid grid-cols-2 gap-2.5 text-sm">
                <input value={desTitleEn} onChange={(e) => setDesTitleEn(e.target.value)} placeholder="Title (EN)" className="px-3 py-2 border border-[#D8CFC7] rounded-lg" />
                <input value={desTitleSi} onChange={(e) => setDesTitleSi(e.target.value)} placeholder="මාතෘකාව (SI)" className="px-3 py-2 border border-[#D8CFC7] rounded-lg" />
                <select value={desGarment} onChange={(e) => setDesGarment(e.target.value as GarmentType)} className="px-3 py-2 border border-[#D8CFC7] rounded-lg">
                  {Object.entries(GARMENT_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.en}
                    </option>
                  ))}
                </select>
                <input type="number" value={desPrice} onChange={(e) => setDesPrice(e.target.value)} placeholder="Base LKR" className="px-3 py-2 font-mono border border-[#D8CFC7] rounded-lg" />
                <input value={desDesc} onChange={(e) => setDesDesc(e.target.value)} placeholder="Construction details" className="col-span-2 px-3 py-2 border border-[#D8CFC7] rounded-lg" />
                <button
                  type="button"
                  onClick={async () => {
                    if (!desTitleEn.trim()) return;
                    await props.onSaveDesign({
                      titleEn: desTitleEn.trim(),
                      titleSi: desTitleSi.trim() || desTitleEn.trim(),
                      garmentType: desGarment,
                      description: desDesc.trim() || 'Custom atelier design.',
                      basePrice: Number(desPrice) || 5000,
                      isActive: true,
                    });
                    setDesTitleEn('');
                    setDesTitleSi('');
                    setDesDesc('');
                  }}
                  className="col-span-2 py-2 bg-[#4A1525] text-white text-xs font-medium rounded-lg"
                >
                  Save Design
                </button>
              </div>
              <div className="divide-y divide-[#EFE7DD]">
                {designs.map((d) => (
                  <div key={d.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-medium text-[#1E1618]">{d.titleEn}</div>
                      <div className="text-[#6B5E62]">
                        {GARMENT_LABELS[d.garmentType].en} · {formatLkr(d.basePrice, lang)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => props.onToggleDesign(d)}
                        className="px-2 py-1 border border-[#E6DDD4] rounded text-[11px]"
                      >
                        {d.isActive ? 'Hide' : 'Show'}
                      </button>
                      <button
                        type="button"
                        onClick={() => props.onDeleteDesign(d)}
                        className="p-1 text-red-700 hover:bg-red-50 rounded"
                        aria-label="Delete design"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* COMPLETION NOTIFICATION DISPATCH */}
      {section === 'dispatch' && (
        <div className="bg-white border border-[#E6DDD4] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#EFE7DD] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-semibold text-[#1E1618]">Completion Dispatch & Gmail Queue</h3>
              <p className="text-xs text-[#6B5E62]">
                Auto-queued when an order is marked Completed. Gmail sends always require confirmation.
              </p>
            </div>
            {!props.gmailConnected && (
              <span className="text-xs text-amber-800">
                Sign in again with Google Gmail permission to send emails directly.
              </span>
            )}
          </div>
          {notifications.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#6B5E62]">
              No queued completion messages yet. Mark an order Completed to auto-queue one.
            </div>
          ) : (
            <div className="divide-y divide-[#EFE7DD]">
              {notifications.map((n) => (
                <div key={n.id} className="p-5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-[#1E1618]">
                      {n.orderCode} · {n.customerName}
                    </div>
                    <div className="text-xs font-mono text-[#6B5E62]">
                      {n.channel} · {n.status} · {n.recipient}
                    </div>
                  </div>
                  <p className="text-xs text-[#6B5E62] whitespace-pre-wrap bg-[#FAF6F0] p-3 rounded-lg">
                    {n.message}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => props.onRequestSendGmail(n)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#4A1525] rounded-lg"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      {t(lang, 'sendEmail')}
                    </button>
                    {n.recipient && (
                      <a
                        href={buildWhatsAppUrl(
                          orders.find((o) => o.id === n.orderId)?.customerPhone || '0741349403',
                          n.message,
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#C59B5F] text-[#4A1525] rounded-lg"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        {t(lang, 'openWhatsApp')}
                      </a>
                    )}
                    {n.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() => props.onRetryNotification(n)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs border border-[#E6DDD4] rounded-lg"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Retry
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CUSTOMERS INSPECTOR */}
      {section === 'customers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-[#E6DDD4] rounded-xl divide-y divide-[#EFE7DD]">
            {profiles.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedCustomerId(c.id);
                  setCustNotesDraft(c.notes ?? '');
                }}
                className={`w-full text-left p-4 hover:bg-[#FAF6F0] ${
                  selectedCustomerId === c.id ? 'bg-[#FAF6F0]' : ''
                }`}
              >
                <div className="font-semibold text-sm text-[#1E1618]">{c.fullName || c.email}</div>
                <div className="text-xs text-[#6B5E62]">{c.phone || 'No phone'} · {c.role}</div>
              </button>
            ))}
          </div>
          <div className="lg:col-span-7 bg-white border border-[#E6DDD4] rounded-xl p-6 space-y-4">
            {(() => {
              const cust = profiles.find((p) => p.id === selectedCustomerId) ?? profiles[0];
              if (!cust) return <p className="text-sm text-[#6B5E62]">No customers yet.</p>;
              const custOrders = orders.filter((o) => o.customerId === cust.id);
              const balance = custOrders.reduce((s, o) => s + Math.max(0, o.finalPrice - o.paidAmount), 0);
              return (
                <>
                  <div>
                    <h3 className="text-2xl font-semibold text-[#1E1618]">{cust.fullName || cust.email}</h3>
                    <p className="text-xs text-[#6B5E62]">
                      {cust.email} · {cust.phone} · {cust.address}
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-3 p-4 bg-[#FAF6F0] rounded-xl text-xs">
                    <div><span className="text-[#6B5E62] block">Orders</span><span className="font-mono font-semibold">{custOrders.length}</span></div>
                    <div><span className="text-[#6B5E62] block">Balance Due</span><span className="font-mono font-semibold text-[#4A1525]">{formatLkr(balance, lang)}</span></div>
                    <div><span className="text-[#6B5E62] block">Language</span><span className="font-mono uppercase">{cust.preferredLang}</span></div>
                  </div>
                  <textarea
                    rows={3}
                    value={custNotesDraft}
                    onChange={(e) => setCustNotesDraft(e.target.value)}
                    placeholder="Private tailoring preferences or notes..."
                    className="w-full px-3 py-2 text-sm border border-[#D8CFC7] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => props.onUpdateCustomerProfile(cust, { notes: custNotesDraft })}
                    className="px-4 py-2 bg-[#4A1525] text-white text-xs font-medium rounded-lg"
                  >
                    Save Notes
                  </button>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* AUDIT & FITTINGS */}
      {section === 'audit' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E6DDD4] rounded-xl p-5 space-y-3">
            <h3 className="text-xl font-semibold text-[#1E1618]">Fitting Appointments</h3>
            {fittings.length === 0 ? (
              <p className="text-xs text-[#6B5E62]">No fitting appointments scheduled.</p>
            ) : (
              fittings.map((f) => (
                <div key={f.id} className="p-3 bg-[#FAF6F0] rounded-lg text-xs">
                  <div className="font-semibold text-[#1E1618]">
                    {f.orderCode} · {f.customerName}
                  </div>
                  <div className="text-[#6B5E62] font-mono">
                    {f.scheduledAt} · {f.locationMode} · {f.status}
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="bg-white border border-[#E6DDD4] rounded-xl p-5 space-y-3">
            <h3 className="text-xl font-semibold text-[#1E1618]">Audit Log</h3>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-[#6B5E62]">No administrative actions logged yet.</p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {auditLogs.map((a) => (
                  <div key={a.id} className="p-2.5 border-b border-[#EFE7DD] text-xs">
                    <div className="font-medium text-[#1E1618]">{a.action}: {a.summary}</div>
                    <div className="text-[#6B5E62] font-mono text-[11px]">
                      {a.actorName} · {new Date(a.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
