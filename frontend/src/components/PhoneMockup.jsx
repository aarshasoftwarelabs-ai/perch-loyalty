import React from 'react';
import { Bell, MapPin } from 'lucide-react';
import { MerchantAvatar } from './BrandLogo';

export function PhoneWalletMockup({ children, title = 'Wallet', time = '10:30' }) {
  return (
    <div className="w-[290px] mx-auto bg-[#0D1411] rounded-[42px] p-2.5 shadow-2xl border-[3px] border-[#1F2D27]">
      <div className="bg-[#F8FAF8] rounded-[33px] overflow-hidden min-h-[520px] flex flex-col">
        {/* Status bar */}
        <div className="px-6 pt-3 pb-2 flex items-center justify-between text-[11px] font-bold text-[#111C16]">
          <span>{time}</span>
          <div className="w-16 h-4 bg-[#0D1411] rounded-full" />
          <span className="text-[10px] tracking-tight">5G ▮▮▮</span>
        </div>

        {/* Wallet Header */}
        <div className="px-5 pt-2 pb-3 flex items-center justify-between">
          <h3 className="text-xl font-extrabold tracking-tight text-[#111C16]">{title}</h3>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E6EFE9] text-[#143628]">
            Live Preview
          </span>
        </div>

        {/* Content */}
        <div className="px-3.5 pb-5 flex-1 flex flex-col justify-start">{children}</div>
      </div>
    </div>
  );
}

export function PhoneLockScreenMockup({
  businessName = 'Nexus Café',
  logoUrl = null,
  notificationTitle = '',
  notificationBody = '',
  isNearby = false,
}) {
  return (
    <div className="w-[280px] mx-auto bg-[#0D1411] rounded-[42px] p-2.5 shadow-2xl border-[3px] border-[#1F2D27]">
      <div
        className="rounded-[33px] overflow-hidden min-h-[490px] flex flex-col justify-between p-5 text-white"
        style={{
          background: 'linear-gradient(160deg, #1E4434 0%, #0E231A 60%, #091610 100%)',
        }}
      >
        <div className="pt-4 text-center">
          <div className="text-[11px] text-white/75 font-medium">
            {new Date().toLocaleDateString('en-IN', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })}
          </div>
          <div className="text-5xl font-extrabold tracking-tight mt-1">10:30</div>

          {notificationBody ? (
            <div className="mt-8 bg-white/95 text-[#111C16] rounded-2xl p-3.5 text-left shadow-lg backdrop-blur">
              <div className="flex items-start gap-2.5">
                <MerchantAvatar logoUrl={logoUrl} businessName={businessName} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-xs truncate">{businessName}</span>
                    <span className="text-[10px] text-gray-500 shrink-0">now</span>
                  </div>
                  {notificationTitle && (
                    <div className="text-[11px] font-semibold text-[#143628] mt-0.5">
                      {notificationTitle}
                    </div>
                  )}
                  <p className="text-[11px] text-gray-700 leading-snug mt-0.5 break-words">
                    {notificationBody}
                  </p>
                  {isNearby && (
                    <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FEF3C7] text-[#92400E]">
                      <MapPin className="w-2.5 h-2.5" /> Card bhi khulega
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-10 border border-dashed border-white/25 rounded-2xl p-4 text-xs text-white/60 flex flex-col items-center gap-2">
              <Bell className="w-4 h-4 opacity-70" />
              Type a message to preview lock screen push
            </div>
          )}
        </div>

        <div className="flex justify-center pb-1">
          <div className="w-24 h-1 rounded-full bg-white/40" />
        </div>
      </div>
    </div>
  );
}
