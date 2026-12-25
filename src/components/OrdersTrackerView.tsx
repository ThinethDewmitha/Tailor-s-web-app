import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Mail,
  MessageCircle,
  Phone,
  Printer,
  Send,
  Upload,
} from 'lucide-react';
import { BRAND, buildWhatsAppUrl, formatLkr } from '../lib/constants';
import {
  GARMENT_LABELS,
  ORDER_STATUS_META,
  ORDER_TIMELINE_STEPS,
  PAYMENT_STATUS_LABELS,
  t,
} from '../lib/i18n';
import type { Language, OrderMessage, OrderRecord, PaymentProof } from '../lib/types';

interface OrdersTrackerViewProps {
  lang: Language;
  orders: OrderRecord[];
  payments: PaymentProof[];
  messagesByOrder: Record<string, OrderMessage[]>;
  onConfirmQuote: (order: OrderRecord) => Promise<void>;
  onRequestRevision: (order: OrderRecord, note: string) => Promise<void>;
  onUploadSlip: (payload: {
    order: OrderRecord;
    amount: number;
    referenceCode: string;
    proofUrl?: string;
  }) => Promise<void>;
  onSendMessage: (order: OrderRecord, body: string) => Promise<void>;
  onPrintInvoice: (order: OrderRecord) => void;
  onStartOrder: () => void;
}

export function OrdersTrackerView({
  lang,
  orders,
  payments,
  messagesByOrder,
  onConfirmQuote,
  onRequestRevision,
  onUploadSlip,
  onSendMessage,
  onPrintInvoice,
  onStartOrder,
}: OrdersTrackerViewProps) {
  const [selectedOrderId, setSelectedOrderId] = useState<string>(orders[0]?.id ?? '');
  const [revisionNote, setRevisionNote] = useState('');
  const [showRevisionBox, setShowRevisionBox] = useState(false);
  const [slipAmount, setSlipAmount] = useState('');
  const [slipRef, setSlipRef] = useState('');
  const [slipDataUrl, setSlipDataUrl] = useState<string | undefined>(undefined);
  const [chatText, setChatText] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const selectedOrder = orders.find((o) => o.id === selectedOrderId) ?? orders[0] ?? null;
  const orderPayments = selectedOrder ? payments.filter((p) => p.orderId === selectedOrder.id) : [];
  const orderMessages = selectedOrder ? messagesByOrder[selectedOrder.id] ?? [] : [];

  const handleFile = (file: File | undefined) => {
    if (!file || file.size > 5 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setSlipDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  if (orders.length === 0) {
    return (
      <div className="bg-white border border-[#E6DDD4] rounded-xl p-12 text-center space-y-4">
        <h2 className="text-3xl font-semibold text-[#1E1618]">{t(lang, 'noOrdersTitle')}</h2>
        <p className="text-sm text-[#6B5E62] max-w-md mx-auto">{t(lang, 'noOrdersSubtitle')}</p>
        <button
          type="button"
          onClick={onStartOrder}
          className="px-6 py-2.5 bg-[#4A1525] hover:bg-[#350E1A] text-white text-sm font-medium rounded-lg transition-colors"
        >
          {t(lang, 'startOrder')}
        </button>
      </div>
    );
  }

  const currentStep = selectedOrder ? ORDER_STATUS_META[selectedOrder.status].stepIndex : 0;
  const balanceDue = selectedOrder ? Math.max(0, selectedOrder.finalPrice - selectedOrder.paidAmount) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Order List */}
      <div className="lg:col-span-4 space-y-3">
        <h2 className="text-2xl font-semibold text-[#1E1618] px-1">
          {lang === 'si' ? 'මගේ ඇණවුම්' : 'Your Orders'}
        </h2>
        <div className="space-y-2.5">
          {orders.map((order) => {
            const active = selectedOrder?.id === order.id;
            return (
              <button
                key={order.id}
                type="button"
                onClick={() => {
                  setSelectedOrderId(order.id);
                  setSlipAmount(String(Math.max(0, order.finalPrice - order.paidAmount)));
                }}
                className={`w-full text-left p-4 rounded-xl border transition-colors ${
                  active
                    ? 'bg-white border-[#4A1525] shadow-sm'
                    : 'bg-white/80 border-[#E6DDD4] hover:border-[#C59B5F]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-[#4A1525]">
                    {order.orderCode}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[#1E1618]">
                    {formatLkr(order.finalPrice || order.quotedPrice, lang)}
                  </span>
                </div>
                <div className="mt-1 text-sm font-medium text-[#1E1618]">
                  {lang === 'si'
                    ? GARMENT_LABELS[order.garmentType].si
                    : GARMENT_LABELS[order.garmentType].en}
                </div>
                <div className="mt-1 text-xs text-[#6B5E62]">
                  {lang === 'si'
                    ? ORDER_STATUS_META[order.status].si
                    : ORDER_STATUS_META[order.status].en}
                  {' · '}
                  {order.desiredDate}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Order Detail & Quote Approval */}
      {selectedOrder && (
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-[#E6DDD4] rounded-xl p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFE7DD] pb-4">
              <div>
                <div className="font-mono text-xs text-[#6B5E62]">
                  {selectedOrder.orderCode} · {selectedOrder.source} · {selectedOrder.purchaseType}
                </div>
                <h3 className="text-2xl font-semibold text-[#1E1618] mt-1">
                  {lang === 'si'
                    ? GARMENT_LABELS[selectedOrder.garmentType].si
                    : GARMENT_LABELS[selectedOrder.garmentType].en}
                </h3>
                <div className={`text-sm font-medium mt-1 ${ORDER_STATUS_META[selectedOrder.status].textClass}`}>
                  {lang === 'si'
                    ? ORDER_STATUS_META[selectedOrder.status].si
                    : ORDER_STATUS_META[selectedOrder.status].en}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onPrintInvoice(selectedOrder)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#4A1525] border border-[#C59B5F] rounded-lg hover:bg-[#FAF6F0]"
              >
                <Printer className="w-3.5 h-3.5" />
                {t(lang, 'printInvoice')}
              </button>
            </div>

            {/* Live Timeline */}
            <div className="overflow-x-auto pb-2">
              <div className="flex items-center justify-between min-w-[540px] gap-1">
                {ORDER_TIMELINE_STEPS.map((st, idx) => {
                  const done = currentStep >= idx;
                  return (
                    <div key={st} className="flex-1 text-center space-y-1.5">
                      <div className="flex items-center">
                        <div className={`h-0.5 flex-1 ${idx === 0 ? 'bg-transparent' : done ? 'bg-[#4A1525]' : 'bg-[#E6DDD4]'}`} />
                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono ${
                            done ? 'bg-[#4A1525] text-white' : 'bg-[#FAF6F0] border border-[#D8CFC7] text-[#6B5E62]'
                          }`}
                        >
                          {idx + 1}
                        </div>
                        <div
                          className={`h-0.5 flex-1 ${
                            idx === ORDER_TIMELINE_STEPS.length - 1 ? 'bg-transparent' : currentStep > idx ? 'bg-[#4A1525]' : 'bg-[#E6DDD4]'
                          }`}
                        />
                      </div>
                      <div className={`text-[10px] leading-tight ${done ? 'text-[#1E1618] font-medium' : 'text-[#6B5E62]'}`}>
                        {ORDER_STATUS_META[st].en.split(' ')[0]}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Rack / Fitting Info */}
            {(selectedOrder.rackCode || selectedOrder.fittingDate || selectedOrder.assignedTailor) && (
              <div className="grid grid-cols-3 gap-4 p-4 rounded-xl bg-[#FAF6F0] text-xs">
                <div>
                  <span className="text-[#6B5E62] block">Rack Code</span>
                  <span className="font-mono font-semibold text-[#1E1618]">
                    {selectedOrder.rackCode || 'TBD'}
                  </span>
                </div>
                <div>
                  <span className="text-[#6B5E62] block">Fitting Date</span>
                  <span className="font-mono font-semibold text-[#1E1618]">
                    {selectedOrder.fittingDate || 'TBD'}
                  </span>
                </div>
                <div>
                  <span className="text-[#6B5E62] block">Assigned Tailor</span>
                  <span className="font-semibold text-[#1E1618]">
                    {selectedOrder.assignedTailor || 'Pending'}
                  </span>
                </div>
              </div>
            )}

            {/* Itemized Quote & Approval */}
            <div className="border-t border-[#EFE7DD] pt-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div>
                  <h4 className="text-lg font-semibold text-[#1E1618]">
                    {lang === 'si' ? 'මිල ගණන් විස්තරය' : 'Itemized LKR Quote'}
                  </h4>
                  <p className="text-xs text-[#6B5E62]">
                    {lang === 'si'
                      ? PAYMENT_STATUS_LABELS[selectedOrder.paymentStatus].si
                      : PAYMENT_STATUS_LABELS[selectedOrder.paymentStatus].en}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-xs text-[#6B5E62]">
                    Quote: {formatLkr(selectedOrder.quotedPrice, lang)}
                    {selectedOrder.discountAmount > 0
                      ? ` · Discount: -${formatLkr(selectedOrder.discountAmount, lang)}`
                      : ''}
                  </div>
                  <div className="text-xl font-semibold text-[#4A1525]">
                    Final: {formatLkr(selectedOrder.finalPrice, lang)}
                  </div>
                  <div className="text-xs text-[#6B5E62]">
                    Paid: {formatLkr(selectedOrder.paidAmount, lang)} · Balance:{' '}
                    <span className="font-semibold text-[#1E1618]">{formatLkr(balanceDue, lang)}</span>
                  </div>
                </div>
              </div>

              {selectedOrder.status === 'awaiting_confirmation' && (
                <div className="p-4 rounded-xl bg-[#E8C9C3]/25 border border-[#C59B5F]/50 space-y-3">
                  <p className="text-sm text-[#1E1618]">
                    {lang === 'si'
                      ? 'අපගේ මිල ගණන් සූදානම්. මැහුම් ආරම්භ කිරීමට අනුමත කරන්න හෝ වෙනසක් ඉල්ලන්න.'
                      : 'Your finalized quote is ready for approval. Confirm to begin cutting & stitching.'}
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await onConfirmQuote(selectedOrder);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#4A1525] hover:bg-[#350E1A] text-white text-sm font-medium rounded-lg"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {t(lang, 'confirmQuote')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRevisionBox((v) => !v)}
                      className="px-4 py-2 bg-white border border-[#D8CFC7] text-[#1E1618] text-sm font-medium rounded-lg"
                    >
                      {t(lang, 'requestRevision')}
                    </button>
                  </div>
                  {showRevisionBox && (
                    <div className="flex gap-2 pt-2">
                      <input
                        type="text"
                        value={revisionNote}
                        onChange={(e) => setRevisionNote(e.target.value)}
                        placeholder={lang === 'si' ? 'වෙනස් කිරීමට අවශ්‍ය දේ සඳහන් කරන්න...' : 'Describe requested change...'}
                        className="flex-1 px-3 py-2 text-sm bg-white border border-[#D8CFC7] rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!revisionNote.trim()) return;
                          await onRequestRevision(selectedOrder, revisionNote.trim());
                          setRevisionNote('');
                          setShowRevisionBox(false);
                        }}
                        className="px-4 py-2 text-xs font-medium text-white bg-[#4A1525] rounded-lg"
                      >
                        Send
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Online Bank Slip Upload */}
            {selectedOrder.paymentMode === 'online' && balanceDue > 0 && (
              <div className="border-t border-[#EFE7DD] pt-5 space-y-3">
                <h4 className="text-lg font-semibold text-[#1E1618]">{t(lang, 'uploadSlip')}</h4>
                <p className="text-xs text-[#6B5E62]">
                  {BRAND.bankDetails.bankName} · {BRAND.bankDetails.branch} · Acc:{' '}
                  <span className="font-mono text-[#1E1618]">{BRAND.bankDetails.accountNumber}</span> ({BRAND.bankDetails.accountName})
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="number"
                    value={slipAmount}
                    onChange={(e) => setSlipAmount(e.target.value)}
                    placeholder={`Amount (${balanceDue})`}
                    className="px-3 py-2 text-sm font-mono bg-white border border-[#D8CFC7] rounded-lg"
                  />
                  <input
                    type="text"
                    value={slipRef}
                    onChange={(e) => setSlipRef(e.target.value)}
                    placeholder="Bank Reference Code"
                    className="px-3 py-2 text-sm font-mono bg-white border border-[#D8CFC7] rounded-lg"
                  />
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFile(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#4A1525] bg-[#FAF6F0] border border-dashed border-[#C59B5F] rounded-lg"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {slipDataUrl ? 'Slip Attached' : 'Attach Slip Image'}
                  </button>
                </div>
                <button
                  type="button"
                  disabled={busy || !slipRef.trim()}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onUploadSlip({
                        order: selectedOrder,
                        amount: Number(slipAmount) || balanceDue,
                        referenceCode: slipRef.trim(),
                        proofUrl: slipDataUrl,
                      });
                      setSlipRef('');
                      setSlipDataUrl(undefined);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-4 py-2 bg-[#4A1525] hover:bg-[#350E1A] text-white text-xs font-medium rounded-lg disabled:opacity-50"
                >
                  {lang === 'si' ? 'රිසිට්පත යවන්න' : 'Submit Payment Slip'}
                </button>
              </div>
            )}

            {orderPayments.length > 0 && (
              <div className="space-y-2 border-t border-[#EFE7DD] pt-4">
                <div className="text-xs font-medium text-[#6B5E62]">Submitted Payments</div>
                {orderPayments.map((p) => (
                  <div key={p.id} className="flex items-center justify-between text-xs py-2 border-b border-[#EFE7DD] last:border-b-0">
                    <div>
                      <span className="font-mono font-medium text-[#1E1618]">{p.referenceCode}</span>
                      <span className="text-[#6B5E62]"> · {p.method} · {p.status}</span>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-[#4A1525]">
                      {formatLkr(p.amount, lang)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Contact Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#EFE7DD] text-xs">
              <a
                href={`mailto:${BRAND.email}?subject=${encodeURIComponent(`Sugandhi Tailors Inquiry - ${selectedOrder.orderCode}`)}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF6F0] text-[#4A1525] hover:bg-[#EFE7DD]"
              >
                <Mail className="w-3.5 h-3.5" />
                {BRAND.email}
              </a>
              {BRAND.phones.map((phone) => (
                <a
                  key={phone}
                  href={buildWhatsAppUrl(
                    phone,
                    `Hello Sugandhi Tailors, regarding order ${selectedOrder.orderCode}`,
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF6F0] text-[#1E1618] hover:bg-[#EFE7DD] font-mono"
                >
                  {phone === BRAND.phones[0] ? <MessageCircle className="w-3.5 h-3.5" /> : <Phone className="w-3.5 h-3.5" />}
                  {phone}
                </a>
              ))}
            </div>
          </div>

          {/* In-Order Messages */}
          <div className="bg-white border border-[#E6DDD4] rounded-xl p-6 space-y-4">
            <h4 className="text-lg font-semibold text-[#1E1618]">
              {lang === 'si' ? 'ඇණවුම් පණිවිඩ' : 'Order Messages'}
            </h4>
            <div className="space-y-2.5 max-h-56 overflow-y-auto">
              {orderMessages.length === 0 ? (
                <p className="text-xs text-[#6B5E62]">
                  {lang === 'si' ? 'තවම පණිවිඩ නොමැත.' : 'Ask the tailoring team anything about this order.'}
                </p>
              ) : (
                orderMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-3 rounded-lg text-xs ${
                      msg.senderRole === 'admin'
                        ? 'bg-[#E8C9C3]/30 text-[#1E1618]'
                        : 'bg-[#FAF6F0] text-[#1E1618]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-[#6B5E62] mb-1">
                      <span className="font-medium text-[#4A1525]">{msg.senderName}</span>
                      <span className="font-mono">{new Date(msg.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="whitespace-pre-wrap">{msg.body}</p>
                  </div>
                ))
              )}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!chatText.trim()) return;
                await onSendMessage(selectedOrder, chatText.trim());
                setChatText('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder={lang === 'si' ? 'පණිවිඩයක් ලියන්න...' : 'Write a message to Sugandhi Tailors...'}
                className="flex-1 px-3 py-2 text-sm bg-white border border-[#D8CFC7] rounded-lg"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#4A1525] text-white text-xs font-medium rounded-lg"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
