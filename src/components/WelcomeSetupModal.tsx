import React, { useState } from 'react';
import { Store, UserPlus } from 'lucide-react';

interface WelcomeSetupModalProps {
  isOpen: boolean;
  onComplete: (payload: {
    name: string;
    salary: number;
    workplace: string;
  }) => void;
  onOpenShopLogin: () => void;
  onSkip: () => void;
}

export const WelcomeSetupModal: React.FC<WelcomeSetupModalProps> = ({
  isOpen,
  onComplete,
  onOpenShopLogin,
  onSkip,
}) => {
  const [name, setName] = useState('');
  const [salary, setSalary] = useState('');
  const [workplace, setWorkplace] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;
    const parsedSalary = Math.max(0, parseFloat(salary) || 0);
    onComplete({
      name: trimmedName,
      salary: parsedSalary,
      workplace: workplace.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-setup-title"
        className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-5 pb-safe shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-slate-700" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="welcome-setup-title"
                className="text-base font-bold text-slate-900 dark:text-white"
              >
                अपना अकाउंट बनाएं
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                अपनी रोज़ की हाज़िरी और सैलरी का हिसाब रखें
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSkip}
            className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            बाद में
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="welcome-name"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              आपका नाम <span className="text-red-500">*</span>
            </label>
            <input
              id="welcome-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="जैसे: राहुल शर्मा"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="welcome-salary"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                महीने की सैलरी (₹)
              </label>
              <input
                id="welcome-salary"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
                placeholder="जैसे: 12000"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono-num text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="welcome-workplace"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                दुकान / कंपनी (Optional)
              </label>
              <input
                id="welcome-workplace"
                type="text"
                value={workplace}
                onChange={(e) => setWorkplace(e.target.value)}
                placeholder="जैसे: बालाजी स्टोर"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={!name.trim()}
            className="min-h-[46px] w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
          >
            मेरा अकाउंट शुरू करें
          </button>
        </form>

        <div className="my-3 flex items-center gap-2 text-[11px] text-slate-400">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          <span>या</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        <button
          type="button"
          onClick={onOpenShopLogin}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          <Store className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <span>Google से लॉगिन करें / Shop Code से जुड़ें</span>
        </button>

        <p className="mt-2.5 text-center text-[11px] text-slate-500 dark:text-slate-400">
          आपका डेटा आपके फ़ोन में निजी और सुरक्षित सेव रहेगा।
        </p>
      </div>
    </div>
  );
};
