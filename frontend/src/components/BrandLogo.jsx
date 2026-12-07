import React from 'react';
import { Coffee } from 'lucide-react';
import { resolveAssetUrl } from '../api';

export function PerchBirdMark({ className = 'w-6 h-6 text-[#143628]' }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M23.5 11.5C23.5 8.46 21.04 6 18 6C15.5 6 13.4 7.67 12.73 9.96C9.5 10.6 7 13.45 7 16.9C7 20.82 10.18 24 14.1 24H20.5C22.99 24 25 21.99 25 19.5C25 18.08 24.34 16.82 23.31 16C23.43 14.55 23.5 12.8 23.5 11.5Z"
        fill="currentColor"
      />
      <path d="M23.5 10.5L28 9.2L24.5 13" fill="currentColor" />
      <circle cx="19.5" cy="10.2" r="1.2" fill="#FFFFFF" />
      <path d="M5 25.5H26" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function MerchantAvatar({ logoUrl, businessName, size = 'md' }) {
  const sizes = {
    sm: 'w-8 h-8 text-xs rounded-lg',
    md: 'w-10 h-10 text-sm rounded-xl',
    lg: 'w-14 h-14 text-lg rounded-2xl',
  };

  const resolvedLogoUrl = resolveAssetUrl(logoUrl);

  if (resolvedLogoUrl) {
    return (
      <img
        src={resolvedLogoUrl}
        alt={businessName || 'Logo'}
        className={`${sizes[size]} object-cover bg-white/95 p-0.5 shadow-sm shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizes[size]} bg-white/95 text-[#143628] flex items-center justify-center font-bold shadow-sm shrink-0`}
    >
      <Coffee className={size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-7 h-7' : 'w-5 h-5'} />
    </div>
  );
}
