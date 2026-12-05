import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import { Account } from '../types';
import {
  disableEncryptionWithPasscode,
  rotateRecoveryKeyForAccount,
  sealAccountWithNewPasscode,
} from '../utils/cryptoVault';

interface SecurityModalProps {
  isOpen: boolean;
  account: Account;
  masterKeyBytes?: Uint8Array;
  onClose: () => void;
  onUpdateSealedAccount: (
    updatedAccount: Account,
    newMasterKeyBytes?: Uint8Array
  ) => void;
  onLockNow: (accountId: string) => void;
}

export const SecurityModal: React.FC<SecurityModalProps> = ({
  isOpen,
  account,
  masterKeyBytes,
  onClose,
  onUpdateSealedAccount,
  onLockNow,
}) => {
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [disablePasscode, setDisablePasscode] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [autoLock, setAutoLock] = useState<boolean>(
    Boolean(account.e2ee?.autoLock)
  );
  const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showDisableBox, setShowDisableBox] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPasscode('');
    setConfirmPasscode('');
    setDisablePasscode('');
    setGeneratedRecoveryKey('');
    setShowDisableBox(false);
    setFeedback(null);
    setAutoLock(Boolean(account.e2ee?.autoLock));
  }, [isOpen, account.id, account.e2ee?.autoLock]);

  if (!isOpen) return null;

  const isEncrypted = Boolean(account.e2ee?.enabled);

  const handleEnableOrUpdateEncryption = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (passcode.trim().length < 4) {
      setFeedback({
        type: 'err',
        msg: 'Passcode must be at least 4 characters or digits.',
      });
      return;
    }
    if (passcode.trim() !== confirmPasscode.trim()) {
      setFeedback({
        type: 'err',
        msg: 'Passcodes do not match.',
      });
      return;
    }

    setBusy(true);
    try {
      const { sealedAccount, masterKeyBytes: mk, recoveryKeyFormatted } =
        await sealAccountWithNewPasscode(account, passcode, autoLock);
      onUpdateSealedAccount(sealedAccount, mk);
      setGeneratedRecoveryKey(recoveryKeyFormatted);
      setPasscode('');
      setConfirmPasscode('');
      setFeedback({
        type: 'ok',
        msg: 'AES-256-GCM End-to-End Encryption enabled!',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: (err as Error)?.message || 'Failed to enable encryption.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRotateRecovery = async () => {
    if (!masterKeyBytes) return;
    setBusy(true);
    setFeedback(null);
    try {
      const { updatedAccount, recoveryKeyFormatted } =
        await rotateRecoveryKeyForAccount(account, masterKeyBytes);
      onUpdateSealedAccount(updatedAccount, masterKeyBytes);
      setGeneratedRecoveryKey(recoveryKeyFormatted);
      setFeedback({
        type: 'ok',
        msg: 'New 64-character Recovery Key generated.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: (err as Error)?.message || 'Could not generate Recovery Key.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAutoLock = (checked: boolean) => {
    setAutoLock(checked);
    if (account.e2ee?.enabled) {
      onUpdateSealedAccount(
        {
          ...account,
          e2ee: {
            ...account.e2ee,
            autoLock: checked,
          },
        },
        masterKeyBytes
      );
    }
  };

  const handleDisableEncryption = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const unsealed = await disableEncryptionWithPasscode(
        account,
        disablePasscode
      );
      onUpdateSealedAccount(unsealed, undefined);
      setShowDisableBox(false);
      setDisablePasscode('');
      setGeneratedRecoveryKey('');
      setFeedback({
        type: 'ok',
        msg: 'Passcode Lock removed.',
      });
    } catch {
      setFeedback({
        type: 'err',
        msg: 'Incorrect Passcode — unable to remove lock.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCopyRecovery = async () => {
    if (!generatedRecoveryKey) return;
    try {
      await navigator.clipboard.writeText(generatedRecoveryKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleDownloadRecoveryTxt = () => {
    if (!generatedRecoveryKey) return;
    const text = [
      `Attendance — End-to-End Encryption Recovery Key`,
      `Account: ${account.name}`,
      `Safety Code: ${account.e2ee?.fingerprint || ''}`,
      ``,
      `64-Char Recovery Key (Do NOT share with anyone):`,
      generatedRecoveryKey,
      ``,
      `WARNING: If you forget your passcode, only this Recovery Key can unlock your encrypted data.`,
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${account.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-recovery-key.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="End-to-End Encryption Security"
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 pb-safe shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {isEncrypted ? (
              <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            )}
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              End-to-End Encryption
            </h3>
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

        {/* Status Card */}
        <div
          className={`mt-3 rounded-2xl border p-3.5 text-xs ${
            isEncrypted
              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100'
              : 'border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100'
          }`}
        >
          <div className="font-bold">
            {isEncrypted
              ? `${account.name} — AES-256-GCM Encrypted`
              : `${account.name} does not have a Passcode Lock`}
          </div>
          <p className="mt-1 leading-relaxed opacity-90">
            {isEncrypted
              ? 'Attendance, salary, transactions, and contact details in this account are protected with zero-knowledge encryption. Nobody can view or edit them without your Passcode or Recovery Key.'
              : 'Add a Passcode Lock to encrypt your records with AES-256-GCM so nobody else on this device can view or edit your data.'}
          </p>
        </div>

        {/* Safety Code / Verification Fingerprint */}
        {isEncrypted && account.e2ee?.fingerprint && (
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Safety Number (SHA-256)
            </div>
            <div className="mt-1.5 font-mono text-xs tracking-wider text-slate-800 leading-relaxed dark:text-slate-200">
              {account.e2ee.fingerprint}
            </div>
          </div>
        )}

        {/* Newly Generated 64-char Recovery Key Alert */}
        {generatedRecoveryKey && (
          <div className="mt-3 rounded-2xl border-2 border-indigo-500 bg-indigo-50 p-3.5 dark:border-indigo-400 dark:bg-indigo-950/50">
            <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900 dark:text-indigo-200">
              <KeyRound className="h-4 w-4 shrink-0" />
              <span>Your 64-Character Recovery Key (Save Now)</span>
            </div>
            <p className="mt-1 text-[11px] text-indigo-800 dark:text-indigo-300">
              If you forget your passcode, only this key can unlock your encrypted data. Keep it strictly private.
            </p>
            <div className="mt-2 rounded-lg border border-indigo-200 bg-white p-2.5 font-mono text-[11px] font-semibold tracking-wide text-slate-900 break-all dark:border-indigo-800 dark:bg-slate-900 dark:text-slate-100">
              {generatedRecoveryKey}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyRecovery}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {copiedKey ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Key</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadRecoveryTxt}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-700 dark:bg-slate-900 dark:text-indigo-300"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Save Key (.txt)</span>
              </button>
            </div>
          </div>
        )}

        {feedback && (
          <p
            className={`mt-3 text-xs font-semibold ${
              feedback.type === 'ok'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {feedback.msg}
          </p>
        )}

        {/* Quick Actions when already encrypted */}
        {isEncrypted && (
          <div className="mt-3 space-y-2.5">
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/50">
              <div>
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Auto-Lock on Tab Switch
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Automatically seals your vault when you leave the app
                </div>
              </div>
              <input
                type="checkbox"
                checked={autoLock}
                onChange={(e) => handleToggleAutoLock(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLockNow(account.id);
                }}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Lock Now</span>
              </button>

              <button
                type="button"
                disabled={busy || !masterKeyBytes}
                onClick={handleRotateRecovery}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>New Recovery Key</span>
              </button>
            </div>
          </div>
        )}

        {/* Set / Change Passcode Form */}
        <form
          onSubmit={handleEnableOrUpdateEncryption}
          className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800"
        >
          <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
            {isEncrypted
              ? 'Change Passcode (Generates New Encryption Key)'
              : 'Set Encryption Passcode / PIN'}
          </div>

          <div className="relative">
            <input
              type={showPass ? 'text' : 'password'}
              autoComplete="new-password"
              maxLength={24}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="New Passcode / PIN (min 4 characters)"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 pr-10 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              aria-label="Show or hide passcode"
              className="absolute top-1/2 right-2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              {showPass ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>

          <input
            type={showPass ? 'text' : 'password'}
            autoComplete="new-password"
            maxLength={24}
            value={confirmPasscode}
            onChange={(e) => setConfirmPasscode(e.target.value)}
            placeholder="Confirm Passcode"
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />

          <button
            type="submit"
            disabled={busy}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>
              {busy
                ? 'Encrypting…'
                : isEncrypted
                  ? 'Update Passcode & Encryption'
                  : 'Enable Encryption Lock'}
            </span>
          </button>
        </form>

        {/* Disable E2EE Section */}
        {isEncrypted && (
          <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            {!showDisableBox ? (
              <button
                type="button"
                onClick={() => setShowDisableBox(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:underline dark:text-red-400"
              >
                <Unlock className="h-3.5 w-3.5" />
                <span>Remove Passcode Lock</span>
              </button>
            ) : (
              <form onSubmit={handleDisableEncryption} className="space-y-2">
                <input
                  type="password"
                  value={disablePasscode}
                  onChange={(e) => setDisablePasscode(e.target.value)}
                  placeholder="Enter current Passcode to remove lock"
                  className="min-h-[40px] w-full rounded-xl border border-red-200 bg-red-50/40 px-3 py-2 text-xs text-slate-900 focus:border-red-500 focus:outline-none dark:border-red-900 dark:bg-red-950/30 dark:text-slate-100"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowDisableBox(false)}
                    className="min-h-[38px] flex-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="min-h-[38px] flex-1 rounded-lg bg-red-600 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    Remove Lock
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
