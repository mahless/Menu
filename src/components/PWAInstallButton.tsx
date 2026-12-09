import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { useModalBackHandler } from '../context/BackNavigationContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useModalBackHandler(showIOSGuide, () => setShowIOSGuide(false));

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-[#181512] transition-colors hover:bg-stone-100 whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
        <span>تثبيت التطبيق</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-[#181512] transition-colors hover:bg-stone-100 whitespace-nowrap shrink-0"
        >
          <Share className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
          <span>إضافة للشاشة الرئيسية</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-[#FAF8F5] p-6 shadow-xl">
              <div className="flex items-center justify-between gap-4">
                <h3 id="ios-install-title" className="font-display text-lg font-bold text-[#181512]">
                  تثبيت المنيو على iPhone
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="إغلاق نافذة التثبيت"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-200/70"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-stone-700">
                <li>١. اضغط على زر المشاركة في شريط Safari بالأسفل.</li>
                <li>٢. مرر للأسفل واختر «إضافة إلى الشاشة الرئيسية».</li>
                <li>٣. اضغط «إضافة» ليظهر التطبيق كأيقونة مستقلة.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-[#181512] px-4 py-2.5 text-sm font-medium text-[#FAF8F5] transition-colors hover:bg-stone-800"
              >
                فهمت
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
