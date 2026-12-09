import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, Printer, QrCode } from 'lucide-react';
import type { RestaurantSettings } from '../../types/menu';
import { generatePrintablePosterPng, generateQrCodeDataUrl } from '../../utils/qrPoster';

interface QRCodeTabProps {
  restaurant: RestaurantSettings;
}

export const QRCodeTab: React.FC<QRCodeTabProps> = ({ restaurant }) => {
  const permanentUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/` : 'https://example.com/';

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [posterDataUrl, setPosterDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [qr, poster] = await Promise.all([
          generateQrCodeDataUrl(permanentUrl, 1024),
          generatePrintablePosterPng(permanentUrl, restaurant),
        ]);
        if (active) {
          setQrDataUrl(qr);
          setPosterDataUrl(poster);
        }
      } catch {
        // Ignore transient canvas errors
      }
    })();
    return () => {
      active = false;
    };
  }, [permanentUrl, restaurant]);

  const triggerPngDownload = (dataUrl: string, filename: string) => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(permanentUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Static QR & Link Details */}
      <div className="space-y-5 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 lg:col-span-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F2EEE8] text-[#B45309]">
            <QrCode className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-[#181512]">كود QR الثابت للمنيو</h2>
            <p className="text-xs text-stone-500">لا يتغير هذا الرابط عند تعديل الأصناف أو الأسعار</p>
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-3.5">
          <span className="block text-xs font-medium text-stone-500">رابط المنيو الدائم</span>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <code dir="ltr" className="truncate text-xs font-medium text-[#181512]">
              {permanentUrl}
            </code>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-[#181512] hover:bg-stone-100"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center rounded-2xl border border-stone-200 bg-white p-6">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="كود QR الدائم لقائمة المطعم"
              className="h-56 w-56 rounded-xl border border-stone-100"
            />
          ) : (
            <div className="flex h-56 w-56 items-center justify-center rounded-xl bg-stone-100 text-xs text-stone-500">
              جارٍ توليد الكود...
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={!qrDataUrl}
            onClick={() => triggerPngDownload(qrDataUrl, 'restaurant-menu-qr.png')}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#181512] transition-colors hover:bg-stone-100 disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>تنزيل كود QR فقط (PNG)</span>
          </button>

          <button
            type="button"
            disabled={!posterDataUrl}
            onClick={() => triggerPngDownload(posterDataUrl, 'restaurant-table-poster.png')}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#181512] px-4 py-3 text-sm font-semibold text-[#FAF8F5] transition-colors hover:bg-stone-800 disabled:opacity-50"
          >
            <Printer className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <span>تنزيل تصميم الطباعة الجاهز (PNG)</span>
          </button>
        </div>
      </div>

      {/* Live Printable Poster Preview */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 lg:col-span-7">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#181512]">معاينة تصميم الطاولة للطباعة</h2>
          <span className="text-xs text-stone-500">
            دقة عالية <span dir="ltr" className="inline-block tabular-nums">1200×1680 px</span>
          </span>
        </div>

        <div className="flex justify-center rounded-2xl border border-stone-200 bg-[#F2EEE8] p-4 sm:p-6">
          {posterDataUrl ? (
            <img
              src={posterDataUrl}
              alt="بوستر الطباعة الجاهز للمنيو"
              data-testid="qr-poster-preview"
              className="max-h-[540px] w-auto rounded-xl border border-stone-200 shadow-sm"
            />
          ) : (
            <div className="flex h-96 w-72 items-center justify-center rounded-xl bg-white text-xs text-stone-500">
              جارٍ تجهيز تصميم الطباعة...
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
