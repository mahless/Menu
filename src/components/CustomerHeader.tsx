import React, { useState } from 'react';
import { MapPin, UtensilsCrossed } from 'lucide-react';
import type { RestaurantSettings } from '../types/menu';
import { PWAInstallButton } from './PWAInstallButton';

interface CustomerHeaderProps {
  restaurant: RestaurantSettings;
}

export const CustomerHeader: React.FC<CustomerHeaderProps> = ({ restaurant }) => {
  const [logoError, setLogoError] = useState(false);
  const [coverError, setCoverError] = useState(false);
  const displayName = restaurant.name.trim() || 'قائمة الطعام';
  const hasAddress = Boolean(restaurant.address.trim());
  const showLogo = Boolean(restaurant.logo_url) && !logoError;
  const showCover = Boolean(restaurant.cover_url) && !coverError;

  return (
    <header className="border-b border-stone-200/80 bg-[#FAF8F5]">
      {showCover && (
        <div className="mx-auto max-w-5xl px-4 pt-4 sm:px-6">
          <div className="relative h-36 sm:h-48 overflow-hidden rounded-2xl border border-stone-200/80 bg-stone-100">
            <img
              src={restaurant.cover_url ?? ''}
              alt={displayName}
              loading="eager"
              referrerPolicy="no-referrer"
              onError={() => setCoverError(true)}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
          </div>
        </div>
      )}

      <div className="mx-auto flex max-w-5xl items-start justify-between gap-4 px-4 py-6 sm:px-6 sm:py-8">
        <div className="min-w-0">
          {/* Logo beside Restaurant Name */}
          <div className="flex items-center gap-3.5">
            {showLogo ? (
              <div className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
                <img
                  src={restaurant.logo_url ?? ''}
                  alt={`شعار ${displayName}`}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <div
                aria-hidden="true"
                className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-2xl bg-[#181512] text-[#FAF8F5]"
              >
                <UtensilsCrossed className="h-7 w-7 text-amber-400" strokeWidth={1.75} />
              </div>
            )}

            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#181512] truncate">
                {displayName}
              </h1>
            </div>
          </div>

          {/* Address directly beneath Name & Logo */}
          {hasAddress && (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-stone-600 leading-relaxed">
              <MapPin className="h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
              <span>{restaurant.address}</span>
            </p>
          )}
        </div>

        <div className="shrink-0 pt-1">
          <PWAInstallButton />
        </div>
      </div>
    </header>
  );
};
