import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, ChevronLeft, ChevronRight, Sparkles, Upload, X } from 'lucide-react';
import { BRAND, formatLkr, LEAD_TIME_DAYS } from '../lib/constants';
import { GARMENT_LABELS, STOCK_STATUS_LABELS, t } from '../lib/i18n';
import {
  defaultMeasurementValues,
  templateForGarment,
  validateMeasurementValues,
} from '../lib/measurements';
import type {
  DesignItem,
  FabricItem,
  GarmentType,
  Language,
  MeasurementRecord,
  MeasurementUnit,
  OrderSource,
  PaymentMode,
  PurchaseType,
  UserProfile,
} from '../lib/types';
import { MeasurementForm } from './MeasurementForm';

interface OrderStudioViewProps {
  lang: Language;
  profile: UserProfile | null;
  fabrics: FabricItem[];
  designs: DesignItem[];
  savedMeasurements: MeasurementRecord[];
  preselectedGarment?: GarmentType | null;
  preselectedFabricId?: string | null;
  preselectedDesignId?: string | null;
  preselectedNotes?: string;
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onSubmitOrder: (payload: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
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
    paymentMode: PaymentMode;
    estimatedPrice: number;
    measurementId?: string;
    measurementSnapshot?: {
      templateType: 'saree_jacket' | 'normal_garment';
      label: string;
      unit: MeasurementUnit;
      values: Record<string, number>;
      version: number;
      notes: string;
    };
  }) => Promise<void>;
  onOpenAiAnalyzer?: () => void;
  busy?: boolean;
}

const GARMENT_LIST: GarmentType[] = [
  'saree_jacket',
  'frock',
  'skirt',
  'school_frock',
  'blouse',
  'womens_wear',
  'kids_wear',
  'bridal_party',
  'custom',
];

function futureDateISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function OrderStudioView({
  lang,
  profile,
  fabrics,
  designs,
  savedMeasurements,
  preselectedGarment,
  preselectedFabricId,
  preselectedDesignId,
  preselectedNotes,
  isSignedIn,
  onRequireSignIn,
  onSubmitOrder,
  onOpenAiAnalyzer,
  busy = false,
}: OrderStudioViewProps) {
  const [step, setStep] = useState(0);
  const [garmentType, setGarmentType] = useState<GarmentType>(preselectedGarment ?? 'saree_jacket');
  const [ownFabric, setOwnFabric] = useState(false);
  const [fabricId, setFabricId] = useState<string>(preselectedFabricId ?? '');
  const [designId, setDesignId] = useState<string>(preselectedDesignId ?? '');
  const [customPhotos, setCustomPhotos] = useState<string[]>([]);
  const [description, setDescription] = useState(preselectedNotes ?? '');
  const [selectedMeasurementId, setSelectedMeasurementId] = useState<string>('');
  const [inlineMeasurement, setInlineMeasurement] = useState<{
    label: string;
    unit: MeasurementUnit;
    values: Record<string, number>;
    notes: string;
  } | null>(null);
  const [desiredDate, setDesiredDate] = useState(futureDateISO(12));
  const [isExpress, setIsExpress] = useState(false);
  const [source, setSource] = useState<OrderSource>('online');
  const [purchaseType, setPurchaseType] = useState<PurchaseType>('pickup');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('online');

  const [customerName, setCustomerName] = useState(profile?.fullName ?? '');
  const [customerPhone, setCustomerPhone] = useState(profile?.phone ?? '');
  const [customerAddress, setCustomerAddress] = useState(profile?.address ?? '');
  const [formError, setFormError] = useState<string | null>(null);

  const photoRef = useRef<HTMLInputElement | null>(null);

  const requiredTemplate = templateForGarment(garmentType);
  const matchingMeasurements = useMemo(
    () => savedMeasurements.filter((m) => m.templateType === requiredTemplate),
    [savedMeasurements, requiredTemplate],
  );

  const activeFabric = fabrics.find((f) => f.id === fabricId);
  const activeDesign = designs.find((d) => d.id === designId);

  const daysUntilDue = useMemo(() => {
    const diff = new Date(desiredDate).getTime() - new Date().setHours(0, 0, 0, 0);
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }, [desiredDate]);

  const showLeadWarning = !isExpress && daysUntilDue < LEAD_TIME_DAYS.standard;

  const estimatedBase = useMemo(() => {
    const designEst = activeDesign?.basePrice ?? GARMENT_LABELS[garmentType].estPrice;
    const fabricEst = ownFabric ? 0 : (activeFabric?.pricePerMeter ?? 0) * (garmentType === 'saree_jacket' ? 1 : 2.5);
    const expressFee = isExpress ? 1500 : 0;
    return Math.round(designEst + fabricEst + expressFee);
  }, [activeDesign, activeFabric, garmentType, ownFabric, isExpress]);

  const handlePhotoUpload = (files: FileList | null) => {
    if (!files) return;
    Array.from(files)
      .slice(0, 3)
      .forEach((file) => {
        if (file.size > 4 * 1024 * 1024) return;
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            setCustomPhotos((prev) => [...prev.slice(0, 2), reader.result as string]);
          }
        };
        reader.readAsDataURL(file);
      });
  };

  const steps = [
    t(lang, 'stepGarment'),
    t(lang, 'stepFabric'),
    t(lang, 'stepDesign'),
    t(lang, 'stepMeasure'),
    t(lang, 'stepSchedule'),
  ];

  const handleFinalSubmit = async () => {
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }

    const finalName = (customerName || profile?.fullName || '').trim();
    const finalPhone = (customerPhone || profile?.phone || '').trim();
    const finalAddress = (customerAddress || profile?.address || '').trim();

    if (!finalName || finalPhone.length < 9 || !finalAddress) {
      setFormError(
        lang === 'si'
          ? 'කරුණාකර සම්පූර්ණ නම, වලංගු දුරකථන අංකය සහ ලිපිනය ඇතුළත් කරන්න.'
          : 'Please provide your Full Name, valid Mobile Number, and Address.',
      );
      return;
    }

    let snapshot:
      | {
          templateType: 'saree_jacket' | 'normal_garment';
          label: string;
          unit: MeasurementUnit;
          values: Record<string, number>;
          version: number;
          notes: string;
        }
      | undefined;

    if (selectedMeasurementId) {
      const m = savedMeasurements.find((x) => x.id === selectedMeasurementId);
      if (m) {
        snapshot = {
          templateType: m.templateType,
          label: m.label,
          unit: m.unit,
          values: m.values,
          version: m.version,
          notes: m.notes,
        };
      }
    } else if (inlineMeasurement) {
      const check = validateMeasurementValues(
        requiredTemplate,
        inlineMeasurement.unit,
        inlineMeasurement.values,
      );
      if (!check.success) {
        setFormError('Please review all required measurement fields before submitting.');
        setStep(3);
        return;
      }
      snapshot = {
        templateType: requiredTemplate,
        label: inlineMeasurement.label,
        unit: inlineMeasurement.unit,
        values: check.data,
        version: 1,
        notes: inlineMeasurement.notes,
      };
    }

    setFormError(null);
    await onSubmitOrder({
      customerName: finalName,
      customerPhone: finalPhone,
      customerAddress: finalAddress,
      source,
      purchaseType,
      garmentType,
      fabricId: ownFabric ? undefined : activeFabric?.id,
      fabricName: ownFabric ? undefined : activeFabric ? (lang === 'si' ? activeFabric.nameSi : activeFabric.nameEn) : undefined,
      fabricPricePerMeter: ownFabric ? undefined : activeFabric?.pricePerMeter,
      customerOwnFabric: ownFabric,
      designId: activeDesign?.id,
      designTitle: activeDesign ? (lang === 'si' ? activeDesign.titleSi : activeDesign.titleEn) : undefined,
      customDesignUrls: customPhotos,
      description: description.trim(),
      desiredDate,
      isExpress,
      paymentMode,
      estimatedPrice: estimatedBase,
      measurementId: selectedMeasurementId || undefined,
      measurementSnapshot: snapshot,
    });
  };

  return (
    <div className="space-y-6">
      {/* Stepper Header */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {steps.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              step === idx
                ? 'bg-[#4A1525] text-white border-[#4A1525]'
                : idx < step
                  ? 'bg-[#E8C9C3]/40 text-[#4A1525] border-[#C59B5F]/50'
                  : 'bg-white text-[#6B5E62] border-[#E6DDD4] hover:border-[#C59B5F]'
            }`}
          >
            <span className="font-mono">{idx < step ? <Check className="w-3.5 h-3.5" /> : `0${idx + 1}`}</span>
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-[#E6DDD4] rounded-xl p-6 space-y-6">
          {/* Step 0: Garment Selector */}
          {step === 0 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-semibold text-[#1E1618]">
                  {lang === 'si' ? 'ඔබට මැසීමට අවශ්‍ය ඇඳුම් වර්ගය තෝරන්න' : 'Choose Your Garment Category'}
                </h2>
                <p className="text-sm text-[#6B5E62] mt-1">
                  {lang === 'si'
                    ? 'තෝරන වර්ගය අනුව අදාළ මිණුම් පත්‍රය (13 හෝ 11) ස්වයංක්‍රීයව තෝරාගැනේ.'
                    : 'Your required measurement sheet (13-field Saree Jacket or 11-field Normal Garment) updates automatically.'}
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {GARMENT_LIST.map((g) => {
                  const meta = GARMENT_LABELS[g];
                  const active = garmentType === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => {
                        setGarmentType(g);
                        setSelectedMeasurementId('');
                        setInlineMeasurement(null);
                      }}
                      className={`p-4 rounded-xl border text-left transition-colors ${
                        active
                          ? 'bg-[#4A1525] text-white border-[#4A1525]'
                          : 'bg-[#FAF6F0]/60 text-[#1E1618] border-[#E6DDD4] hover:border-[#C59B5F]'
                      }`}
                    >
                      <div className="font-semibold text-sm">{lang === 'si' ? meta.si : meta.en}</div>
                      <div className={`text-xs mt-0.5 ${active ? 'text-white/80' : 'text-[#6B5E62]'}`}>
                        {lang === 'si' ? meta.en : meta.si}
                      </div>
                      <div
                        className={`mt-2 text-xs font-mono tabular-nums ${
                          active ? 'text-[#DFC394]' : 'text-[#4A1525]'
                        }`}
                      >
                        From {formatLkr(meta.estPrice, lang)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 1: Fabric (Redi Warga) */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-semibold text-[#1E1618]">
                    {lang === 'si' ? 'රෙදි වර්ගය තෝරන්න' : 'Select Fabric (Redi Warga)'}
                  </h2>
                  <p className="text-sm text-[#6B5E62] mt-1">
                    {lang === 'si'
                      ? 'අපගේ තොගයෙන් රෙදි තෝරන්න හෝ ඔබේම රෙදි ලබාදෙන්න.'
                      : 'Choose from our studio swatches or bring your own saree blouse piece.'}
                  </p>
                </div>

                <label className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-lg bg-[#FAF6F0] border border-[#E6DDD4] cursor-pointer text-sm font-medium text-[#1E1618]">
                  <input
                    type="checkbox"
                    checked={ownFabric}
                    onChange={(e) => {
                      setOwnFabric(e.target.checked);
                      if (e.target.checked) setFabricId('');
                    }}
                    className="accent-[#4A1525] w-4 h-4"
                  />
                  {t(lang, 'ownFabric')}
                </label>
              </div>

              {ownFabric ? (
                <div className="p-6 rounded-xl bg-[#FAF6F0] border border-[#C59B5F]/50 text-sm text-[#1E1618] space-y-2">
                  <p className="font-medium">{t(lang, 'ownFabricHint')}</p>
                  <p className="text-xs text-[#6B5E62]">
                    {BRAND.phones.join(' / ')} · {BRAND.email}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {fabrics
                    .filter((f) => f.isActive)
                    .map((f) => {
                      const active = fabricId === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          disabled={f.stockStatus === 'out_of_stock'}
                          onClick={() => setFabricId(f.id)}
                          className={`p-3 rounded-xl border text-left flex items-center gap-3.5 transition-colors disabled:opacity-45 ${
                            active
                              ? 'border-[#4A1525] bg-[#E8C9C3]/25'
                              : 'border-[#E6DDD4] hover:border-[#C59B5F]'
                          }`}
                        >
                          <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-[#EFE7DD]">
                            {f.imageUrl ? (
                              <img src={f.imageUrl} alt={f.nameEn} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full" style={{ backgroundColor: f.swatchColor }} />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-[#1E1618] truncate">
                              {lang === 'si' ? f.nameSi : f.nameEn}
                            </div>
                            <div className="text-xs text-[#6B5E62] mt-0.5">
                              {f.code} · {lang === 'si' ? STOCK_STATUS_LABELS[f.stockStatus].si : STOCK_STATUS_LABELS[f.stockStatus].en}
                            </div>
                            <div className="text-xs font-mono tabular-nums font-medium text-[#4A1525] mt-1">
                              {formatLkr(f.pricePerMeter, lang)}/m · {f.stockMeters}m left
                            </div>
                          </div>
                        </button>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {/* Step 2: Design & Notes */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-2xl font-semibold text-[#1E1618]">
                    {lang === 'si' ? 'මෝස්තරය සහ විශේෂ සටහන්' : 'Design Reference & Tailoring Notes'}
                  </h2>
                  <p className="text-sm text-[#6B5E62] mt-1">
                    {lang === 'si'
                      ? 'ගැලරියෙන් මෝස්තරයක් තෝරන්න හෝ ඔබේ ඡායාරූපයක් උඩුගත කරන්න.'
                      : 'Pick a studio lookbook design or upload up to 3 reference photos.'}
                  </p>
                </div>
                {onOpenAiAnalyzer && (
                  <button
                    type="button"
                    onClick={onOpenAiAnalyzer}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#4A1525] bg-[#FAF6F0] border border-[#C59B5F] rounded-lg hover:bg-[#EFE7DD] whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {lang === 'si' ? 'AI ඡායාරූප විශ්ලේෂණය' : 'Analyze Photo with AI'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {designs
                  .filter((d) => d.isActive)
                  .map((d) => {
                    const active = designId === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDesignId(active ? '' : d.id)}
                        className={`rounded-xl border overflow-hidden text-left transition-colors ${
                          active ? 'border-[#4A1525] ring-1 ring-[#4A1525]' : 'border-[#E6DDD4] hover:border-[#C59B5F]'
                        }`}
                      >
                        <div className="aspect-[3/4] bg-[#EFE7DD]">
                          {d.imageUrl && (
                            <img src={d.imageUrl} alt={d.titleEn} className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div className="p-2.5">
                          <div className="text-xs font-medium text-[#1E1618] line-clamp-1">
                            {lang === 'si' ? d.titleSi : d.titleEn}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-[#4A1525] mt-0.5">
                            {formatLkr(d.basePrice, lang)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
              </div>

              <div className="space-y-2">
                <input
                  ref={photoRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handlePhotoUpload(e.target.files)}
                />
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => photoRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#4A1525] bg-[#FAF6F0] border border-dashed border-[#C59B5F] rounded-lg hover:bg-[#EFE7DD]"
                  >
                    <Upload className="w-4 h-4" />
                    {lang === 'si' ? 'මෝස්තර ඡායාරූප එක් කරන්න' : 'Upload Reference Photo(s)'}
                  </button>
                  {customPhotos.map((src, i) => (
                    <div key={i} className="relative w-14 h-14 rounded-lg overflow-hidden border border-[#E6DDD4]">
                      <img src={src} alt={`Reference ${i + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setCustomPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                        className="absolute top-0.5 right-0.5 p-0.5 bg-white/90 rounded-full text-[#1E1618]"
                        aria-label="Remove photo"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#6B5E62] mb-1.5">
                  {lang === 'si'
                    ? 'කර, අත්, ලයිනිං හා එම්බ්‍රොයිඩර් විස්තර'
                    : 'Neckline, Sleeve, Lining & Embroidery Notes'}
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    lang === 'si'
                      ? 'උදා: බෝට් නෙක් ඉදිරිපස කර, පිටුපස ගැඹුරු කර හා මුතු පබළු ටැසල්, කපු ලයිනිං...'
                      : 'e.g., Boat front neck, scalloped keyhole back with pearl tassels, elbow sleeves, breathable cotton voile lining...'
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8CFC7] rounded-lg focus:outline-none focus:border-[#4A1525]"
                />
              </div>
            </div>
          )}

          {/* Step 3: Measurements */}
          {step === 3 && (
            <div className="space-y-5">
              {matchingMeasurements.length > 0 && (
                <div className="space-y-2 pb-4 border-b border-[#E6DDD4]">
                  <div className="text-xs font-medium text-[#6B5E62]">
                    {lang === 'si' ? 'සුරකින ලද මිණුම් තෝරන්න:' : 'Use a saved measurement profile:'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {matchingMeasurements.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSelectedMeasurementId(m.id);
                          setInlineMeasurement(null);
                        }}
                        className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                          selectedMeasurementId === m.id
                            ? 'bg-[#4A1525] text-white border-[#4A1525]'
                            : 'bg-[#FAF6F0] text-[#1E1618] border-[#E6DDD4]'
                        }`}
                      >
                        {m.label} (v{m.version} · {m.unit})
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setSelectedMeasurementId('')}
                      className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                        !selectedMeasurementId
                          ? 'bg-[#E8C9C3]/50 text-[#4A1525] border-[#C59B5F]'
                          : 'bg-white text-[#6B5E62] border-[#E6DDD4]'
                      }`}
                    >
                      {lang === 'si' ? '+ නව මිණුම් ඇතුළත් කරන්න' : '+ Enter New Sheet'}
                    </button>
                  </div>
                </div>
              )}

              {!selectedMeasurementId ? (
                <MeasurementForm
                  lang={lang}
                  templateType={requiredTemplate}
                  initialLabel={
                    inlineMeasurement?.label ??
                    (requiredTemplate === 'saree_jacket' ? 'Order Saree Jacket Fit' : 'Order Dress Fit')
                  }
                  initialUnit={inlineMeasurement?.unit ?? 'inch'}
                  initialValues={
                    inlineMeasurement?.values ?? defaultMeasurementValues(requiredTemplate, 'inch')
                  }
                  initialNotes={inlineMeasurement?.notes ?? ''}
                  submitLabel={lang === 'si' ? 'ඇණවුමට මෙම මිණුම් අමුණන්න' : 'Attach Sheet to Order'}
                  onSubmit={(payload) => {
                    setInlineMeasurement({
                      label: payload.label,
                      unit: payload.unit,
                      values: payload.values,
                      notes: payload.notes,
                    });
                    setStep(4);
                  }}
                />
              ) : (
                <div className="p-4 rounded-xl bg-[#FAF6F0] border border-[#E6DDD4] text-sm text-[#1E1618]">
                  {lang === 'si'
                    ? 'තෝරාගත් මිණුම් පැතිකඩ ඔබේ ඇණවුමට අමුණා ඇත. ඊළඟ පියවරට යන්න.'
                    : 'Saved measurement snapshot attached to this order. Continue to delivery & payment.'}
                </div>
              )}
            </div>
          )}

          {/* Step 4: Delivery, Contact & Payment */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-semibold text-[#1E1618]">
                  {lang === 'si' ? 'දිනය, ගෙවීම් සහ පාරිභෝගික තොරතුරු' : 'Schedule, Payment & Contact Details'}
                </h2>
                <p className="text-sm text-[#6B5E62] mt-1">
                  {t(lang, 'onboardingSubtitle')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#6B5E62] mb-1.5">
                    {lang === 'si' ? 'අවශ්‍ය දිනය' : 'Desired Delivery Date'}
                  </label>
                  <input
                    type="date"
                    value={desiredDate}
                    onChange={(e) => setDesiredDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#D8CFC7] rounded-lg focus:outline-none focus:border-[#4A1525]"
                  />
                </div>
                <div className="flex items-end">
                  <label className="w-full flex items-center justify-between gap-3 px-4 py-2.5 bg-[#FAF6F0] border border-[#E6DDD4] rounded-lg cursor-pointer">
                    <span className="text-sm font-medium text-[#1E1618]">{t(lang, 'expressToggle')}</span>
                    <input
                      type="checkbox"
                      checked={isExpress}
                      onChange={(e) => setIsExpress(e.target.checked)}
                      className="accent-[#4A1525] w-4 h-4"
                    />
                  </label>
                </div>
              </div>

              {showLeadWarning && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{t(lang, 'leadTimeNotice')}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#6B5E62]">
                    {lang === 'si' ? 'ඇණවුම් ක්‍රමය' : 'Order Mode'}
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[#FAF6F0] rounded-lg border border-[#E6DDD4]">
                    <button
                      type="button"
                      onClick={() => setSource('online')}
                      className={`py-1.5 text-xs font-medium rounded-md ${source === 'online' ? 'bg-white text-[#4A1525] shadow-sm' : 'text-[#6B5E62]'}`}
                    >
                      Online
                    </button>
                    <button
                      type="button"
                      onClick={() => setSource('physical')}
                      className={`py-1.5 text-xs font-medium rounded-md ${source === 'physical' ? 'bg-white text-[#4A1525] shadow-sm' : 'text-[#6B5E62]'}`}
                    >
                      Shop
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#6B5E62]">
                    {lang === 'si' ? 'ලබාගැනීම' : 'Fulfillment'}
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[#FAF6F0] rounded-lg border border-[#E6DDD4]">
                    <button
                      type="button"
                      onClick={() => setPurchaseType('pickup')}
                      className={`py-1.5 text-xs font-medium rounded-md ${purchaseType === 'pickup' ? 'bg-white text-[#4A1525] shadow-sm' : 'text-[#6B5E62]'}`}
                    >
                      Pickup
                    </button>
                    <button
                      type="button"
                      onClick={() => setPurchaseType('delivery')}
                      className={`py-1.5 text-xs font-medium rounded-md ${purchaseType === 'delivery' ? 'bg-white text-[#4A1525] shadow-sm' : 'text-[#6B5E62]'}`}
                    >
                      Delivery
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#6B5E62]">
                    {lang === 'si' ? 'ගෙවීම් ක්‍රමය' : 'Payment Mode'}
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[#FAF6F0] rounded-lg border border-[#E6DDD4]">
                    <button
                      type="button"
                      onClick={() => setPaymentMode('online')}
                      className={`py-1.5 text-xs font-medium rounded-md ${paymentMode === 'online' ? 'bg-white text-[#4A1525] shadow-sm' : 'text-[#6B5E62]'}`}
                    >
                      Bank
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMode('physical')}
                      className={`py-1.5 text-xs font-medium rounded-md ${paymentMode === 'physical' ? 'bg-white text-[#4A1525] shadow-sm' : 'text-[#6B5E62]'}`}
                    >
                      Physical
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#EFE7DD]">
                <div>
                  <label className="block text-xs font-medium text-[#6B5E62] mb-1.5">
                    {t(lang, 'fullName')} *
                  </label>
                  <input
                    type="text"
                    value={customerName || profile?.fullName || ''}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g., Dilini Perera"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8CFC7] rounded-lg focus:outline-none focus:border-[#4A1525]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#6B5E62] mb-1.5">
                    {t(lang, 'mobileNumber')} *
                  </label>
                  <input
                    type="tel"
                    value={customerPhone || profile?.phone || ''}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="07X XXX XXXX"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#D8CFC7] rounded-lg focus:outline-none focus:border-[#4A1525]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#6B5E62] mb-1.5">
                    {t(lang, 'address')} *
                  </label>
                  <input
                    type="text"
                    value={customerAddress || profile?.address || ''}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    placeholder="Street, City, District"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8CFC7] rounded-lg focus:outline-none focus:border-[#4A1525]"
                  />
                </div>
              </div>

              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {formError}
                </div>
              )}
            </div>
          )}

          {/* Navigation Controls */}
          <div className="flex items-center justify-between pt-4 border-t border-[#E6DDD4]">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#6B5E62] hover:text-[#1E1618] disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              {lang === 'si' ? 'ආපසු' : 'Back'}
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(4, s + 1))}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#4A1525] hover:bg-[#350E1A] text-white text-sm font-medium rounded-lg transition-colors"
              >
                {lang === 'si' ? 'ඊළඟ පියවර' : 'Next Step'}
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleFinalSubmit}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#4A1525] hover:bg-[#350E1A] text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-60"
              >
                {busy
                  ? lang === 'si'
                    ? 'යොමු කරමින්...'
                    : 'Submitting...'
                  : isSignedIn
                    ? lang === 'si'
                      ? 'මිල ගණන් ඉල්ලා ඇණවුම යවන්න'
                      : 'Submit Order for Quote'
                    : lang === 'si'
                      ? 'පිවිස ඇණවුම යවන්න'
                      : 'Sign in & Submit Order'}
              </button>
            )}
          </div>
        </div>

        {/* Sticky Order Summary */}
        <aside className="lg:col-span-4 bg-white border border-[#E6DDD4] rounded-xl p-6 space-y-4 lg:sticky lg:top-24">
          <h3 className="text-xl font-semibold text-[#1E1618]">
            {lang === 'si' ? 'ඇණවුම් සාරාංශය' : 'Order Summary'}
          </h3>
          <dl className="space-y-2.5 text-sm border-t border-b border-[#EFE7DD] py-4">
            <div className="flex justify-between gap-3">
              <dt className="text-[#6B5E62]">{lang === 'si' ? 'ඇඳුම් වර්ගය' : 'Garment'}</dt>
              <dd className="font-medium text-[#1E1618] text-right">
                {lang === 'si' ? GARMENT_LABELS[garmentType].si : GARMENT_LABELS[garmentType].en}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#6B5E62]">{lang === 'si' ? 'රෙදි' : 'Fabric'}</dt>
              <dd className="font-medium text-[#1E1618] text-right truncate max-w-[180px]">
                {ownFabric
                  ? t(lang, 'ownFabric')
                  : activeFabric
                    ? lang === 'si'
                      ? activeFabric.nameSi
                      : activeFabric.nameEn
                    : 'TBD'}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#6B5E62]">{lang === 'si' ? 'මෝස්තරය' : 'Design'}</dt>
              <dd className="font-medium text-[#1E1618] text-right truncate max-w-[180px]">
                {activeDesign
                  ? lang === 'si'
                    ? activeDesign.titleSi
                    : activeDesign.titleEn
                  : customPhotos.length > 0
                    ? `${customPhotos.length} photo(s)`
                    : 'Custom notes'}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#6B5E62]">{lang === 'si' ? 'මිණුම්' : 'Measurements'}</dt>
              <dd className="font-medium text-[#1E1618] text-right">
                {selectedMeasurementId
                  ? 'Saved profile'
                  : inlineMeasurement
                    ? 'Attached sheet'
                    : 'Provide at fitting'}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#6B5E62]">{lang === 'si' ? 'දිනය' : 'Target Date'}</dt>
              <dd className="font-mono tabular-nums text-[#1E1618]">{desiredDate}</dd>
            </div>
          </dl>

          <div className="space-y-1">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-[#6B5E62]">
                {lang === 'si' ? 'ඇස්තමේන්තු මිල' : 'Estimated Starting Price'}
              </span>
              <span className="text-xl font-mono tabular-nums font-semibold text-[#4A1525]">
                {formatLkr(estimatedBase, lang)}
              </span>
            </div>
            <p className="text-[11px] text-[#6B5E62] leading-relaxed">
              {lang === 'si'
                ? 'අපගේ කැපුම් මාස්ටර් අවසන් මිල ගණන් එවනු ඇත. ඔබේ අනුමැතියෙන් පසු මැහුම් ආරම්භ වේ.'
                : 'No payment is taken yet. Admin will send an itemized quote for your approval before cutting.'}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
