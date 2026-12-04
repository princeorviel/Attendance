import React, { useState } from 'react';
import { CheckCircle2, Phone, SlidersHorizontal, Store, UserCheck, UserPlus } from 'lucide-react';
import { SalaryRule, UserAccountType } from '../types';
import {
  buildFixedDaysSalaryRule,
  isValidMobileNumber,
  normalizeMobileNumber,
} from '../utils/hazri';

type WelcomeRuleChoice = 'working_days' | 'calendar_days' | 'fixed_30' | 'fixed_26' | 'custom';

interface WelcomeSetupModalProps {
  isOpen: boolean;
  onComplete: (payload: {
    userType: UserAccountType;
    name: string;
    salary: number;
    workplace: string;
    phone: string;
    defaultSalaryRule: SalaryRule;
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
  const [userType, setUserType] = useState<UserAccountType>('staff');
  const [name, setName] = useState('');
  const [salary, setSalary] = useState('');
  const [workplace, setWorkplace] = useState('');
  const [phone, setPhone] = useState('');
  const [ruleChoice, setRuleChoice] = useState<WelcomeRuleChoice>('fixed_26');
  const [customDays, setCustomDays] = useState('26');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const isShopkeeper = userType === 'shopkeeper';

  const resolveSelectedRule = (): SalaryRule | null => {
    if (ruleChoice === 'working_days') return { basis: 'working_days' };
    if (ruleChoice === 'calendar_days') return { basis: 'calendar_days' };
    if (ruleChoice === 'fixed_30') return buildFixedDaysSalaryRule(30);
    if (ruleChoice === 'fixed_26') return buildFixedDaysSalaryRule(26);
    const n = Math.round(Number(customDays));
    if (!Number.isFinite(n) || n < 1 || n > 31) return null;
    return buildFixedDaysSalaryRule(n);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg('कृपया अपना नाम लिखें');
      return;
    }
    if (isShopkeeper && !workplace.trim()) {
      setErrorMsg('कृपया अपनी दुकान / शॉप का नाम लिखें');
      return;
    }
    const cleanPhone = normalizeMobileNumber(phone);
    if (phone.trim() && !isValidMobileNumber(cleanPhone)) {
      setErrorMsg('मोबाइल नंबर डाल रहे हैं तो सही 10 अंकों का नंबर डालें');
      return;
    }
    const selectedRule = resolveSelectedRule();
    if (!selectedRule) {
      setErrorMsg('कृपया सैलरी के लिए 1 से 31 के बीच सही दिन लिखें');
      return;
    }

    const parsedSalary = Math.max(0, parseFloat(salary) || 0);
    onComplete({
      userType,
      name: trimmedName,
      salary: isShopkeeper ? 0 : parsedSalary,
      workplace: workplace.trim(),
      phone: cleanPhone,
      defaultSalaryRule: selectedRule,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-setup-title"
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 pb-safe shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900"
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
                पहले चुनें — आप स्टाफ़ हैं या दुकान मालिक?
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

        {/* Role Selection Cards */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setUserType('staff');
              setErrorMsg('');
            }}
            className={`relative flex flex-col items-start rounded-2xl border p-3 text-left transition-all ${
              userType === 'staff'
                ? 'border-indigo-600 bg-indigo-50/80 ring-2 ring-indigo-600/20 dark:border-indigo-500 dark:bg-indigo-950/50'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70'
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                  userType === 'staff'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                }`}
              >
                <UserCheck className="h-4 w-4" />
              </div>
              {userType === 'staff' && (
                <CheckCircle2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              )}
            </div>
            <div className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
              स्टाफ़ (Staff)
            </div>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
              केवल 1 अपना अकाउंट — खुद की हाज़िरी व सैलरी रखें
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setUserType('shopkeeper');
              setErrorMsg('');
            }}
            className={`relative flex flex-col items-start rounded-2xl border p-3 text-left transition-all ${
              userType === 'shopkeeper'
                ? 'border-indigo-600 bg-indigo-50/80 ring-2 ring-indigo-600/20 dark:border-indigo-500 dark:bg-indigo-950/50'
                : 'border-slate-200 bg-slate-50 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70'
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                  userType === 'shopkeeper'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                }`}
              >
                <Store className="h-4 w-4" />
              </div>
              {userType === 'shopkeeper' && (
                <CheckCircle2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              )}
            </div>
            <div className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
              दुकान मालिक
            </div>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
              1 शॉप = 1 मालिक + कई स्टाफ़ जोड़ें व अलग शॉप बनाएं
            </p>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="welcome-name"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              {isShopkeeper ? 'मालिक का नाम' : 'आपका नाम'}{' '}
              <span className="text-red-500">*</span>
            </label>
            <input
              id="welcome-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isShopkeeper ? 'जैसे: रमेश गुप्ता' : 'जैसे: राहुल शर्मा'}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          {isShopkeeper ? (
            <div>
              <label
                htmlFor="welcome-workplace"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                दुकान / शॉप का नाम <span className="text-red-500">*</span>
              </label>
              <input
                id="welcome-workplace"
                type="text"
                required
                value={workplace}
                onChange={(e) => setWorkplace(e.target.value)}
                placeholder="जैसे: बालाजी टेक्सटाइल्स"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          ) : (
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
          )}

          {/* Default Salary Days Picker */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 dark:border-slate-700/80 dark:bg-slate-800/50">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>सैलरी के Default दिन चुनें</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'fixed_26', label: '26 दिन (Default)' },
                  { id: 'calendar_days', label: 'पूरे दिन (28–31)' },
                  { id: 'working_days', label: 'रविवार छोड़कर' },
                  { id: 'fixed_30', label: '30 दिन' },
                  { id: 'custom', label: 'अन्य दिन' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRuleChoice(opt.id)}
                  className={`min-h-[34px] rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
                    ruleChoice === opt.id
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {ruleChoice === 'custom' && (
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={31}
                  inputMode="numeric"
                  value={customDays}
                  onChange={(e) => setCustomDays(e.target.value)}
                  placeholder="1–31"
                  className="min-h-[36px] w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono-num text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  दिन महीने के लिए Default (बाद में कभी भी बदल सकते हैं)
                </span>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="welcome-phone"
              className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              <Phone className="h-3.5 w-3.5 text-slate-400" />
              <span>मोबाइल नंबर (अभी Optional)</span>
            </label>
            <input
              id="welcome-phone"
              type="tel"
              inputMode="numeric"
              maxLength={14}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="जैसे: 9876543210"
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono-num text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
              {isShopkeeper
                ? 'अकेले इस्तेमाल पर नंबर ज़रूरी नहीं, लेकिन स्टाफ़ जोड़ते समय आपका और स्टाफ़ दोनों का मोबाइल नंबर अनिवार्य होगा।'
                : 'अकेले इस्तेमाल पर नंबर ज़रूरी नहीं, लेकिन किसी दुकान से जुड़ने पर मोबाइल नंबर वेरिफ़िकेशन अनिवार्य होगा।'}
            </p>
          </div>

          {errorMsg && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={!name.trim() || (isShopkeeper && !workplace.trim())}
            className="min-h-[46px] w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
          >
            {isShopkeeper
              ? 'दुकान मालिक अकाउंट शुरू करें'
              : 'मेरा स्टाफ़ अकाउंट शुरू करें'}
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
