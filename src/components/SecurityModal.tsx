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
import {
  FLOATING_INPUT_CLASS,
  FloatingFieldPill,
  FloatingHeaderRow,
  FloatingPopupOverlay,
  FloatingPrimaryCta,
  FloatingSecondaryPill,
} from './FloatingGlassPrimitives';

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
    <FloatingPopupOverlay
      onClose={onClose}
      ariaLabel="End-to-End Encryption Security"
      maxWidthClass="max-w-[390px]"
    >
      <FloatingHeaderRow
        onBack={onClose}
        title="End-to-End Encryption"
        subtitle={
          isEncrypted
            ? `${account.name} · AES-256-GCM Protected`
            : `${account.name} · Passcode Lock`
        }
      />

      {/* Status Floating Pill Card */}
      <div
        className={`w-full rounded-[24px] border bg-white/94 px-4 py-3 text-xs shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22)] backdrop-blur-2xl ${
          isEncrypted ? 'border-emerald-200 text-emerald-950' : 'border-amber-200 text-amber-950'
        }`}
      >
        <div className="flex items-center gap-1.5 font-bold">
          {isEncrypted ? (
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
          )}
          <span>
            {isEncrypted
              ? 'Zero-Knowledge Encrypted'
              : 'No Passcode Lock Set Yet'}
          </span>
        </div>
        <p className="mt-1 leading-relaxed text-slate-600">
          {isEncrypted
            ? 'Attendance, salary, transactions, and contact details are protected with AES-256-GCM. Nobody can view or edit without your Passcode or Recovery Key.'
            : 'Add a Passcode Lock to encrypt your records with AES-256-GCM so nobody else on this device can view or edit your data.'}
        </p>
      </div>

      {/* Safety Code */}
      {isEncrypted && account.e2ee?.fingerprint && (
        <div className="w-full rounded-[22px] border border-white/90 bg-white/92 px-4 py-2.5 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
          <div className="text-[10.5px] font-semibold text-slate-500">
            Safety Number (SHA-256)
          </div>
          <div className="mt-1 font-mono text-[11px] leading-relaxed tracking-wider text-slate-800">
            {account.e2ee.fingerprint}
          </div>
        </div>
      )}

      {/* Newly Generated 64-char Recovery Key Alert */}
      {generatedRecoveryKey && (
        <div className="w-full space-y-2 rounded-[24px] border-2 border-[#ff2b7a] bg-white/96 p-3.5 shadow-[0_16px_36px_-12px_rgba(255,43,122,0.28)] backdrop-blur-2xl">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#ff2b7a]">
            <KeyRound className="h-4 w-4 shrink-0" />
            <span>Your 64-Character Recovery Key (Save Now)</span>
          </div>
          <p className="text-[11px] text-slate-600">
            If you forget your passcode, only this key can unlock your encrypted data.
          </p>
          <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-2.5 font-mono text-[11px] font-semibold tracking-wide text-slate-900 break-all">
            {generatedRecoveryKey}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopyRecovery}
              className="touch-manipulation inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full bg-[#ff2b7a] px-3 py-1.5 text-xs font-bold text-white"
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
              className="touch-manipulation inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-[#ff2b7a]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Save (.txt)</span>
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`w-full rounded-full border px-4 py-2 text-center text-xs font-bold shadow-[0_10px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur-2xl ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50/95 text-emerald-700'
              : 'border-rose-200 bg-rose-50/95 text-rose-700'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {/* Quick Actions when already encrypted */}
      {isEncrypted && (
        <div className="w-full space-y-2">
          <label className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-full border border-white/90 bg-white/94 px-4 py-2.5 shadow-[0_12px_28px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl">
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900">
                Auto-Lock on Tab Switch
              </div>
              <div className="truncate text-[10.5px] text-slate-500">
                Automatically seals vault when leaving app
              </div>
            </div>
            <input
              type="checkbox"
              checked={autoLock}
              onChange={(e) => handleToggleAutoLock(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-[#ff2b7a]"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onLockNow(account.id);
              }}
              className="touch-manipulation inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full bg-slate-900 px-3 py-2 text-xs font-bold text-white shadow-[0_12px_26px_-10px_rgba(15,23,42,0.45)] active:scale-95"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Lock Now</span>
            </button>

            <button
              type="button"
              disabled={busy || !masterKeyBytes}
              onClick={handleRotateRecovery}
              className="touch-manipulation inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-white/90 bg-white/92 px-3 py-2 text-xs font-bold text-slate-800 shadow-[0_10px_24px_-12px_rgba(15,23,42,0.2)] backdrop-blur-2xl disabled:opacity-50 active:scale-95"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#ff2b7a]" />
              <span>New Recovery Key</span>
            </button>
          </div>
        </div>
      )}

      {/* Set / Change Passcode Form */}
      <form
        onSubmit={handleEnableOrUpdateEncryption}
        className="flex w-full flex-col gap-2"
      >
        <FloatingFieldPill
          label={
            isEncrypted
              ? 'New Passcode / PIN (min 4 chars)'
              : 'Set Passcode / PIN (min 4 chars)'
          }
          icon={<Lock className="h-4 w-4" />}
        >
          <div className="flex items-center gap-1">
            <input
              type={showPass ? 'text' : 'password'}
              autoComplete="new-password"
              maxLength={24}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Enter passcode"
              className={FLOATING_INPUT_CLASS}
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              aria-label="Show or hide passcode"
              className="p-1 text-slate-400 hover:text-slate-700"
            >
              {showPass ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </FloatingFieldPill>

        <FloatingFieldPill
          label="Confirm Passcode"
          icon={<ShieldCheck className="h-4 w-4" />}
          iconBgClass="bg-fuchsia-50 text-[#c026d3]"
        >
          <input
            type={showPass ? 'text' : 'password'}
            autoComplete="new-password"
            maxLength={24}
            value={confirmPasscode}
            onChange={(e) => setConfirmPasscode(e.target.value)}
            placeholder="Re-enter passcode"
            className={FLOATING_INPUT_CLASS}
          />
        </FloatingFieldPill>

        <FloatingPrimaryCta
          type="submit"
          disabled={busy}
          label={
            busy
              ? 'Encrypting…'
              : isEncrypted
                ? 'Update Passcode & Encryption'
                : 'Enable Encryption Lock'
          }
        />
      </form>

      {/* Disable E2EE Section */}
      {isEncrypted && showDisableBox && (
        <form onSubmit={handleDisableEncryption} className="w-full space-y-2">
          <FloatingFieldPill
            label="Current Passcode to Remove Lock"
            icon={<Unlock className="h-4 w-4" />}
            iconBgClass="bg-rose-50 text-rose-600"
          >
            <input
              type="password"
              value={disablePasscode}
              onChange={(e) => setDisablePasscode(e.target.value)}
              placeholder="Enter current passcode"
              className={FLOATING_INPUT_CLASS}
            />
          </FloatingFieldPill>
          <div className="flex items-center justify-center gap-2">
            <FloatingSecondaryPill onClick={() => setShowDisableBox(false)}>
              Cancel
            </FloatingSecondaryPill>
            <FloatingSecondaryPill type="submit" disabled={busy} danger>
              Remove Lock
            </FloatingSecondaryPill>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center justify-center gap-2">
        {isEncrypted && !showDisableBox && (
          <FloatingSecondaryPill danger onClick={() => setShowDisableBox(true)}>
            <Unlock className="h-3.5 w-3.5" />
            <span>Remove Lock</span>
          </FloatingSecondaryPill>
        )}
        <FloatingSecondaryPill onClick={onClose}>Close</FloatingSecondaryPill>
      </div>
    </FloatingPopupOverlay>
  );
};
