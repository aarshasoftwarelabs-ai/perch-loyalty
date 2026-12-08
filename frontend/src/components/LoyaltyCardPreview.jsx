import React from 'react';
import { Coffee } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { getPublicUrl } from '../api';
import { MerchantAvatar } from './BrandLogo';

export default function LoyaltyCardPreview({
  businessName = 'Nexus Café',
  logoUrl = null,
  cardType = 'stamps',
  cardColor = '#143628',
  rewardTitle = 'Cold Coffee',
  stampsRequired = 10,
  pointsRequired = 500,
  levelsConfig = [],
  cardholderName = 'Aisha K.',
  stampsCount = 0,
  pointsBalance = 0,
  tierLevel = 'Bronze',
  lastVisitLabel = 'Today',
  passToken = 'demo-pass-preview',
  compact = false,
}) {
  const parsedLevels = Array.isArray(levelsConfig)
    ? levelsConfig
    : (() => {
        try {
          return JSON.parse(levelsConfig || '[]');
        } catch {
          return [
            { name: 'Bronze', min_visits: 0, perk: 'Welcome drink' },
            { name: 'Silver', min_visits: 5, perk: '5% off' },
            { name: 'Gold', min_visits: 12, perk: 'Free oat milk' },
          ];
        }
      })();

  const activeLevelObj =
    parsedLevels.find((l) => l.name?.toLowerCase() === tierLevel?.toLowerCase()) ||
    parsedLevels[0] || { name: 'Bronze', perk: 'Free oat milk' };

  const progressPct = Math.min(100, Math.round((pointsBalance / Math.max(1, pointsRequired)) * 100));

  return (
    <div
      className="rounded-3xl text-white shadow-xl overflow-hidden transition-colors duration-300 select-none relative ring-1 ring-black/10"
      style={{
        backgroundColor: cardColor || '#143628',
        backgroundImage:
          'radial-gradient(circle at 90% 8%, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 48%)',
      }}
    >
      {/* Card Header */}
      <div className="p-4 pb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <MerchantAvatar logoUrl={logoUrl} businessName={businessName} size="sm" />
          <div className="min-w-0">
            <div className="font-bold text-sm leading-tight truncate">{businessName}</div>
            <div className="text-[11px] text-white/75">
              {cardType === 'stamps'
                ? 'Loyalty card'
                : cardType === 'points'
                  ? 'Points card'
                  : 'Member levels'}
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          {cardType === 'stamps' && (
            <>
              <div className="text-[10px] tracking-wider uppercase text-white/70 font-semibold">
                STAMPS
              </div>
              <div className="text-sm font-extrabold">
                {stampsCount}/{stampsRequired}
              </div>
            </>
          )}
          {cardType === 'points' && (
            <>
              <div className="text-[10px] tracking-wider uppercase text-white/70 font-semibold">
                REWARD
              </div>
              <div className="text-xs font-bold">{rewardTitle}</div>
            </>
          )}
          {cardType === 'levels' && (
            <>
              <div className="text-[10px] tracking-wider uppercase text-white/70 font-semibold">
                TIER
              </div>
              <div className="text-xs font-extrabold uppercase tracking-wide text-[#F7B955]">
                {tierLevel}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Card Body by Type */}
      <div className="px-4 py-2">
        {cardType === 'stamps' && (
          <div className="grid grid-cols-5 gap-2 py-1">
            {Array.from({ length: stampsRequired }).map((_, idx) => {
              const filled = idx < stampsCount;
              return (
                <div
                  key={idx}
                  className={`aspect-square rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    filled
                      ? 'bg-white text-[#143628] shadow-sm scale-100'
                      : 'border border-dashed border-white/35 bg-white/10 text-white/70'
                  }`}
                >
                  {filled ? <Coffee className="w-3.5 h-3.5" /> : idx + 1}
                </div>
              );
            })}
          </div>
        )}

        {cardType === 'points' && (
          <div className="py-2 text-center">
            <div className="text-4xl font-extrabold tracking-tight leading-none">
              {pointsBalance}
            </div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-white/75 mt-1 font-semibold">
              POINTS
            </div>
            <div className="mt-3 h-2 w-full rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#F7B955] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="text-[11px] text-white/75 mt-1.5">
              {pointsRequired} points per reward
            </div>
          </div>
        )}

        {cardType === 'levels' && (
          <div className="py-2">
            <div className="flex items-center gap-1.5 mb-3">
              {parsedLevels.map((lvl) => {
                const isActive = lvl.name?.toLowerCase() === tierLevel?.toLowerCase();
                return (
                  <span
                    key={lvl.name}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      isActive
                        ? 'bg-[#F7B955] text-[#143628]'
                        : 'bg-white/15 text-white/75'
                    }`}
                  >
                    {lvl.name}
                  </span>
                );
              })}
            </div>
            <div className="text-2xl font-extrabold leading-tight">{tierLevel}</div>
            <div className="text-xs text-white/75">member</div>
          </div>
        )}
      </div>

      {/* Metadata Footer */}
      <div className="px-4 pt-2 pb-3 flex items-end justify-between text-xs border-t border-white/10 mt-1">
        <div>
          <div className="text-[9px] uppercase tracking-wider text-white/65 font-semibold">
            CARDHOLDER
          </div>
          <div className="font-semibold text-white/95 truncate max-w-[120px]">
            {cardholderName}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[9px] uppercase tracking-wider text-white/65 font-semibold">
            {cardType === 'points' ? 'LAST VISIT' : cardType === 'levels' ? 'PERK' : 'NEXT REWARD'}
          </div>
          <div className="font-semibold text-white/95 truncate max-w-[120px]">
            {cardType === 'points'
              ? lastVisitLabel
              : cardType === 'levels'
                ? activeLevelObj.perk
                : rewardTitle}
          </div>
        </div>
      </div>

      {/* QR Code Area */}
      {!compact && (
        <div className="bg-black/20 px-4 py-3.5 flex flex-col items-center justify-center">
          <div className="bg-white p-2.5 rounded-2xl shadow-md">
            <QRCodeSVG
              value={
                !passToken || passToken === 'demo-pass-preview'
                  ? passToken
                  : getPublicUrl(`/pass/${passToken}`)
              }
              size={104}
              level="M"
            />
          </div>
          <div className="text-[10px] text-white/70 mt-2 font-mono tracking-widest uppercase">
            {passToken.slice(0, 12).toUpperCase()}
          </div>
        </div>
      )}
    </div>
  );
}
