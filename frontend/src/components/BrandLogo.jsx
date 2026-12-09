import React from 'react';
import { Coffee } from 'lucide-react';
import { resolveAssetUrl } from '../api';

export function BitePassLogo({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <g transform="rotate(-10 18 18)">
        <path
          d="M5 11.5C5 10.12 6.12 9 7.5 9H28.5C29.88 9 31 10.12 31 11.5V14.2C29.15 14.48 27.8 16.07 27.8 18C27.8 19.93 29.15 21.52 31 21.8V24.5C31 25.88 29.88 27 28.5 27H7.5C6.12 27 5 25.88 5 24.5V21.8C6.85 21.52 8.2 19.93 8.2 18C8.2 16.07 6.85 14.48 5 14.2V11.5Z"
          fill="#143628"
        />
        <path
          d="M18 12.2L19.72 15.7L23.58 16.26L20.79 18.98L21.45 22.82L18 21.01L14.55 22.82L15.21 18.98L12.42 16.26L16.28 15.7L18 12.2Z"
          fill="#F7B955"
        />
      </g>
    </svg>
  );
}

export const PerchBirdMark = BitePassLogo;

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
