import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  Globe,
  History,
  Mail,
  Monitor,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import {useAuth} from '../../contexts/AuthContext';
import {useStore} from '../../contexts/StoreContext';
import {
  BROADCAST_PRESETS,
  DEFAULT_BRAND_WEBSITE_URL,
  DEFAULT_CTA_TEXT,
  generateBroadcastEmailHtml,
} from '../../lib/broadcastTemplate';
import type {BroadcastHistoryEntry, BroadcastSeverity} from '../../types';

function createBroadcastId(): string {
  return `bc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function formatDateTime(ms?: number): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return '—';
  try {
    return new Date(ms).toLocaleString('en-GB', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function BroadcastNoticePanel() {
  const {adminFetch} = useAuth();
  const {activeNotice} = useStore();

  const initialPreset = BROADCAST_PRESETS[0].fields;

  const [broadcastId, setBroadcastId] = useState<string>(() => createBroadcastId());
  const [subject, setSubject] = useState<string>(initialPreset.subject);
  const [severity, setSeverity] = useState<BroadcastSeverity>(initialPreset.severity);
  const [subHeading, setSubHeading] = useState<string>(initialPreset.subHeading);
  const [banglaMessage, setBanglaMessage] = useState<string>(initialPreset.banglaMessage);
  const [englishMessage, setEnglishMessage] = useState<string>(initialPreset.englishMessage);
  const [currentStatus, setCurrentStatus] = useState<string>(initialPreset.currentStatus);
  const [resumeTime, setResumeTime] = useState<string>(initialPreset.resumeTime);
  const [ctaText, setCtaText] = useState<string>(initialPreset.ctaText || DEFAULT_CTA_TEXT);
  const [websiteUrl, setWebsiteUrl] = useState<string>(
    initialPreset.websiteUrl || DEFAULT_BRAND_WEBSITE_URL,
  );
  const [sendEmail, setSendEmail] = useState<boolean>(true);
  const [publishToWebsite, setPublishToWebsite] = useState<boolean>(true);

  const [activePresetId, setActivePresetId] = useState<string>(BROADCAST_PRESETS[0].id);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [previewCustomerName, setPreviewCustomerName] = useState<string>('রাহিম আহমেদ');
  const [previewKey, setPreviewKey] = useState<number>(0);

  const [eligibleCount, setEligibleCount] = useState<number | null>(null);
  const [mailReady, setMailReady] = useState<boolean>(false);
  const [mailTransport, setMailTransport] = useState<string>('smtp');
  const [history, setHistory] = useState<BroadcastHistoryEntry[]>([]);
  const [loadingMeta, setLoadingMeta] = useState<boolean>(false);

  const [sendingTest, setSendingTest] = useState<boolean>(false);
  const [publishing, setPublishing] = useState<boolean>(false);
  const [deactivating, setDeactivating] = useState<boolean>(false);
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);

  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const loadBroadcastMeta = useCallback(async () => {
    setLoadingMeta(true);
    try {
      const [countRes, histRes] = await Promise.all([
        adminFetch('/api/admin/broadcast/eligible-count'),
        adminFetch('/api/admin/broadcast/history'),
      ]);
      if (countRes.ok) {
        const countData = (await countRes.json()) as {
          eligibleCount?: number;
          mailReady?: boolean;
          mailTransport?: string;
        };
        setEligibleCount(
          typeof countData.eligibleCount === 'number' ? countData.eligibleCount : 0,
        );
        setMailReady(Boolean(countData.mailReady));
        setMailTransport(String(countData.mailTransport || 'smtp'));
      }
      if (histRes.ok) {
        const histData = (await histRes.json()) as {history?: BroadcastHistoryEntry[]};
        setHistory(Array.isArray(histData.history) ? histData.history : []);
      }
    } catch {
      // Non-fatal initial load error
    } finally {
      setLoadingMeta(false);
    }
  }, [adminFetch]);

  useEffect(() => {
    void loadBroadcastMeta();
  }, [loadBroadcastMeta]);

  const previewHtml = useMemo(
    () =>
      generateBroadcastEmailHtml({
        customerName: previewCustomerName,
        subject,
        severity,
        subHeading,
        banglaMessage,
        englishMessage,
        currentStatus,
        resumeTime,
        ctaText,
        websiteUrl,
      }),
    [
      previewCustomerName,
      subject,
      severity,
      subHeading,
      banglaMessage,
      englishMessage,
      currentStatus,
      resumeTime,
      ctaText,
      websiteUrl,
    ],
  );

  const applyPreset = (presetId: string) => {
    const preset = BROADCAST_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setSubject(preset.fields.subject);
    setSeverity(preset.fields.severity);
    setSubHeading(preset.fields.subHeading);
    setBanglaMessage(preset.fields.banglaMessage);
    setEnglishMessage(preset.fields.englishMessage);
    setCurrentStatus(preset.fields.currentStatus);
    setResumeTime(preset.fields.resumeTime);
    setCtaText(preset.fields.ctaText || DEFAULT_CTA_TEXT);
    setWebsiteUrl(preset.fields.websiteUrl || DEFAULT_BRAND_WEBSITE_URL);
    setBroadcastId(createBroadcastId());
    setStatusMessage(`Loaded "${preset.label}" template. Review and edit before sending.`);
    setErrorMessage('');
  };

  const handleResetPreview = () => {
    setPreviewMode('desktop');
    setPreviewCustomerName('রাহিম আহমেদ');
    setPreviewKey((k) => k + 1);
  };

  const handleSendTest = async () => {
    setErrorMessage('');
    setStatusMessage('');
    if (!subject.trim() || !banglaMessage.trim()) {
      setErrorMessage('Notice Subject এবং Bangla Message অবশ্যই পূরণ করতে হবে।');
      return;
    }
    setSendingTest(true);
    try {
      const res = await adminFetch('/api/admin/broadcast/test', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          broadcastId,
          subject,
          severity,
          subHeading,
          banglaMessage,
          englishMessage,
          currentStatus,
          resumeTime,
          ctaText,
          websiteUrl,
          sendEmail: true,
          publishToWebsite: false,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        statusMessage?: string;
        error?: string;
      };
      if (!res.ok) {
        setErrorMessage(json.error || 'Failed to send test email.');
      } else {
        setStatusMessage(json.statusMessage || 'Test email sent to admin.');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to send test email.');
    } finally {
      setSendingTest(false);
    }
  };

  const handleOpenPublishConfirm = async () => {
    setErrorMessage('');
    setStatusMessage('');
    if (!sendEmail && !publishToWebsite) {
      setErrorMessage('অন্তত একটি ডেলিভারি অপশন (Email অথবা Website Notice) সিলেক্ট করুন।');
      return;
    }
    if (!subject.trim() || !banglaMessage.trim()) {
      setErrorMessage('Notice Subject এবং Bangla Message অবশ্যই পূরণ করতে হবে।');
      return;
    }
    if (sendEmail) {
      try {
        const res = await adminFetch('/api/admin/broadcast/eligible-count');
        if (res.ok) {
          const data = (await res.json()) as {
            eligibleCount?: number;
            mailReady?: boolean;
            mailTransport?: string;
          };
          if (typeof data.eligibleCount === 'number') setEligibleCount(data.eligibleCount);
          setMailReady(Boolean(data.mailReady));
          setMailTransport(String(data.mailTransport || 'smtp'));
        }
      } catch {
        // Keep cached count
      }
    }
    setConfirmOpen(true);
  };

  const handleConfirmPublish = async () => {
    if (publishing) return;
    setPublishing(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const res = await adminFetch('/api/admin/broadcast/publish', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          broadcastId,
          subject,
          severity,
          subHeading,
          banglaMessage,
          englishMessage,
          currentStatus,
          resumeTime,
          ctaText,
          websiteUrl,
          sendEmail,
          publishToWebsite,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        status?: string;
        totalRecipients?: number;
        submittedCount?: number;
        failedCount?: number;
        websitePublished?: boolean;
      };
      if (!res.ok) {
        setErrorMessage(json.error || 'Broadcast publish failed.');
        setConfirmOpen(false);
        return;
      }

      const parts: string[] = [];
      if (json.websitePublished) {
        parts.push('Live Website Notice published');
      }
      if (sendEmail) {
        parts.push(
          `Email broadcast ${json.status || 'completed'}: ${json.submittedCount ?? 0}/${json.totalRecipients ?? 0} sent (${json.failedCount ?? 0} failed)`,
        );
      }
      setStatusMessage(parts.join(' • ') || 'Broadcast published successfully.');
      setBroadcastId(createBroadcastId());
      setConfirmOpen(false);
      await loadBroadcastMeta();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Broadcast publish failed.');
      setConfirmOpen(false);
    } finally {
      setPublishing(false);
    }
  };

  const handleDeactivateWebsiteNotice = async () => {
    if (deactivating) return;
    setDeactivating(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const res = await adminFetch('/api/admin/broadcast/deactivate', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
      });
      const json = (await res.json().catch(() => ({}))) as {error?: string};
      if (!res.ok) {
        setErrorMessage(json.error || 'Failed to hide website notice.');
      } else {
        setStatusMessage('Live website announcement banner has been deactivated & hidden.');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to hide website notice.');
    } finally {
      setDeactivating(false);
    }
  };

  const severityBadgeClass = (sev: BroadcastSeverity) => {
    if (sev === 'Critical') {
      return 'bg-red-100 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-900';
    }
    if (sev === 'Warning') {
      return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900';
    }
    return 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-900';
  };

  const historyStatusClass = (status: BroadcastHistoryEntry['status']) => {
    if (status === 'completed' || status === 'website_only') {
      return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300';
    }
    if (status === 'partial' || status === 'sending') {
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
    }
    return 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300';
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
        {/* Header & Live Status Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold font-display flex items-center gap-2">
                <Mail className="w-4 h-4 text-blue-600" /> Dual-Publish Broadcast Email &amp; Live Website Notice
              </h2>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                  mailReady
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900'
                    : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900'
                }`}>
                {mailReady
                  ? mailTransport === 'brevo'
                    ? 'Brevo REST API Ready'
                    : 'SMTP Ready'
                  : 'Mail Transport Incomplete'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Send corporate HTML emails via Brevo REST API and/or sync real-time bilingual announcements directly below the storefront navbar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeNotice?.isActive ? (
              <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  LIVE ON SITE: {activeNotice.title}
                </span>
                <button
                  type="button"
                  disabled={deactivating}
                  onClick={() => void handleDeactivateWebsiteNotice()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-[11px] font-bold cursor-pointer">
                  <EyeOff className="w-3 h-3" />
                  {deactivating ? 'Hiding...' : 'Deactivate / Hide Website Notice'}
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold">
                <Globe className="w-3.5 h-3.5" /> Website Notice: Inactive
              </span>
            )}
          </div>
        </div>

        {/* 4 Quick Presets */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" /> Quick Announcement Presets (Auto-Fill Only)
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              ID: {broadcastId} • Eligible Customers:{' '}
              <strong className="text-slate-900 dark:text-slate-100 tabular-nums">
                {eligibleCount !== null ? eligibleCount : '...'}
              </strong>
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {BROADCAST_PRESETS.map((preset) => {
              const selected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.id)}
                  className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-blue-50 border-blue-500 text-blue-900 dark:bg-blue-950/40 dark:border-blue-500 dark:text-blue-200'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-800 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-200'
                  }`}>
                  <span className="block text-xs font-bold truncate">{preset.label}</span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {preset.banglaLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dual-Publish Delivery Checkboxes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <label className="flex items-start gap-2.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <span className="block font-bold text-slate-900 dark:text-slate-100">
                Send HTML Email to Eligible Customers (via Brevo API)
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Sends personalized corporate emails in throttled batches ({eligibleCount ?? 0} verified/deduplicated recipients).
              </span>
            </span>
          </label>
          <label className="flex items-start gap-2.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={publishToWebsite}
              onChange={(e) => setPublishToWebsite(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <span className="block font-bold text-slate-900 dark:text-slate-100">
                Show Live Notice on Website Announcement Section (ওয়েবসাইটের বিজ্ঞপ্তিতে দেখান)
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Displays severity-coded alert banner immediately below navbar with full Bangla/English details modal.
              </span>
            </span>
          </label>
        </div>

        {/* Editor + Live Preview Split */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Form Fields */}
          <div className="xl:col-span-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Notice Subject *</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="⚠️ গুরুত্বপূর্ণ সার্ভিস নোটিশ — Munaftopup"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Notice Severity *</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as BroadcastSeverity)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="Informational">Informational (Blue)</option>
                  <option value="Warning">Warning (Amber)</option>
                  <option value="Critical">Critical (Red)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Bangla Subheading</label>
              <input
                type="text"
                value={subHeading}
                onChange={(e) => setSubHeading(e.target.value)}
                placeholder="সার্ভার আপগ্রেড / পেমেন্ট গেটওয়ে সংক্রান্ত জরুরি ঘোষণা"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Bangla Announcement Message *</label>
              <textarea
                rows={5}
                value={banglaMessage}
                onChange={(e) => setBanglaMessage(e.target.value)}
                placeholder="সম্মানিত গ্রাহকদের জন্য মূল বাংলা বার্তা লিখুন..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">English Translation / Summary</label>
              <textarea
                rows={4}
                value={englishMessage}
                onChange={(e) => setEnglishMessage(e.target.value)}
                placeholder="Optional concise English notice shown below the divider..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Current Service Status</label>
                <input
                  type="text"
                  value={currentStatus}
                  onChange={(e) => setCurrentStatus(e.target.value)}
                  placeholder="যেমন: পেমেন্ট গেটওয়ে সাময়িক ধীরগতিতে চলছে"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Expected Resume Date/Time</label>
                <input
                  type="text"
                  value={resumeTime}
                  onChange={(e) => setResumeTime(e.target.value)}
                  placeholder="যেমন: আজ রাত ১১:৩০ টা (সম্ভাব্য)"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">CTA Button Text</label>
                <input
                  type="text"
                  value={ctaText}
                  onChange={(e) => setCtaText(e.target.value)}
                  placeholder={DEFAULT_CTA_TEXT}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Website URL</label>
                <input
                  type="url"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder={DEFAULT_BRAND_WEBSITE_URL}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            {errorMessage && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-300 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {statusMessage && (
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{statusMessage}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                disabled={sendingTest || publishing}
                onClick={() => void handleSendTest()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer">
                <Mail className="w-3.5 h-3.5" />
                {sendingTest ? 'Sending Test...' : 'Send Test to Admin'}
              </button>
              <button
                type="button"
                disabled={publishing || sendingTest || (!sendEmail && !publishToWebsite)}
                onClick={() => void handleOpenPublishConfirm()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer">
                <Send className="w-3.5 h-3.5" />
                {publishing ? 'Publishing...' : 'Publish / Send to All Customers'}
              </button>
            </div>
          </div>

          {/* Live Sandboxed Preview */}
          <div className="xl:col-span-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Live Corporate Email Preview (Sandboxed)
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={previewCustomerName}
                  onChange={(e) => setPreviewCustomerName(e.target.value)}
                  placeholder="Sample customer name"
                  aria-label="Sample customer name for email preview"
                  className="w-36 px-2.5 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-950">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('desktop')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      previewMode === 'desktop'
                        ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}>
                    <Monitor className="w-3.5 h-3.5" /> Desktop
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('mobile')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      previewMode === 'mobile'
                        ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}>
                    <Smartphone className="w-3.5 h-3.5" /> Mobile
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleResetPreview}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Preview
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-3 overflow-x-auto">
              <div
                className={
                  previewMode === 'mobile'
                    ? 'w-[375px] mx-auto transition-all duration-200'
                    : 'w-full transition-all duration-200'
                }>
                <iframe
                  key={previewKey}
                  title="Broadcast Email Live Preview"
                  sandbox=""
                  srcDoc={previewHtml}
                  className="w-full h-[640px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Broadcast History Log Table */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold font-display flex items-center gap-2">
              <History className="w-4 h-4 text-blue-600" /> Broadcast History Log
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Audit trail of sent email campaigns and live website announcements (latest 50 broadcasts).
            </p>
          </div>
          <button
            type="button"
            disabled={loadingMeta}
            onClick={() => void loadBroadcastMeta()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50">
            <RefreshCw className={`w-3.5 h-3.5 ${loadingMeta ? 'animate-spin' : ''}`} />
            Refresh Log
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4 font-semibold">Subject / Broadcast ID</th>
                <th className="py-2.5 pr-4 font-semibold">Severity</th>
                <th className="py-2.5 pr-4 font-semibold">Channels</th>
                <th className="py-2.5 pr-4 font-semibold">Recipients (Total / Sent / Failed)</th>
                <th className="py-2.5 pr-4 font-semibold">Status</th>
                <th className="py-2.5 pr-4 font-semibold">Timestamps</th>
                <th className="py-2.5 font-semibold">Error Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No broadcast history recorded yet.
                  </td>
                </tr>
              ) : (
                history.map((entry) => (
                  <tr key={entry.broadcastId} className="align-top">
                    <td className="py-3 pr-4">
                      <p className="font-bold text-slate-900 dark:text-slate-100 max-w-xs">
                        {entry.subject || 'Untitled Broadcast'}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                        {entry.broadcastId}
                      </p>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold ${severityBadgeClass(
                          entry.severity,
                        )}`}>
                        {entry.severity}
                      </span>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <div className="space-y-1">
                        {entry.sendEmail && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold mr-1">
                            <Mail className="w-3 h-3 text-blue-600" /> Email
                          </span>
                        )}
                        {entry.publishToWebsite && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold">
                            <Globe className="w-3 h-3 text-emerald-600" /> Website
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap tabular-nums">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {entry.totalRecipients}
                      </span>{' '}
                      /{' '}
                      <span className="font-semibold text-emerald-600">
                        {entry.submittedCount}
                      </span>{' '}
                      /{' '}
                      <span className="font-semibold text-red-600">{entry.failedCount}</span>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-bold uppercase ${historyStatusClass(
                          entry.status,
                        )}`}>
                        {entry.status}
                      </span>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap text-[11px] text-slate-600 dark:text-slate-400">
                      <div>Start: {formatDateTime(entry.createdAtMs)}</div>
                      <div>Done: {formatDateTime(entry.completedAtMs)}</div>
                    </td>
                    <td className="py-3 text-[11px] text-slate-600 dark:text-slate-400 max-w-xs break-words">
                      {entry.errorSummary || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                Confirm Broadcast Publish
              </div>
              <button
                type="button"
                disabled={publishing}
                onClick={() => setConfirmOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Please verify the broadcast details before publishing live. Duplicate submissions for{' '}
                <code className="font-mono font-semibold">{broadcastId}</code> are automatically locked.
              </p>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Subject:</span>
                  <span className="font-bold text-right text-slate-900 dark:text-slate-100">
                    {subject}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Severity:</span>
                  <span className="font-bold">{severity}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Delivery Channels:</span>
                  <span className="font-bold text-right">
                    {[
                      sendEmail ? 'HTML Email Broadcast' : null,
                      publishToWebsite ? 'Live Website Announcement' : null,
                    ]
                      .filter(Boolean)
                      .join(' + ')}
                  </span>
                </div>
                {sendEmail && (
                  <div className="flex justify-between gap-3 pt-1 border-t border-slate-200 dark:border-slate-800">
                    <span className="text-slate-500">Eligible Customer Recipients:</span>
                    <span className="font-extrabold text-blue-600 tabular-nums">
                      {eligibleCount ?? 0} Customers ({mailTransport.toUpperCase()})
                    </span>
                  </div>
                )}
              </div>
              {sendEmail && !mailReady && (
                <p className="text-red-600 font-semibold">
                  Warning: Mail transport is incomplete. Sending email may fail unless Brevo or SMTP credentials are configured.
                </p>
              )}
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => setConfirmOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold cursor-pointer">
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => void handleConfirmPublish()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold cursor-pointer">
                  <Send className="w-3.5 h-3.5" />
                  {publishing ? 'Sending Broadcast...' : 'Confirm & Publish'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
