import React, { useState } from 'react';
import { ArrowRight, Cloud, HardDrive, KeyRound, Lock, Mail } from 'lucide-react';
import type { AdminSession } from '../../types/menu';
import {
  getDataSourceMode,
  hasLocalPreviewAdminSetup,
  signInAdmin,
} from '../../services/menuRepository';

interface AdminLoginProps {
  onSuccess: (session: AdminSession) => void;
  onBackToMenu: () => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ onSuccess, onBackToMenu }) => {
  const mode = getDataSourceMode();
  const isFirstLocalRun = mode === 'local-preview' && !hasLocalPreviewAdminSetup();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = await signInAdmin(email, password);
      onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F5] px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 sm:p-8 shadow-xs">
        <div className="mb-6 flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToMenu}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm font-medium text-stone-600 transition-colors hover:bg-stone-100 hover:text-[#181512]"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            <span>العودة للمنيو</span>
          </button>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#181512] text-amber-400">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <h1 className="font-display text-2xl font-bold text-[#181512]">
          {isFirstLocalRun ? 'إعداد حساب الإدارة المحلي' : 'تسجيل دخول الإدارة'}
        </h1>
        <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium">
          {mode === 'supabase' ? (
            <span className="inline-flex items-center gap-1 text-emerald-800">
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
              متصل بقاعدة بيانات Supabase
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-amber-800">
              <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
              وضع محلي (متغيرات Supabase غير مضافة هنا)
            </span>
          )}
        </div>
        <p className="mt-2 text-sm text-stone-600 leading-relaxed">
          {mode === 'supabase'
            ? 'سجّل الدخول بحساب مالك المطعم المصرح له في Supabase Auth لإدارة الأقسام والأصناف والعروض.'
            : isFirstLocalRun
              ? 'تعمل الواجهة حاليًا بوضع المعاينة المحلي (قبل ربط متغيرات Supabase). أنشئ بريدًا وكلمة مرور للبدء فورًا.'
              : 'أدخل البريد الإلكتروني وكلمة المرور المسجلين لفتح لوحة التحكم.'}
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="admin-email" className="mb-1.5 block text-sm font-medium text-[#181512]">
              البريد الإلكتروني
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@restaurant.com"
                className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white pr-10 pl-3.5 text-sm text-[#181512] outline-none transition-colors focus:border-[#B45309]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-password" className="mb-1.5 block text-sm font-medium text-[#181512]">
              كلمة المرور
            </label>
            <div className="relative">
              <KeyRound
                className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
                aria-hidden="true"
              />
              <input
                id="admin-password"
                type="password"
                required
                minLength={6}
                autoComplete={isFirstLocalRun ? 'new-password' : 'current-password'}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white pr-10 pl-3.5 text-sm text-[#181512] outline-none transition-colors focus:border-[#B45309]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="min-h-[48px] w-full rounded-xl bg-[#181512] px-5 py-3 text-sm font-semibold text-[#FAF8F5] transition-colors hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading
              ? 'جارٍ التحقق...'
              : isFirstLocalRun
                ? 'حفظ ودخول لوحة الإدارة'
                : 'دخول لوحة الإدارة'}
          </button>
        </form>
      </div>
    </div>
  );
};
