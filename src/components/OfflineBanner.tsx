import React from 'react';
import { WifiOff } from 'lucide-react';

interface OfflineBannerProps {
  isOnline: boolean;
  hasCachedData: boolean;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({ isOnline, hasCachedData }) => {
  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-amber-300/70 bg-amber-50 px-4 py-2.5 text-center text-xs font-medium text-amber-950"
    >
      <div className="mx-auto flex max-w-5xl items-center justify-center gap-2">
        <WifiOff className="h-4 w-4 shrink-0 text-amber-800" aria-hidden="true" />
        <span>
          {hasCachedData
            ? 'أنت غير متصل بالإنترنت — يتم عرض آخر نسخة محفوظة من المنيو وقد لا تكون محدثة.'
            : 'أنت غير متصل بالإنترنت ولا توجد نسخة محفوظة مسبقًا.'}
        </span>
      </div>
    </div>
  );
};
