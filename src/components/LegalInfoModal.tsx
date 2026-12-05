import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  FileText,
  Mail,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';

export type LegalTab = 'about' | 'privacy' | 'terms' | 'contact';

interface LegalInfoModalProps {
  activeTab: LegalTab | null;
  onChangeTab: (tab: LegalTab) => void;
  onClose: () => void;
}

const CONTACT_EMAIL =
  (import.meta.env.VITE_CONTACT_EMAIL as string | undefined)?.trim() ||
  'princeorviel@gmail.com';

const TABS: { id: LegalTab; label: string; icon: React.ReactNode }[] = [
  { id: 'about', label: 'About', icon: <BookOpen className="h-3.5 w-3.5" /> },
  { id: 'privacy', label: 'Privacy Policy', icon: <ShieldCheck className="h-3.5 w-3.5" /> },
  { id: 'terms', label: 'Terms of Use', icon: <FileText className="h-3.5 w-3.5" /> },
  { id: 'contact', label: 'Contact', icon: <Mail className="h-3.5 w-3.5" /> },
];

export const LegalInfoModal: React.FC<LegalInfoModalProps> = ({
  activeTab,
  onChangeTab,
  onClose,
}) => {
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    if (!activeTab) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, onClose]);

  if (!activeTab) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="App Information and Policies"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
              Attendance & Payroll Ledger
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Product Guide, Privacy Policy, Terms of Use & Support
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Interactive Tab Selector */}
        <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="flex flex-wrap gap-1.5">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeTab(tab.id)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {activeTab === 'about' && (
            <>
              <section className="space-y-2">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  About Attendance & Payroll Ledger
                </h3>
                <p>
                  <strong>Attendance & Payroll Ledger</strong> is a fast, reliable, and secure
                  digital attendance register and salary management platform built for shop
                  owners, small businesses, office managers, and staff. It works seamlessly
                  both online and offline.
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Key Features
                </h3>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>
                    <strong>Daily Attendance Calendar:</strong> Mark Present, Absent, Leave,
                    Half Day, and Holiday entries in a single tap.
                  </li>
                  <li>
                    <strong>Automated Payroll & Ledger:</strong> Automatically calculates
                    per-day pay, advances, salary payments, and monthly carry-forward
                    balances with zero manual math.
                  </li>
                  <li>
                    <strong>Multi-Branch Shop & Team Sync:</strong> Enable cloud sync with
                    Google Sign-In, manage multiple shops or branches, and delegate limited
                    permissions to managers.
                  </li>
                  <li>
                    <strong>Staff Self-Service:</strong> Staff members can submit GPS-tagged
                    and selfie-verified punch-in/out logs and leave requests from their own
                    device.
                  </li>
                  <li>
                    <strong>PDF Export & Encrypted Backups:</strong> Share clean monthly
                    salary slips and transaction statements via PDF or WhatsApp, and store
                    encrypted backups safely.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  How Salary Is Calculated
                </h3>
                <p>
                  By default, the per-day salary rate is calculated using your selected payroll
                  rule (such as Fixed 26 Days, Calendar Days, or Fixed 30 Days). Absent days
                  deduct a full day&apos;s rate, Half Days deduct half a day, and paid holidays
                  remain intact. Any opening carry-forward balance is added, and advances or
                  payments recorded during the month are deducted to show your exact Net Payable
                  balance.
                </p>
              </section>
            </>
          )}

          {activeTab === 'privacy' && (
            <>
              <section className="space-y-2">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Privacy Policy
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Last Updated: December 2026
                </p>
                <p>
                  Protecting your privacy and your team&apos;s records is our highest priority.
                  This policy explains what data <strong>Attendance & Payroll Ledger</strong>{' '}
                  stores and how it is used.
                </p>
              </section>

              <section className="space-y-2">
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  1. Local & Cloud Data Storage
                </h4>
                <p>
                  In offline mode, all attendance logs, salary calculations, and advance
                  entries remain exclusively in your device&apos;s local browser storage. If
                  you optionally enable <strong>Google Sign-In (Cloud Shop Sync)</strong>, your
                  name, email address, and shop records are synced securely over encrypted
                  connections using Google Firebase (Authentication and Firestore).
                </p>
              </section>

              <section className="space-y-2">
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  2. Multi-Business Isolation
                </h4>
                <p>
                  Every shop owner&apos;s workspace, staff roster, attendance register, and
                  payroll ledger are strictly isolated. No external shop owner or unauthorized
                  user can access your workspace. Within a shop, each staff member can view
                  only their own personal account.
                </p>
              </section>

              <section className="space-y-2">
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  3. Camera & Location (GPS) Permissions
                </h4>
                <p>
                  Camera and GPS permissions are accessed only when a user actively submits a
                  punch-in/out selfie, attaches location verification, or uploads a profile
                  photo. Background location tracking is never performed.
                </p>
              </section>

              <section className="space-y-2">
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  4. Advertising (Google AdSense) & Cookies
                </h4>
                <p>
                  To keep this service free for everyone, we may display ads served by{' '}
                  <strong>Google AdSense</strong> or third-party ad networks. Third-party
                  vendors, including Google, use cookies to serve relevant ads based on your
                  visits to this and other websites. You may opt out of personalized
                  advertising at any time via{' '}
                  <a
                    href="https://adssettings.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-indigo-600 underline hover:text-indigo-700 dark:text-indigo-400"
                  >
                    Google Ads Settings
                  </a>
                  .
                </p>
              </section>

              <section className="space-y-2">
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  5. Local End-to-End Encryption (Optional)
                </h4>
                <p>
                  You can optionally enable passcode-protected AES-GCM encryption lock on
                  local accounts so sensitive attendance and salary records stay unreadable
                  without your passcode or 64-character recovery key.
                </p>
              </section>

              <section className="space-y-2">
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  6. Right to Delete Data
                </h4>
                <p>
                  You can permanently delete any individual shop or your entire cloud account
                  and associated data at any time from inside the app under{' '}
                  <strong>Shop &amp; Team → Danger Zone</strong>, or clear local browser data
                  at any time.
                </p>
              </section>
            </>
          )}

          {activeTab === 'terms' && (
            <>
              <section className="space-y-2">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Terms of Use
                </h3>
                <p>
                  By using this application or website, you agree to the following terms:
                </p>
              </section>

              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong>Accuracy & Verification:</strong> This app is designed to assist with
                  attendance tracking and payroll computation. Shop owners and users remain
                  responsible for reviewing and verifying records before releasing final
                  salary disbursements.
                </li>
                <li>
                  <strong>Backup Responsibility:</strong> In local (offline) mode, clearing
                  browser data or resetting your device may erase stored records. We recommend
                  exporting regular backups or enabling Cloud Shop Sync.
                </li>
                <li>
                  <strong>Acceptable Use:</strong> You may not use this service for unlawful
                  activity, unauthorized data access, or actions that disrupt system integrity.
                </li>
                <li>
                  <strong>Service Updates:</strong> We may update features, interface design,
                  and policies from time to time to improve reliability and user experience.
                </li>
              </ul>
            </>
          )}

          {activeTab === 'contact' && (
            <>
              <section className="space-y-2">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Developer Contact &amp; Support
                </h3>
                <p>
                  Need help with your attendance ledger, cloud sync, privacy request, bug
                  report, or feature suggestion? Reach out directly to the developer below.
                </p>
              </section>

              <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-slate-50/70 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center gap-3 p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                    <User className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Developer
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      Prince Orviel
                    </div>
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Support &amp; Privacy Email
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                    <a
                      href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Attendance & Payroll Ledger — Support')}`}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      <Mail className="h-4 w-4 shrink-0" />
                      <span className="break-all">{CONTACT_EMAIL}</span>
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
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {copiedEmail ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Typical response time: 24–48 business hours.
                  </p>
                </div>
              </div>

              <section className="space-y-1.5">
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  How We Can Help
                </h4>
                <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-300">
                  <li>Bug reports &amp; payroll calculation queries</li>
                  <li>Cloud Shop Sync &amp; account deletion requests</li>
                  <li>Data privacy inquiries &amp; feedback for upcoming updates</li>
                </ul>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
