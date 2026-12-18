import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  FileText,
  ImagePlus,
  Lightbulb,
  Mail,
  MessageSquare,
  Send,
  Share2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';

export type LegalTab = 'about' | 'privacy' | 'terms' | 'contact';

export type LegalInquiryType = 'Suggestion' | 'Feedback' | 'Report a Problem';

interface AttachedScreenshot {
  id: string;
  file: File;
  previewUrl: string;
}

interface LegalInfoModalProps {
  activeTab: LegalTab | null;
  initialInquiryType?: LegalInquiryType;
  onChangeTab: (tab: LegalTab) => void;
  onClose: () => void;
}

const CONTACT_EMAIL =
  (import.meta.env.VITE_CONTACT_EMAIL as string | undefined)?.trim() ||
  'princeorviel@gmail.com';

const LEGAL_TABS: { id: Exclude<LegalTab, 'contact'>; label: string; icon: React.ReactNode }[] = [
  { id: 'privacy', label: 'Privacy Policy', icon: <ShieldCheck className="h-3.5 w-3.5" /> },
  { id: 'terms', label: 'Terms of Use', icon: <FileText className="h-3.5 w-3.5" /> },
  { id: 'about', label: 'About App', icon: <BookOpen className="h-3.5 w-3.5" /> },
];

const INQUIRY_OPTIONS: {
  id: LegalInquiryType;
  shortLabel: string;
  placeholder: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'Suggestion',
    shortLabel: 'Suggestion',
    placeholder: 'Describe a feature or improvement you would like us to add...',
    icon: <Lightbulb className="h-3.5 w-3.5" />,
  },
  {
    id: 'Feedback',
    shortLabel: 'Feedback',
    placeholder: 'Share your experience — what works great or what can be better?',
    icon: <MessageSquare className="h-3.5 w-3.5" />,
  },
  {
    id: 'Report a Problem',
    shortLabel: 'Report Problem',
    placeholder:
      'Explain what went wrong, which screen it happened on, and attach a screenshot below...',
    icon: <AlertCircle className="h-3.5 w-3.5" />,
  },
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const LegalInfoModal: React.FC<LegalInfoModalProps> = ({
  activeTab,
  initialInquiryType,
  onChangeTab,
  onClose,
}) => {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [inquiryType, setInquiryType] = useState<LegalInquiryType>(
    initialInquiryType || 'Suggestion'
  );
  const [messageText, setMessageText] = useState('');
  const [screenshots, setScreenshots] = useState<AttachedScreenshot[]>([]);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const screenshotsRef = useRef<AttachedScreenshot[]>([]);

  screenshotsRef.current = screenshots;

  useEffect(() => {
    if (activeTab === 'contact' && initialInquiryType) {
      setInquiryType(initialInquiryType);
    }
  }, [activeTab, initialInquiryType]);

  useEffect(() => {
    if (!activeTab) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, onClose]);

  useEffect(() => {
    return () => {
      screenshotsRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, []);

  const activeInquiryMeta = useMemo(
    () =>
      INQUIRY_OPTIONS.find((item) => item.id === inquiryType) ||
      INQUIRY_OPTIONS[0],
    [inquiryType]
  );

  const formattedSubject = `[${inquiryType}] Attendance & Payroll Ledger`;

  const formattedBody = useMemo(() => {
    const bodyCore =
      messageText.trim() ||
      (inquiryType === 'Report a Problem'
        ? 'Hi Prince,\n\nI encountered an issue in the app:\n'
        : inquiryType === 'Suggestion'
          ? 'Hi Prince,\n\nI have a suggestion for the app:\n'
          : 'Hi Prince,\n\nHere is my feedback:\n');

    const lines = [bodyCore, ''];
    if (screenshots.length > 0) {
      lines.push(
        `Attached Screenshot(s): ${screenshots.map((s) => s.file.name).join(', ')}`
      );
    }
    const screenInfo =
      typeof window !== 'undefined'
        ? `${window.innerWidth}×${window.innerHeight}`
        : 'Unknown';
    lines.push(`App: Attendance & Payroll Ledger · Viewport: ${screenInfo}`);
    return lines.join('\n');
  }, [inquiryType, messageText, screenshots]);

  const mailtoHref = useMemo(
    () =>
      `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(formattedSubject)}&body=${encodeURIComponent(formattedBody)}`,
    [formattedSubject, formattedBody]
  );

  const canNativeShareFiles = useMemo(() => {
    if (typeof navigator === 'undefined' || !navigator.share) return false;
    if (screenshots.length === 0) return false;
    try {
      const files = screenshots.map((s) => s.file);
      return typeof navigator.canShare === 'function'
        ? navigator.canShare({ files })
        : false;
    } catch {
      return false;
    }
  }, [screenshots]);

  const handleAttachScreenshots = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []).filter((f) =>
      f.type.startsWith('image/')
    );
    if (selected.length === 0) return;

    setScreenshots((prev) => {
      const nextItems = selected.map((file) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      }));
      setStatusNotice(null);
      return [...prev, ...nextItems];
    });

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveScreenshot = (id: string) => {
    setScreenshots((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
    setStatusNotice(null);
  };

  const handleShareWithScreenshot = async () => {
    if (screenshots.length === 0 || !navigator.share) return;
    setShareBusy(true);
    setStatusNotice(null);
    try {
      const files = screenshots.map((s) => s.file);
      await navigator.share({
        title: formattedSubject,
        text: `To: ${CONTACT_EMAIL}\n${formattedSubject}\n\n${formattedBody}`,
        files,
      });
      setStatusNotice('Report & screenshot shared. Thank you for helping us improve.');
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      if (!isAbort) {
        setStatusNotice(
          'Your browser could not attach files directly. Tap Send via Email and attach the screenshot manually.'
        );
      }
    } finally {
      setShareBusy(false);
    }
  };

  if (!activeTab) return null;

  const isSupportView = activeTab === 'contact';

  return (
    <div
      className="fixed inset-0 z-[115] flex items-end justify-center bg-slate-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isSupportView ? 'Help and Feedback' : 'Privacy and Legal'}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-slate-50 shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />

        {/* Dedicated Header per Section */}
        <div className="flex items-center justify-between border-b border-slate-200/90 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
              {isSupportView ? 'Help & Feedback' : 'Privacy & Legal'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {isSupportView
                ? 'Suggestions, bug reports with screenshots & developer support'
                : 'Data protection policy, terms of use & product overview'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Legal Tabs ONLY inside Privacy & Legal modal (never duplicated inside Help & Feedback) */}
        {!isSupportView && (
          <div className="border-b border-slate-200/90 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
              {LEGAL_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onChangeTab(tab.id)}
                    className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {tab.icon}
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 text-sm leading-relaxed text-slate-700 sm:px-5 sm:py-5 dark:text-slate-300">
          {activeTab === 'contact' && (
            <>
              {/* Executive Developer & Direct Support Card */}
              <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-3 p-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-xs font-bold tracking-wider text-white dark:bg-white dark:text-slate-900">
                      PO
                      <span
                        aria-hidden="true"
                        className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-900"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display truncate text-[15px] font-bold text-slate-900 dark:text-white">
                        Prince Orviel
                      </div>
                      <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                        Product Developer &amp; Technical Support
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                    24–48h reply
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/50">
                  <a
                    href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Attendance & Payroll Ledger — Support Request')}`}
                    className="inline-flex min-w-0 items-center gap-2 text-xs font-semibold text-slate-800 transition-colors hover:text-sky-600 dark:text-slate-200 dark:hover:text-sky-400"
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                    <span className="truncate">{CONTACT_EMAIL}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard
                        ?.writeText(CONTACT_EMAIL)
                        .then(() => {
                          setCopiedEmail(true);
                          window.setTimeout(() => setCopiedEmail(false), 2000);
                        })
                        .catch(() => {});
                    }}
                    className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Email</span>
                      </>
                    )}
                  </button>
                </div>
              </section>

              {/* Unified Composer: Suggestion / Feedback / Report a Problem + Screenshot Upload */}
              <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                <div className="border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Send Suggestion, Feedback or Report a Problem
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Choose a topic below and optionally attach screenshots of any issue.
                  </p>
                </div>

                <div className="space-y-3.5 p-4">
                  {/* 3-Way Category Selector */}
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
                    {INQUIRY_OPTIONS.map((opt) => {
                      const active = inquiryType === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setInquiryType(opt.id);
                            setStatusNotice(null);
                          }}
                          className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11.5px] font-semibold transition-all ${
                            active
                              ? 'bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                          }`}
                        >
                          {opt.icon}
                          <span className="truncate">{opt.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Message Field */}
                  <div>
                    <label
                      htmlFor="support-message-input"
                      className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {inquiryType === 'Report a Problem'
                        ? 'Problem Details'
                        : inquiryType === 'Suggestion'
                          ? 'Your Suggestion'
                          : 'Your Feedback'}
                    </label>
                    <textarea
                      id="support-message-input"
                      rows={4}
                      value={messageText}
                      onChange={(e) => {
                        setMessageText(e.target.value);
                        if (statusNotice) setStatusNotice(null);
                      }}
                      placeholder={activeInquiryMeta.placeholder}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-white dark:focus:border-slate-500"
                    />
                  </div>

                  {/* Screenshot Upload & Preview Area */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Attach Screenshots{' '}
                        <span className="font-normal text-slate-400">
                          (Optional)
                        </span>
                      </span>
                      {screenshots.length > 0 && (
                        <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                          {screenshots.length} added
                        </span>
                      )}
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleAttachScreenshots}
                      className="hidden"
                    />

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="touch-manipulation flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/80 px-3.5 py-3 text-xs font-semibold text-slate-600 transition-colors hover:border-slate-400 hover:bg-slate-100/80 dark:border-slate-700 dark:bg-slate-950/50 dark:text-slate-300 dark:hover:border-slate-600"
                    >
                      <ImagePlus className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                      <span>
                        {screenshots.length === 0
                          ? 'Upload Screenshot from Phone / Device'
                          : 'Add More Screenshots'}
                      </span>
                    </button>

                    {screenshots.length > 0 && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {screenshots.map((shot) => (
                          <div
                            key={shot.id}
                            className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/90 p-2 dark:border-slate-800 dark:bg-slate-950/60"
                          >
                            <img
                              src={shot.previewUrl}
                              alt={shot.file.name}
                              className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                                {shot.file.name}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {formatFileSize(shot.file.size)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveScreenshot(shot.id)}
                              aria-label={`Remove ${shot.file.name}`}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Action Row */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {canNativeShareFiles && (
                      <button
                        type="button"
                        disabled={shareBusy}
                        onClick={() => void handleShareWithScreenshot()}
                        className="touch-manipulation inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
                      >
                        <Share2 className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {shareBusy ? 'Preparing...' : 'Send with Screenshot'}
                        </span>
                      </button>
                    )}

                    <a
                      href={mailtoHref}
                      onClick={() =>
                        setStatusNotice(
                          screenshots.length > 0 && !canNativeShareFiles
                            ? 'Email app opened — please attach your selected screenshot(s) before sending.'
                            : 'Email app opened — thank you for reaching out!'
                        )
                      }
                      className={`touch-manipulation inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                        canNativeShareFiles
                          ? 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                          : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900'
                      }`}
                    >
                      <Send className="h-3.5 w-3.5 shrink-0" />
                      <span>Send via Email</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        const copyPayload = `To: ${CONTACT_EMAIL}\nSubject: ${formattedSubject}\n\n${formattedBody}`;
                        void navigator.clipboard
                          ?.writeText(copyPayload)
                          .then(() => {
                            setStatusNotice('Report copied to clipboard.');
                            window.setTimeout(() => setStatusNotice(null), 2600);
                          })
                          .catch(() => {});
                      }}
                      className="touch-manipulation inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Copy className="h-3.5 w-3.5 shrink-0" />
                      <span>Copy</span>
                    </button>
                  </div>

                  {screenshots.length > 0 && !canNativeShareFiles && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Tip: When your email app opens, attach the selected screenshot(s) directly so we can diagnose the issue faster.
                    </p>
                  )}

                  {statusNotice && (
                    <p className="rounded-xl border border-emerald-200/80 bg-emerald-50/80 px-3 py-2 text-[11.5px] font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                      {statusNotice}
                    </p>
                  )}
                </div>
              </section>
            </>
          )}

          {activeTab === 'privacy' && (
            <>
              {/* Executive Privacy Overview Card */}
              <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Privacy &amp; Data Protection
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        We design Attendance &amp; Payroll Ledger to keep your workplace and
                        personal payroll records private, isolated, and under your control.
                      </p>
                    </div>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                      <ShieldCheck className="h-5 w-5" />
                    </span>
                  </div>
                  <div className="mt-3 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                    Effective December 2026 · Last reviewed December 2026
                  </div>
                </div>

                <div className="grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 bg-slate-50/70 text-center dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/40">
                  <div className="px-2 py-2.5">
                    <div className="text-[11.5px] font-bold text-slate-900 dark:text-white">
                      Device-First
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
                      Offline by default
                    </div>
                  </div>
                  <div className="px-2 py-2.5">
                    <div className="text-[11.5px] font-bold text-slate-900 dark:text-white">
                      Isolated Shops
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
                      Per-workspace access
                    </div>
                  </div>
                  <div className="px-2 py-2.5">
                    <div className="text-[11.5px] font-bold text-slate-900 dark:text-white">
                      Full Control
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
                      Delete data anytime
                    </div>
                  </div>
                </div>
              </section>

              {/* Structured Legal Sections */}
              <section className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                <div className="space-y-1.5 p-4">
                  <h4 className="font-display text-xs font-bold tracking-wide text-slate-900 uppercase dark:text-white">
                    1. Local &amp; Cloud Storage
                  </h4>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    In offline mode, attendance logs, salary calculations, and payment entries stay
                    exclusively in your device&apos;s local storage. When you optionally enable{' '}
                    <strong className="text-slate-900 dark:text-white">
                      Google Sign-In (Cloud Shop Sync)
                    </strong>
                    , your profile email and shop records sync over encrypted HTTPS connections
                    through Google Firebase Authentication and Cloud Firestore.
                  </p>
                </div>

                <div className="space-y-1.5 p-4">
                  <h4 className="font-display text-xs font-bold tracking-wide text-slate-900 uppercase dark:text-white">
                    2. Workspace &amp; Role Isolation
                  </h4>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Each shop workspace, employee directory, attendance register, and ledger is
                    strictly isolated via server-side security rules. External users cannot read or
                    modify your records, and staff members can view only their own personal profile.
                  </p>
                </div>

                <div className="space-y-1.5 p-4">
                  <h4 className="font-display text-xs font-bold tracking-wide text-slate-900 uppercase dark:text-white">
                    3. Camera &amp; Location Permissions
                  </h4>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    Camera and GPS access are requested strictly when you actively upload a profile
                    photo, attach a punch verification selfie, or submit a location check-in.
                    Background location tracking is never performed.
                  </p>
                </div>

                <div className="space-y-1.5 p-4">
                  <h4 className="font-display text-xs font-bold tracking-wide text-slate-900 uppercase dark:text-white">
                    4. Advertising &amp; Cookies Disclosure
                  </h4>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    To keep core features free, we may display ads provided by{' '}
                    <strong className="text-slate-900 dark:text-white">Google AdSense</strong> or
                    certified ad partners. Third-party vendors may use cookies to display relevant
                    ads. You can manage ad personalization anytime in{' '}
                    <a
                      href="https://adssettings.google.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-sky-600 underline hover:text-sky-700 dark:text-sky-400"
                    >
                      Google Ads Settings
                    </a>
                    .
                  </p>
                </div>

                <div className="space-y-1.5 p-4">
                  <h4 className="font-display text-xs font-bold tracking-wide text-slate-900 uppercase dark:text-white">
                    5. Data Export &amp; Permanent Deletion
                  </h4>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    You may export monthly PDF statements anytime or permanently delete an
                    individual shop or your entire cloud account from{' '}
                    <strong className="text-slate-900 dark:text-white">
                      Shop &amp; Team → Danger Zone
                    </strong>
                    . For privacy inquiries, contact{' '}
                    <a
                      href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Privacy Request — Attendance & Payroll Ledger')}`}
                      className="font-semibold text-sky-600 hover:underline dark:text-sky-400"
                    >
                      {CONTACT_EMAIL}
                    </a>
                    .
                  </p>
                </div>
              </section>
            </>
          )}

          {activeTab === 'terms' && (
            <section className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              <div className="p-4">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Terms of Service
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  By using Attendance &amp; Payroll Ledger, you agree to the standard terms outlined
                  below.
                </p>
              </div>

              <div className="space-y-1 p-4">
                <h4 className="font-display text-xs font-bold tracking-wide text-slate-900 uppercase dark:text-white">
                  1. Payroll Verification Responsibility
                </h4>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  The platform assists with attendance tracking and salary computation. Business
                  owners and staff remain responsible for reviewing final figures prior to salary
                  disbursement.
                </p>
              </div>

              <div className="space-y-1 p-4">
                <h4 className="font-display text-xs font-bold tracking-wide text-slate-900 uppercase dark:text-white">
                  2. Local Backup Responsibility
                </h4>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  In local offline mode, clearing browser storage or resetting your device may
                  remove unsynced data. We recommend exporting backups or enabling Cloud Shop Sync.
                </p>
              </div>

              <div className="space-y-1 p-4">
                <h4 className="font-display text-xs font-bold tracking-wide text-slate-900 uppercase dark:text-white">
                  3. Acceptable Use &amp; Updates
                </h4>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  You agree not to misuse the service, attempt unauthorized data access, or disrupt
                  platform reliability. Features and policies may be updated periodically to
                  enhance security and usability.
                </p>
              </div>
            </section>
          )}

          {activeTab === 'about' && (
            <section className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              <div className="p-4">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  About Attendance &amp; Payroll Ledger
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  A fast, dependable digital attendance register and payroll ledger engineered for
                  staff members, shop owners, and growing teams — built to work smoothly both
                  offline and synced in the cloud.
                </p>
              </div>

              <div className="space-y-2 p-4">
                <h4 className="font-display text-xs font-bold tracking-wide text-slate-900 uppercase dark:text-white">
                  Core Capabilities
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <li>
                    <strong className="text-slate-900 dark:text-white">
                      One-Tap Daily Attendance:
                    </strong>{' '}
                    Record Present, Absent, Half Day, Leave, and Holiday entries with instant
                    calendar history.
                  </li>
                  <li>
                    <strong className="text-slate-900 dark:text-white">
                      Automated Salary &amp; Ledger:
                    </strong>{' '}
                    Tracks daily earnings, advances, Big Advance installments, payments, and
                    carry-forward balances automatically.
                  </li>
                  <li>
                    <strong className="text-slate-900 dark:text-white">
                      Cloud Shop Sync:
                    </strong>{' '}
                    Connect staff devices to a shop via Shop Code for real-time attendance &amp;
                    salary alignment.
                  </li>
                  <li>
                    <strong className="text-slate-900 dark:text-white">
                      Instant Payslips:
                    </strong>{' '}
                    Print, export A4 PDF statements, or share formatted salary summaries directly
                    on WhatsApp.
                  </li>
                </ul>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
