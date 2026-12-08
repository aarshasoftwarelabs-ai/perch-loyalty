import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Award,
  Check,
  Copy,
  Download,
  ExternalLink,
  Gift,
  Printer,
  QrCode,
  ScanLine,
  Sparkles,
  Stamp,
  Users,
} from 'lucide-react';
import { API_BASE, apiRequest, getPublicUrl } from '../api';
import { MerchantAvatar, PerchBirdMark } from '../components/BrandLogo';

export default function HomePage() {
  const [data, setData] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    apiRequest('/api/dashboard/home').then(setData).catch(console.error);
  }, []);

  if (!data) {
    return (
      <div className="py-16 text-center text-sm font-medium text-[#5E7066]">
        Loading dashboard...
      </div>
    );
  }

  const { merchant, card, stats, recent_activity } = data;
  const joinUrl = getPublicUrl(`/join/${card?.join_code}`);
  const brandColor = card?.card_color || '#143628';

  const rewardSummary =
    card?.card_type === 'stamps'
      ? `${card?.stamps_required} stamps pe ${card?.reward_title}`
      : card?.card_type === 'points'
        ? `${card?.points_required} points pe ${card?.reward_title}`
        : 'Unlock Bronze, Silver & Gold perks';

  function handleCopy() {
    navigator.clipboard.writeText(joinUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function handleDownloadQr() {
    const qrUrl = `${API_BASE}/api/qr?data=${encodeURIComponent(joinUrl)}`;
    const link = document.createElement('a');
    link.href = qrUrl;
    link.download = `${merchant.slug || 'perch'}-counter-qr.png`;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E7F0EA] text-[#143628] text-[10px] font-bold uppercase tracking-wider mb-1.5">
            <Sparkles className="w-3 h-3" /> Loyalty Command Center
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111C16]">
            Welcome back, {merchant.business_name}
          </h1>
          <p className="text-xs sm:text-sm text-[#5E7066] mt-0.5">
            Regular customers banane ka poora system — bas ek QR code mein.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/app/cards"
            className="px-4 py-2.5 rounded-xl bg-white border border-[#D4DFD8] hover:bg-[#F7FAF7] text-[#111C16] text-sm font-bold inline-flex items-center gap-2 transition"
          >
            Edit Card
          </Link>
          <Link
            to="/app/scan"
            className="px-4 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-sm font-bold inline-flex items-center gap-2 transition shadow-sm shadow-[#143628]/20"
          >
            <QrCode className="w-4 h-4" /> Scan Customer Card
          </Link>
        </div>
      </div>

      {/* Quick KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5 flex items-center gap-4 shadow-xs hover:shadow-sm transition">
          <div className="w-12 h-12 rounded-2xl bg-[#E7F0EA] text-[#143628] flex items-center justify-center ring-4 ring-[#F3F8F5]">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B8074]">
              Cardholders
            </div>
            <div className="text-2xl font-extrabold text-[#111C16] mt-0.5">
              {stats.total_customers}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5 flex items-center gap-4 shadow-xs hover:shadow-sm transition">
          <div className="w-12 h-12 rounded-2xl bg-[#E7F0EA] text-[#143628] flex items-center justify-center ring-4 ring-[#F3F8F5]">
            <Stamp className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B8074]">
              Total Stamps Given
            </div>
            <div className="text-2xl font-extrabold text-[#111C16] mt-0.5">
              {stats.total_stamps}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#DCE6DF] p-5 flex items-center gap-4 shadow-xs hover:shadow-sm transition">
          <div className="w-12 h-12 rounded-2xl bg-[#FEF3C7] text-[#92400E] flex items-center justify-center ring-4 ring-[#FFFBEB]">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B8074]">
              Rewards Redeemed
            </div>
            <div className="text-2xl font-extrabold text-[#111C16] mt-0.5">
              {stats.total_rewards}
            </div>
          </div>
        </div>
      </div>

      {/* Redesigned Counter QR Standee Poster + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Counter QR Standee Card */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-[#DCE6DF] p-4 sm:p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#143628]">
                Counter QR Standee
              </span>
              <p className="text-[11px] text-[#6B8074]">Print & place at billing counter</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleCopy}
                className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#F1F5F2] hover:bg-[#E4ECE6] text-[#143628] inline-flex items-center gap-1 cursor-pointer transition"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                onClick={handleDownloadQr}
                className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#F1F5F2] hover:bg-[#E4ECE6] text-[#143628] inline-flex items-center gap-1 cursor-pointer transition"
              >
                <Download className="w-3 h-3" /> PNG
              </button>
              <button
                onClick={() => window.print()}
                className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#143628] hover:bg-[#1B4735] text-white inline-flex items-center gap-1 cursor-pointer transition"
              >
                <Printer className="w-3 h-3" /> Print
              </button>
            </div>
          </div>

          {/* Printable Standee Poster */}
          <div
            id="counter-qr-poster"
            className="rounded-3xl overflow-hidden border border-[#DCE6DF] bg-white shadow-lg max-w-[265px] mx-auto"
          >
            {/* Brand Top Banner */}
            <div
              className="px-4 pt-3.5 pb-4.5 text-white text-center relative"
              style={{
                backgroundColor: brandColor,
                backgroundImage:
                  'radial-gradient(circle at 85% 15%, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 55%)',
              }}
            >
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 backdrop-blur text-[9px] font-extrabold uppercase tracking-widest text-white/95 mb-2">
                <ScanLine className="w-2.5 h-2.5 text-[#F7B955]" /> Digital Loyalty Pass
              </span>

              <div className="flex items-center justify-center gap-2">
                <MerchantAvatar
                  logoUrl={card?.logo_url || merchant.logo_url}
                  businessName={merchant.business_name}
                  size="sm"
                />
                <div className="text-left min-w-0">
                  <div className="text-sm font-extrabold leading-tight truncate">
                    {merchant.business_name}
                  </div>
                  <div className="text-[10px] text-white/75 font-medium">VIP Rewards Club</div>
                </div>
              </div>
            </div>

            {/* QR Frame Body */}
            <div className="px-4 pt-3.5 pb-3.5 bg-gradient-to-b from-[#FAFBF9] to-white text-center -mt-2.5 rounded-t-[20px] relative">
              <div className="inline-block relative p-2.5 rounded-2xl bg-white border border-[#E4ECE6] shadow-xs">
                {/* Corner accents */}
                <span
                  className="absolute -top-0.5 -left-0.5 w-3 h-3 border-t-[2.5px] border-l-[2.5px] rounded-tl-md"
                  style={{ borderColor: brandColor }}
                />
                <span
                  className="absolute -top-0.5 -right-0.5 w-3 h-3 border-t-[2.5px] border-r-[2.5px] rounded-tr-md"
                  style={{ borderColor: brandColor }}
                />
                <span
                  className="absolute -bottom-0.5 -left-0.5 w-3 h-3 border-b-[2.5px] border-l-[2.5px] rounded-bl-md"
                  style={{ borderColor: brandColor }}
                />
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-3 h-3 border-b-[2.5px] border-r-[2.5px] rounded-br-md"
                  style={{ borderColor: brandColor }}
                />

                <QRCodeSVG value={joinUrl} size={124} level="M" />
              </div>

              <h3 className="mt-2.5 text-xs font-extrabold text-[#111C16] tracking-tight">
                Scan karke loyalty card paayein
              </h3>

              {/* Reward Pill */}
              <div className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[10.5px] font-bold">
                <Gift className="w-3 h-3 shrink-0" />
                <span>{rewardSummary}</span>
              </div>

              {/* 3-Step Micro Strip */}
              <div className="mt-2.5 pt-2 border-t border-dashed border-[#DCE5DF] grid grid-cols-3 gap-1 text-[9px] font-bold text-[#4B6155]">
                <div className="bg-[#F3F7F4] rounded-md py-1 px-1">1. Scan QR</div>
                <div className="bg-[#F3F7F4] rounded-md py-1 px-1">2. Quick Join</div>
                <div className="bg-[#F3F7F4] rounded-md py-1 px-1">3. Free Reward</div>
              </div>

              <div className="mt-2.5 flex items-center justify-center gap-1 text-[10px] font-semibold text-[#6B8074]">
                <PerchBirdMark className="w-3 h-3 text-[#143628]" />
                Powered by Perch
              </div>
            </div>
          </div>

          <div className="mt-3 flex justify-center">
            <a
              href={joinUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#143628] hover:underline"
            >
              Test Customer Join Flow <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#DCE6DF] p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-extrabold text-[#111C16]">Recent Activity</h2>
              <p className="text-xs text-[#6B8074]">Latest stamps, points & rewards</p>
            </div>
            <Link
              to="/app/customers"
              className="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#F1F5F2] hover:bg-[#E4ECE6] text-[#143628] transition"
            >
              View all customers →
            </Link>
          </div>

          {recent_activity.length === 0 ? (
            <div className="py-14 text-center text-sm text-[#6B8074] bg-[#FAFBF9] rounded-2xl border border-dashed border-[#DCE6DF]">
              <Sparkles className="w-6 h-6 mx-auto mb-2 opacity-60 text-[#143628]" />
              No scans yet. Share your Counter QR or scan a customer card!
            </div>
          ) : (
            <div className="divide-y divide-[#EEF3EF]">
              {recent_activity.map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAFBF9] -mx-2 px-2 rounded-xl transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[#E7F0EA] text-[#143628] font-bold text-xs flex items-center justify-center shrink-0">
                      {item.customer_name
                        .split(' ')
                        .map((w) => w[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#111C16] truncate">
                        {item.customer_name}
                      </div>
                      <div className="text-xs text-[#6B8074]">{item.note}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        item.type === 'reward_redeemed'
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : 'bg-[#E7F0EA] text-[#143628]'
                      }`}
                    >
                      {item.type === 'reward_redeemed' ? 'Reward' : `+${item.delta}`}
                    </span>
                    <div className="text-[11px] text-[#8CA094] mt-1">
                      {new Date(item.created_at).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
