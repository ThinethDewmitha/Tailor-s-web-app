import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bot,
  ClipboardList,
  LogOut,
  Mail,
  MessageCircle,
  Phone,
  Ruler,
  Scissors,
  ShieldCheck,
  Sparkles,
  Store,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { AdminStudioView } from './components/AdminStudioView';
import { AiStudioView } from './components/AiStudioView';
import { CatalogView } from './components/CatalogView';
import { ConfirmModal } from './components/ConfirmModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HeroSection } from './components/HeroSection';
import { MeasurementForm } from './components/MeasurementForm';
import { MeasurementVaultCard } from './components/MeasurementVaultCard';
import { OrderStudioView } from './components/OrderStudioView';
import { OrdersTrackerView } from './components/OrdersTrackerView';
import { PrintSheetModal, type PrintModalPayload } from './components/PrintSheetModal';
import { SAMPLE_DESIGNS, SAMPLE_FABRICS } from './lib/catalogDefaults';
import { BRAND, buildWhatsAppUrl } from './lib/constants';
import {
  getGmailAccessToken,
  initAuthListener,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import { sendGmailMessage } from './lib/gmail';
import { t } from './lib/i18n';
import {
  addDesignItem,
  addFabricItem,
  confirmOrderQuoteByCustomer,
  createFittingAppointment,
  createOrderRecord,
  deleteDesignItem,
  deleteFabricItem,
  ensureUserProfile,
  fetchPublicCatalog,
  fetchUserWorkspaceData,
  isAdminEmail,
  postOrderMessage,
  recordPhysicalPayment,
  reviewPaymentProof,
  saveMeasurementRecord,
  savePreferredLanguage,
  seedStarterCatalog,
  submitPaymentSlip,
  toggleDesignVisibility,
  updateFabricStock,
  updateNotificationStatus,
  updateOrderFields,
  updateOrderQuote,
  updateUserProfile,
} from './lib/store';
import type {
  ActiveTab,
  AuditLog,
  DesignItem,
  FabricItem,
  FittingAppointment,
  GarmentType,
  Language,
  MeasurementHistoryEntry,
  MeasurementRecord,
  MeasurementTemplateType,
  NotificationLog,
  OrderMessage,
  OrderRecord,
  PaymentProof,
  UserProfile,
} from './lib/types';

function GoogleSignInButton({
  label,
  busy,
  onClick,
}: {
  label: string;
  busy: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="gsi-material-button whitespace-nowrap shrink-0"
    >
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      <span>{busy ? '...' : label}</span>
    </button>
  );
}

const LOCAL_PREVIEW_FABRICS: FabricItem[] = SAMPLE_FABRICS.map((f, i) => ({
  ...f,
  id: `preview-fab-${i + 1}`,
  createdAt: '2026-12-01T00:00:00.000Z',
}));

const LOCAL_PREVIEW_DESIGNS: DesignItem[] = SAMPLE_DESIGNS.map((d, i) => ({
  ...d,
  id: `preview-des-${i + 1}`,
  createdAt: '2026-12-01T00:00:00.000Z',
}));

function SugandhiApp() {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('sugandhi_lang');
    return saved === 'si' ? 'si' : 'en';
  });
  const [tab, setTab] = useState<ActiveTab>('studio');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [gmailToken, setGmailToken] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Domain state
  const [fabrics, setFabrics] = useState<FabricItem[]>(LOCAL_PREVIEW_FABRICS);
  const [designs, setDesigns] = useState<DesignItem[]>(LOCAL_PREVIEW_DESIGNS);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [measurements, setMeasurements] = useState<MeasurementRecord[]>([]);
  const [historyByMeasurement, setHistoryByMeasurement] = useState<Record<string, MeasurementHistoryEntry[]>>({});
  const [payments, setPayments] = useState<PaymentProof[]>([]);
  const [messagesByOrder, setMessagesByOrder] = useState<Record<string, OrderMessage[]>>({});
  const [fittings, setFittings] = useState<FittingAppointment[]>([]);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Order Studio pre-selection state
  const [preGarment, setPreGarment] = useState<GarmentType | null>(null);
  const [preFabricId, setPreFabricId] = useState<string | null>(null);
  const [preDesignId, setPreDesignId] = useState<string | null>(null);
  const [preNotes, setPreNotes] = useState<string>('');
  const [showOrderBuilder, setShowOrderBuilder] = useState(false);

  // Measurement tab state
  const [measTemplate, setMeasTemplate] = useState<MeasurementTemplateType>('saree_jacket');
  const [editingMeas, setEditingMeas] = useState<MeasurementRecord | null>(null);

  // Print & Confirmation modals
  const [printPayload, setPrintPayload] = useState<PrintModalPayload | null>(null);
  const [pendingGmailLog, setPendingGmailLog] = useState<NotificationLog | null>(null);
  const [sendingGmail, setSendingGmail] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  // Onboarding profile completion
  const [onboardName, setOnboardName] = useState('');
  const [onboardPhone, setOnboardPhone] = useState('');
  const [onboardAddress, setOnboardAddress] = useState('');

  const showToast = useCallback((text: string, kind: 'success' | 'error' = 'success') => {
    setToast({ text, kind });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const isAdmin = Boolean(profile?.role === 'admin' || isAdminEmail(authUser?.email));

  const loadCatalog = useCallback(async () => {
    try {
      const cat = await fetchPublicCatalog();
      if (cat.fabrics.length > 0) setFabrics(cat.fabrics);
      if (cat.designs.length > 0) setDesigns(cat.designs);
    } catch {
      // Keep studio preview catalog if Firestore catalog is empty or offline
    }
  }, []);

  const refreshWorkspace = useCallback(
    async (user: User, prof: UserProfile) => {
      setLoadingWorkspace(true);
      try {
        const data = await fetchUserWorkspaceData(user.uid, prof.role === 'admin' || isAdminEmail(user.email));
        setOrders(data.orders);
        setMeasurements(data.measurements);
        setHistoryByMeasurement(data.historyByMeasurement);
        setPayments(data.payments);
        setMessagesByOrder(data.messagesByOrder);
        setFittings(data.fittings);
        setProfiles(data.profiles.length > 0 ? data.profiles : [prof]);
        setNotifications(data.notifications);
        setAuditLogs(data.auditLogs);
      } catch (err) {
        console.error(err);
        showToast('Could not sync studio data. Please retry.', 'error');
      } finally {
        setLoadingWorkspace(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    void loadCatalog();
    const unsub = initAuthListener(async (user, token) => {
      setAuthUser(user);
      setGmailToken(token);
      if (user) {
        try {
          const prof = await ensureUserProfile(user);
          setProfile(prof);
          setOnboardName(prof.fullName);
          setOnboardPhone(prof.phone);
          setOnboardAddress(prof.address);
          if (prof.preferredLang === 'si' || prof.preferredLang === 'en') {
            setLang(prof.preferredLang);
          }
          await refreshWorkspace(user, prof);
        } catch (err) {
          console.error('Profile sync error:', err);
        }
      } else {
        setProfile(null);
        setOrders([]);
        setMeasurements([]);
        setPayments([]);
        setFittings([]);
        setNotifications([]);
        setAuditLogs([]);
      }
    });
    return unsub;
  }, [loadCatalog, refreshWorkspace]);

  const handleToggleLang = async (next: Language) => {
    setLang(next);
    localStorage.setItem('sugandhi_lang', next);
    await savePreferredLanguage(authUser?.uid, next);
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      const result = await signInWithGoogle();
      setAuthUser(result.user);
      setGmailToken(result.accessToken);
      const prof = await ensureUserProfile(result.user);
      setProfile(prof);
      setOnboardName(prof.fullName);
      setOnboardPhone(prof.phone);
      setOnboardAddress(prof.address);
      await refreshWorkspace(result.user, prof);
      showToast(lang === 'si' ? 'සාර්ථකව පිවිසුණා!' : 'Signed in to Sugandhi Tailors.');
    } catch {
      showToast('Sign-in was cancelled or blocked. Please allow pop-ups and try again.', 'error');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setAuthUser(null);
    setProfile(null);
    setGmailToken(null);
    setTab('studio');
    showToast(lang === 'si' ? 'ඉවත් විය.' : 'Signed out.');
  };

  const aiContextSummary = useMemo(() => {
    const orderLines = orders
      .slice(0, 8)
      .map((o) => `${o.orderCode}: ${o.garmentType}, status=${o.status}, final=LKR ${o.finalPrice}, paid=LKR ${o.paidAmount}`)
      .join('\n');
    const fabricLines = fabrics
      .slice(0, 8)
      .map((f) => `${f.nameEn} (${f.code}): LKR ${f.pricePerMeter}/m, stock=${f.stockMeters}m`)
      .join('\n');
    return `Active Catalog Fabrics:\n${fabricLines}\n\nAccessible Orders (${orders.length} total):\n${orderLines || 'None yet'}`;
  }, [orders, fabrics]);

  const handleConfirmSendGmail = async () => {
    if (!pendingGmailLog) return;
    const token = gmailToken || getGmailAccessToken();
    if (!token) {
      showToast('Please sign in again with Google to authorize Gmail sending.', 'error');
      setPendingGmailLog(null);
      return;
    }
    setSendingGmail(true);
    try {
      await sendGmailMessage({
        accessToken: token,
        to: pendingGmailLog.recipient,
        subject: `Sugandhi Tailors — Order ${pendingGmailLog.orderCode} Ready / සූදානම්`,
        body: pendingGmailLog.message,
      });
      await updateNotificationStatus(pendingGmailLog.id, 'sent');
      if (authUser && profile) await refreshWorkspace(authUser, profile);
      showToast(`Email sent to ${pendingGmailLog.recipient} via Gmail.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gmail send failed';
      await updateNotificationStatus(pendingGmailLog.id, 'failed', msg);
      showToast(msg, 'error');
    } finally {
      setSendingGmail(false);
      setPendingGmailLog(null);
    }
  };

  const navItems: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'studio', label: t(lang, 'navStudio'), icon: Scissors },
    { id: 'orders', label: t(lang, 'navOrders'), icon: ClipboardList },
    { id: 'measurements', label: t(lang, 'navMeasurements'), icon: Ruler },
    { id: 'catalog', label: t(lang, 'navCatalog'), icon: Store },
    { id: 'assistant', label: t(lang, 'navAssistant'), icon: Bot },
    ...(isAdmin ? [{ id: 'admin' as ActiveTab, label: t(lang, 'navAdmin'), icon: ShieldCheck }] : []),
  ];

  const needsOnboarding = Boolean(authUser && profile && (!profile.phone || !profile.address));

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#1E1618] flex flex-col">
      {/* Clean 3-Zone Top Bar Contract (Desktop) */}
      <header className="sticky top-0 z-30 bg-[#FAF6F0]/95 backdrop-blur-md border-b border-[#E6DDD4] no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Mark & Wordmark */}
          <button
            type="button"
            onClick={() => {
              setTab('studio');
              setShowOrderBuilder(false);
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left"
          >
            <img
              src={BRAND.logoPath}
              alt={BRAND.nameEn}
              className="w-9 h-9 object-contain rounded-md border border-[#E6DDD4] bg-white"
            />
            <span className="font-display text-xl font-semibold tracking-tight text-[#4A1525]">
              {lang === 'si' ? BRAND.nameSi : BRAND.nameEn}
            </span>
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#6B5E62]">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  tab === item.id
                    ? 'text-[#4A1525] border-[#4A1525]'
                    : 'border-transparent hover:text-[#1E1618]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Language toggle + Primary Sign-In / Account */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="inline-flex items-center p-0.5 bg-white border border-[#E6DDD4] rounded-lg">
              <button
                type="button"
                onClick={() => handleToggleLang('en')}
                className={`px-2 py-1 text-xs font-medium rounded transition-colors ${
                  lang === 'en' ? 'bg-[#4A1525] text-white' : 'text-[#6B5E62]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => handleToggleLang('si')}
                className={`px-2 py-1 text-xs font-medium rounded transition-colors ${
                  lang === 'si' ? 'bg-[#4A1525] text-white' : 'text-[#6B5E62]'
                }`}
              >
                සිං
              </button>
            </div>

            {authUser ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1E1618] bg-white border border-[#D8CFC7] hover:border-[#4A1525] rounded-lg transition-colors whitespace-nowrap"
                title={authUser.email ?? undefined}
              >
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {profile?.fullName || authUser.displayName || 'Account'}
                </span>
                <LogOut className="w-3.5 h-3.5" />
              </button>
            ) : (
              <GoogleSignInButton
                label={lang === 'si' ? 'පිවිසෙන්න' : 'Sign in'}
                busy={signingIn}
                onClick={handleSignIn}
              />
            )}
          </div>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 pb-24 lg:pb-12 space-y-8 no-print">
        {toast && (
          <div
            className={`fixed top-20 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-sm font-medium border ${
              toast.kind === 'error'
                ? 'bg-red-50 text-red-900 border-red-200'
                : 'bg-[#4A1525] text-white border-[#C59B5F]'
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* Onboarding Profile Completion Bar */}
        {needsOnboarding && authUser && profile && (
          <div className="bg-white border border-[#C59B5F] rounded-xl p-5 space-y-3">
            <div>
              <h3 className="text-lg font-semibold text-[#1E1618]">{t(lang, 'onboardingTitle')}</h3>
              <p className="text-xs text-[#6B5E62]">{t(lang, 'onboardingSubtitle')}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                value={onboardName}
                onChange={(e) => setOnboardName(e.target.value)}
                placeholder={t(lang, 'fullName')}
                className="px-3 py-2 text-sm border border-[#D8CFC7] rounded-lg"
              />
              <input
                value={onboardPhone}
                onChange={(e) => setOnboardPhone(e.target.value)}
                placeholder={t(lang, 'mobileNumber')}
                className="px-3 py-2 text-sm font-mono border border-[#D8CFC7] rounded-lg"
              />
              <input
                value={onboardAddress}
                onChange={(e) => setOnboardAddress(e.target.value)}
                placeholder={t(lang, 'address')}
                className="px-3 py-2 text-sm border border-[#D8CFC7] rounded-lg"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!onboardName.trim() || !onboardPhone.trim() || !onboardAddress.trim()) {
                    showToast('Please complete all 3 contact fields.', 'error');
                    return;
                  }
                  await updateUserProfile(authUser.uid, {
                    fullName: onboardName.trim(),
                    phone: onboardPhone.trim(),
                    address: onboardAddress.trim(),
                  });
                  const updated = await ensureUserProfile(authUser);
                  setProfile(updated);
                  showToast('Contact profile saved.');
                }}
                className="px-4 py-2 bg-[#4A1525] text-white text-sm font-medium rounded-lg"
              >
                {t(lang, 'saveProfile')}
              </button>
            </div>
          </div>
        )}

        {/* STUDIO TAB */}
        {tab === 'studio' && (
          <div className="space-y-12">
            {!showOrderBuilder && (
              <HeroSection
                lang={lang}
                onStartOrder={() => setShowOrderBuilder(true)}
                onBrowseCatalog={() => setTab('catalog')}
              />
            )}

            <section id="order-studio" className="space-y-4">
              {showOrderBuilder && (
                <div className="flex items-center justify-between">
                  <h2 className="text-3xl font-semibold text-[#1E1618]">
                    {lang === 'si' ? 'නව ඇණවුම' : 'Custom Order Studio'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowOrderBuilder(false)}
                    className="text-xs text-[#6B5E62] hover:text-[#4A1525]"
                  >
                    Show overview
                  </button>
                </div>
              )}

              <OrderStudioView
                key={`${preGarment ?? ''}-${preFabricId ?? ''}-${preDesignId ?? ''}-${preNotes.slice(0, 12)}`}
                lang={lang}
                profile={profile}
                fabrics={fabrics}
                designs={designs}
                savedMeasurements={measurements}
                preselectedGarment={preGarment}
                preselectedFabricId={preFabricId}
                preselectedDesignId={preDesignId}
                preselectedNotes={preNotes}
                isSignedIn={Boolean(authUser)}
                onRequireSignIn={handleSignIn}
                onOpenAiAnalyzer={() => setTab('assistant')}
                busy={busyAction}
                onSubmitOrder={async (payload) => {
                  if (!authUser || !profile) return;
                  setBusyAction(true);
                  try {
                    const created = await createOrderRecord({
                      customerId: authUser.uid,
                      customerEmail: authUser.email || '',
                      data: payload,
                    });
                    if (payload.customerPhone !== profile.phone || payload.customerAddress !== profile.address) {
                      await updateUserProfile(authUser.uid, {
                        fullName: payload.customerName,
                        phone: payload.customerPhone,
                        address: payload.customerAddress,
                      });
                    }
                    await refreshWorkspace(authUser, profile);
                    setTab('orders');
                    showToast(`Order ${created.orderCode} submitted! Admin will quote shortly.`);
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Failed to create order.', 'error');
                  } finally {
                    setBusyAction(false);
                  }
                }}
              />
            </section>
          </div>
        )}

        {/* ORDERS TAB */}
        {tab === 'orders' &&
          (!authUser ? (
            <div className="bg-white border border-[#E6DDD4] rounded-xl p-12 text-center space-y-5">
              <img src={BRAND.logoPath} alt={BRAND.nameEn} className="w-20 h-20 object-contain mx-auto rounded-lg" />
              <h2 className="text-3xl font-semibold text-[#1E1618]">
                {lang === 'si' ? 'ඔබේ ඇණවුම් බැලීමට පිවිසෙන්න' : 'Sign in to Track Your Orders'}
              </h2>
              <p className="text-sm text-[#6B5E62] max-w-md mx-auto">
                {lang === 'si'
                  ? 'මිල ගණන් අනුමත කිරීම, රිසිට්පත් උඩුගත කිරීම සහ මැහුම් තත්ත්වය නිරීක්ෂණය කිරීම සඳහා පිවිසෙන්න.'
                  : 'View live tailoring progress, approve itemized LKR quotes, upload bank slips, and message our studio.'}
              </p>
              <GoogleSignInButton label={t(lang, 'signIn')} busy={signingIn} onClick={handleSignIn} />
            </div>
          ) : loadingWorkspace ? (
            <div className="bg-white border border-[#E6DDD4] rounded-xl p-12 text-center text-sm text-[#6B5E62]">
              {t(lang, 'loading')}
            </div>
          ) : (
            <OrdersTrackerView
              lang={lang}
              orders={orders}
              payments={payments}
              messagesByOrder={messagesByOrder}
              onStartOrder={() => {
                setTab('studio');
                setShowOrderBuilder(true);
              }}
              onPrintInvoice={(order) => setPrintPayload({ kind: 'invoice', order })}
              onConfirmQuote={async (order) => {
                await confirmOrderQuoteByCustomer(order);
                if (authUser && profile) await refreshWorkspace(authUser, profile);
                showToast(`Order ${order.orderCode} confirmed!`);
              }}
              onRequestRevision={async (order, note) => {
                if (!profile) return;
                await postOrderMessage({
                  order,
                  sender: profile,
                  body: `[Revision Requested] ${note}`,
                });
                if (authUser) await refreshWorkspace(authUser, profile);
                showToast('Revision request sent to Sugandhi Tailors.');
              }}
              onUploadSlip={async ({ order, amount, referenceCode, proofUrl }) => {
                if (!authUser || !profile) return;
                await submitPaymentSlip({
                  order,
                  customerId: authUser.uid,
                  customerName: profile.fullName,
                  amount,
                  referenceCode,
                  proofUrl,
                });
                await refreshWorkspace(authUser, profile);
                showToast('Payment slip submitted for review.');
              }}
              onSendMessage={async (order, body) => {
                if (!profile || !authUser) return;
                await postOrderMessage({ order, sender: profile, body });
                await refreshWorkspace(authUser, profile);
              }}
            />
          ))}

        {/* MEASUREMENTS VAULT TAB */}
        {tab === 'measurements' && (
          <div className="space-y-6">
            <div className="bg-white border border-[#E6DDD4] rounded-xl p-6">
              <MeasurementForm
                key={editingMeas?.id ?? measTemplate}
                lang={lang}
                templateType={editingMeas?.templateType ?? measTemplate}
                initialLabel={editingMeas?.label}
                initialUnit={editingMeas?.unit ?? 'inch'}
                initialValues={editingMeas?.values}
                initialNotes={editingMeas?.notes}
                allowTemplateSwitch={!editingMeas}
                onTemplateChange={setMeasTemplate}
                busy={busyAction}
                onPrint={(payload) =>
                  setPrintPayload({
                    kind: 'job_sheet',
                    customerName: profile?.fullName || 'Guest Customer',
                    customerPhone: profile?.phone,
                    ...payload,
                  })
                }
                onSubmit={async (payload) => {
                  if (!authUser || !profile) {
                    await handleSignIn();
                    return;
                  }
                  setBusyAction(true);
                  try {
                    await saveMeasurementRecord({
                      actorId: authUser.uid,
                      customerId: editingMeas?.customerId ?? authUser.uid,
                      customerName: editingMeas?.customerName ?? profile.fullName,
                      existingId: editingMeas?.id,
                      ...payload,
                    });
                    setEditingMeas(null);
                    await refreshWorkspace(authUser, profile);
                    showToast(
                      lang === 'si' ? 'මිණුම් අනුවාදය සුරකින ලදී!' : 'Measurement sheet saved to vault.',
                    );
                  } finally {
                    setBusyAction(false);
                  }
                }}
              />
            </div>

            {measurements.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {measurements.map((m) => (
                  <MeasurementVaultCard
                    key={m.id}
                    lang={lang}
                    record={m}
                    history={historyByMeasurement[m.id] ?? []}
                    onEdit={(rec) => setEditingMeas(rec)}
                    onPrint={(rec, unit) =>
                      setPrintPayload({
                        kind: 'job_sheet',
                        customerName: rec.customerName || profile?.fullName || 'Customer',
                        templateType: rec.templateType,
                        label: rec.label,
                        unit,
                        values: rec.values,
                        notes: rec.notes,
                      })
                    }
                    onSelectForOrder={(rec) => {
                      setPreGarment(rec.templateType === 'saree_jacket' ? 'saree_jacket' : 'frock');
                      setShowOrderBuilder(true);
                      setTab('studio');
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* CATALOG TAB */}
        {tab === 'catalog' && (
          <CatalogView
            lang={lang}
            designs={designs}
            fabrics={fabrics}
            onPickDesign={(d) => {
              setPreGarment(d.garmentType);
              setPreDesignId(d.id);
              setShowOrderBuilder(true);
              setTab('studio');
            }}
            onPickFabric={(f) => {
              setPreFabricId(f.id);
              setShowOrderBuilder(true);
              setTab('studio');
            }}
          />
        )}

        {/* AI ASSISTANT TAB */}
        {tab === 'assistant' && (
          <AiStudioView
            lang={lang}
            contextSummary={aiContextSummary}
            onApplyNotesToOrder={(notes) => {
              setPreNotes(notes);
              setShowOrderBuilder(true);
              setTab('studio');
              showToast('AI analysis added to your Order Studio notes.');
            }}
          />
        )}

        {/* ADMIN STUDIO TAB */}
        {tab === 'admin' && isAdmin && profile && authUser && (
          <AdminStudioView
            lang={lang}
            orders={orders}
            profiles={profiles}
            fabrics={fabrics}
            designs={designs}
            measurements={measurements}
            historyByMeasurement={historyByMeasurement}
            payments={payments}
            notifications={notifications}
            fittings={fittings}
            auditLogs={auditLogs}
            gmailConnected={Boolean(gmailToken || getGmailAccessToken())}
            onCreateWalkInOrder={() => {
              setShowOrderBuilder(true);
              setTab('studio');
            }}
            onUpdateOrderQuote={async (order, quotedPrice, discount, reason) => {
              await updateOrderQuote({ actor: profile, order, quotedPrice, discountAmount: discount, reason });
              await refreshWorkspace(authUser, profile);
              showToast(`Quote updated for ${order.orderCode}.`);
            }}
            onUpdateOrderMeta={async (order, patch) => {
              await updateOrderFields({ actor: profile, order, patch });
              await refreshWorkspace(authUser, profile);
              showToast(
                patch.status === 'completed'
                  ? `Order ${order.orderCode} completed! Completion message queued.`
                  : `Order ${order.orderCode} updated.`,
              );
            }}
            onReviewPayment={async (payment, approve, reason) => {
              const order = orders.find((o) => o.id === payment.orderId);
              if (!order) return;
              await reviewPaymentProof({ actor: profile, payment, order, approve, rejectionReason: reason });
              await refreshWorkspace(authUser, profile);
              showToast(`Payment ${approve ? 'approved' : 'rejected'}.`);
            }}
            onRecordPhysicalPayment={async (order, amount, method) => {
              await recordPhysicalPayment({ actor: profile, order, amount, method });
              await refreshWorkspace(authUser, profile);
              showToast(`Logged ${method} payment of LKR ${amount}.`);
            }}
            onSaveFabric={async (fab) => {
              await addFabricItem(fab);
              await loadCatalog();
              showToast('Fabric added.');
            }}
            onUpdateFabricStock={async (fab, meters) => {
              await updateFabricStock(fab, meters);
              await loadCatalog();
            }}
            onDeleteFabric={async (fab) => {
              await deleteFabricItem(fab.id);
              await loadCatalog();
            }}
            onSaveDesign={async (des) => {
              await addDesignItem(des);
              await loadCatalog();
              showToast('Design added.');
            }}
            onToggleDesign={async (des) => {
              await toggleDesignVisibility(des);
              await loadCatalog();
            }}
            onDeleteDesign={async (des) => {
              await deleteDesignItem(des.id);
              await loadCatalog();
            }}
            onSeedSampleCatalog={async () => {
              await seedStarterCatalog();
              await loadCatalog();
              showToast('Starter Sri Lankan fabrics and designs loaded!');
            }}
            onSaveMeasurement={async (payload) => {
              await saveMeasurementRecord({ actorId: authUser.uid, ...payload });
              await refreshWorkspace(authUser, profile);
              showToast('Customer measurement saved.');
            }}
            onUpdateCustomerProfile={async (cust, patch) => {
              await updateUserProfile(cust.id, patch);
              await refreshWorkspace(authUser, profile);
              showToast('Customer notes updated.');
            }}
            onRequestSendGmail={(log) => setPendingGmailLog(log)}
            onRetryNotification={async (log) => {
              await updateNotificationStatus(log.id, 'queued');
              await refreshWorkspace(authUser, profile);
            }}
            onAddFitting={async (payload) => {
              await createFittingAppointment(payload);
              await refreshWorkspace(authUser, profile);
              showToast('Fitting appointment scheduled.');
            }}
            onPrintJobSheet={(rec, unit) =>
              setPrintPayload({
                kind: 'job_sheet',
                customerName: rec.customerName || 'Customer',
                templateType: rec.templateType,
                label: rec.label,
                unit,
                values: rec.values,
                notes: rec.notes,
              })
            }
            onPrintInvoice={(order) => setPrintPayload({ kind: 'invoice', order })}
            onPrintTag={(order) => setPrintPayload({ kind: 'tag', order })}
          />
        )}
      </main>

      {/* Subtle Footer */}
      <footer className="border-t border-[#E6DDD4] bg-white/70 py-8 px-4 sm:px-6 mb-16 lg:mb-0 no-print">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B5E62]">
          <div className="flex items-center gap-3">
            <img src={BRAND.logoPath} alt={BRAND.nameEn} className="w-8 h-8 object-contain rounded" />
            <div>
              <div className="font-semibold text-[#1E1618]">
                {BRAND.nameEn} · {BRAND.nameSi}
              </div>
              <div>{t(lang, 'tagline')}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <a href={`mailto:${BRAND.email}`} className="inline-flex items-center gap-1 hover:text-[#4A1525]">
              <Mail className="w-3.5 h-3.5" />
              {BRAND.email}
            </a>
            {BRAND.phones.map((p) => (
              <a
                key={p}
                href={buildWhatsAppUrl(p, 'Hello Sugandhi Tailors!')}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono hover:text-[#4A1525]"
              >
                {p === BRAND.phones[0] ? <MessageCircle className="w-3.5 h-3.5" /> : <Phone className="w-3.5 h-3.5" />}
                {p}
              </a>
            ))}
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (keeps total sticky height <= 15% of viewport) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white/95 backdrop-blur-md border-t border-[#E6DDD4] grid grid-flow-col auto-cols-fr no-print">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active ? 'text-[#4A1525]' : 'text-[#6B5E62]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[68px]">{item.label}</span>
            </button>
          );
        })}
        {isAdmin && (
          <button
            type="button"
            onClick={() => setTab('admin')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              tab === 'admin' ? 'text-[#4A1525]' : 'text-[#6B5E62]'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Admin</span>
          </button>
        )}
      </nav>

      {/* Print Modal (Job Sheet / Invoice / QR Tag) */}
      <PrintSheetModal
        lang={lang}
        payload={printPayload}
        onClose={() => setPrintPayload(null)}
      />

      {/* Explicit Gmail Send Confirmation Dialog */}
      <ConfirmModal
        open={Boolean(pendingGmailLog)}
        title="Send order completion email via Gmail?"
        description={
          pendingGmailLog
            ? `This will send a bilingual completion email to ${pendingGmailLog.recipient} from your connected Gmail account for order ${pendingGmailLog.orderCode}.`
            : ''
        }
        details={pendingGmailLog?.message}
        confirmLabel="Confirm & Send Email"
        cancelLabel={t(lang, 'cancel')}
        busy={sendingGmail}
        onConfirm={handleConfirmSendGmail}
        onCancel={() => setPendingGmailLog(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SugandhiApp />
    </ErrorBoundary>
  );
}
