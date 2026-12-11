import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Gift,
  MessageCircle,
  RefreshCw,
  Search,
  Stamp,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { apiRequest, formatWhatsAppUrl, getPublicUrl } from '../api';
import LoyaltyCardPreview from '../components/LoyaltyCardPreview';
import { PhoneWalletMockup } from '../components/PhoneMockup';

function playCheckinChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1046.5, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch {
    // Ignore autoplay restriction before user interaction
  }
}

function formatTimeAgo(iso) {
  if (!iso) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

export default function ScanPage({ merchant }) {
  const [searchText, setSearchText] = useState('');
  const [customers, setCustomers] = useState([]);
  const [checkins, setCheckins] = useState([]);
  const [selected, setSelected] = useState(null);
  const [card, setCard] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null);
  const [loadingId, setLoadingId] = useState(null);
  const [soundOn, setSoundOn] = useState(true);

  const seenCheckinIdsRef = useRef(new Set());
  const firstLoadRef = useRef(true);
  const soundOnRef = useRef(true);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  const fetchCheckins = useCallback(async () => {
    try {
      const res = await apiRequest('/api/checkins');
      const list = res.checkins || [];
      if (res.card) {
        setCard((prev) => prev || res.card);
      }

      if (firstLoadRef.current) {
        for (const item of list) seenCheckinIdsRef.current.add(item.id);
        firstLoadRef.current = false;
        if (list.length > 0) {
          setSelected((prev) => prev || list[0].customer);
        }
      } else {
        let hasNew = false;
        for (const item of list) {
          if (!seenCheckinIdsRef.current.has(item.id)) {
            seenCheckinIdsRef.current.add(item.id);
            hasNew = true;
          }
        }
        if (hasNew) {
          if (soundOnRef.current) playCheckinChime();
          if (list.length > 0) {
            setSelected(list[0].customer);
          }
        }
      }

      setCheckins(list);
    } catch {
      // Ignore silent polling errors
    }
  }, []);

  const fetchCustomers = useCallback(async (q = '') => {
    try {
      const list = await apiRequest(`/api/customers?q=${encodeURIComponent(q.trim())}`);
      setCustomers(list);
      setSelected((prev) => prev || (list.length > 0 ? list[0] : null));
    } catch {
      // Ignore silent search errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest('/api/cards/current')
      .then((c) => {
        if (active) setCard(c);
      })
      .catch(() => {});
    const initTimer = setTimeout(() => {
      if (active) {
        fetchCheckins();
        fetchCustomers('');
      }
    }, 0);
    const interval = setInterval(fetchCheckins, 3000);
    return () => {
      active = false;
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, [fetchCheckins, fetchCustomers]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCustomers(searchText);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchText, fetchCustomers]);

  async function handleStampCustomer(cust) {
    if (!cust) return;
    setLoadingId(cust.id);
    setStatusMsg(null);
    setSelected(cust);
    try {
      const res = await apiRequest('/api/scan/stamp', {
        method: 'POST',
        body: JSON.stringify({ pass_token: cust.pass_token }),
      });
      setSelected(res.customer);
      setCard(res.card);
      setCustomers((prev) => prev.map((c) => (c.id === res.customer.id ? res.customer : c)));
      await fetchCheckins();
      const label =
        res.card.card_type === 'stamps'
          ? `${res.customer.name}: ${res.customer.stamps_count}/${res.card.stamps_required} stamps`
          : res.card.card_type === 'points'
            ? `${res.customer.name}: ${res.customer.points_balance} pts`
            : `${res.customer.name}: ${res.customer.tier_level}`;
      setStatusMsg({ type: 'success', text: `Stamped! ${label}` });
    } catch (err) {
      setStatusMsg({
        type: err.status === 409 ? 'warning' : 'error',
        text: err.message,
      });
    } finally {
      setLoadingId(null);
    }
  }

  async function handleRedeemCustomer(cust) {
    if (!cust) return;
    setLoadingId(cust.id);
    setStatusMsg(null);
    setSelected(cust);
    try {
      const res = await apiRequest('/api/scan/redeem', {
        method: 'POST',
        body: JSON.stringify({ pass_token: cust.pass_token }),
      });
      setSelected(res.customer);
      setCustomers((prev) => prev.map((c) => (c.id === res.customer.id ? res.customer : c)));
      await fetchCheckins();
      setStatusMsg({ type: 'success', text: `${res.customer.name}: ${res.message}` });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setLoadingId(null);
    }
  }

  async function handleDismissCheckin(checkinId) {
    try {
      await apiRequest(`/api/checkins/${checkinId}`, { method: 'DELETE' });
      setCheckins((prev) => prev.filter((item) => item.id !== checkinId));
    } catch {
      // ignore
    }
  }

  function isEligibleForReward(cust) {
    if (!cust || !card) return false;
    return (
      (card.card_type === 'stamps' && cust.stamps_count >= card.stamps_required) ||
      (card.card_type === 'points' && cust.points_balance >= card.points_required)
    );
  }

  const initials = selected
    ? selected.name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111C16]">
            Live Check-Ins & Stamps
          </h1>
          <p className="text-sm text-[#5E7066] mt-1">
            Customer phone pe Check-In karega aur naam seedha yahan aayega — 1 click mein stamp dein.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border cursor-pointer ${
              soundOn
                ? 'bg-[#E7F0EA] text-[#143628] border-[#C6DBD0]'
                : 'bg-white text-[#5E7066] border-[#DCE5DF]'
            }`}
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            {soundOn ? 'Sound On' : 'Muted'}
          </button>
          <button
            type="button"
            onClick={fetchCheckins}
            className="px-3 py-2 rounded-xl bg-white border border-[#DCE5DF] hover:bg-[#F3F7F4] text-[#143628] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          {statusMsg && (
            <div
              className={`p-3.5 rounded-2xl text-sm font-bold flex items-center gap-2 border ${
                statusMsg.type === 'success'
                  ? 'bg-[#E7F0EA] text-[#143628] border-[#C6DBD0]'
                  : statusMsg.type === 'warning'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-red-50 text-red-700 border-red-200'
              }`}
            >
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              {statusMsg.text}
            </div>
          )}

          {/* Live Check-In Queue */}
          <div className="bg-white rounded-3xl border border-[#E2EAE4] p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#143628]">
                  Live Counter Queue
                </h2>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#E7F0EA] text-[#143628]">
                {checkins.length} waiting
              </span>
            </div>

            {checkins.length === 0 ? (
              <div className="rounded-2xl bg-[#FAFBF9] border border-dashed border-[#D4DFD8] p-6 text-center space-y-2">
                <BellRing className="w-6 h-6 text-[#5E7066] mx-auto opacity-75" />
                <div className="text-sm font-bold text-[#111C16]">No pending check-ins right now</div>
                <p className="text-xs text-[#6B8074] max-w-md mx-auto">
                  When a customer scans your Counter QR or taps <strong>Check-In at Counter</strong> on
                  their phone, they appear here automatically — no camera scan needed.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {checkins.map((item) => {
                  const cust = item.customer;
                  const eligible = isEligibleForReward(cust);
                  const busy = loadingId === cust.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelected(cust)}
                      className={`p-4 rounded-2xl border transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        selected?.id === cust.id
                          ? 'bg-[#F3F8F5] border-[#143628]'
                          : 'bg-[#FAFBF9] border-[#E2EAE4] hover:border-[#B7CCC0]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-full bg-[#143628] text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                          {cust.name
                            .split(' ')
                            .map((w) => w[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="font-extrabold text-[#111C16] truncate">{cust.name}</div>
                          <div className="text-xs text-[#5E7066] truncate">
                            {cust.phone || cust.email || 'Member'} · {formatTimeAgo(item.created_at)}
                          </div>
                          {card && (
                            <div className="text-[11px] font-bold text-[#143628] mt-0.5">
                              {card.card_type === 'stamps'
                                ? `${cust.stamps_count}/${card.stamps_required} stamps`
                                : card.card_type === 'points'
                                  ? `${cust.points_balance}/${card.points_required} pts`
                                  : `${cust.tier_level} · ${cust.visits_count} visits`}
                            </div>
                          )}
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-2 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleStampCustomer(cust)}
                          className="px-4 py-2 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <Stamp className="w-3.5 h-3.5" />
                          {card?.card_type === 'points' ? `+${card.points_per_visit} Pts` : '+1 Stamp'}
                        </button>
                        {eligible && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRedeemCustomer(cust)}
                            className="px-3 py-2 rounded-xl bg-[#F7B955] hover:bg-[#eab04c] text-[#111C16] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                          >
                            <Gift className="w-3.5 h-3.5" /> Reward
                          </button>
                        )}
                        <button
                          type="button"
                          title="Dismiss"
                          onClick={() => handleDismissCheckin(item.id)}
                          className="p-2 rounded-xl text-[#6B8074] hover:bg-gray-200/70 hover:text-[#111C16] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Instant Search & Quick Select (if customer doesn't have phone out) */}
          <div className="bg-white rounded-3xl border border-[#E2EAE4] p-6 shadow-sm space-y-4">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#5E7066]">
              Quick Find by Name or Last 4 Digits
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#6B8074] absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Type customer name, mobile digits, or email..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm focus:outline-none focus:ring-2 focus:ring-[#143628]"
              />
            </div>

            {customers.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {customers.slice(0, 8).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelected(c);
                      setStatusMsg(null);
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                      selected?.id === c.id
                        ? 'bg-[#143628] text-white'
                        : 'bg-[#F1F5F2] text-[#3C5246] hover:bg-[#E2EAE4]'
                    }`}
                  >
                    {c.name}
                    {c.phone ? ` · ${c.phone.slice(-4)}` : ''}
                  </button>
                ))}
              </div>
            )}

            {selected && card && (
              <div className="pt-3 border-t border-[#EEF3EF] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-[#143628] text-white font-extrabold flex items-center justify-center">
                      {initials}
                    </div>
                    <div>
                      <div className="text-base font-extrabold text-[#111C16]">{selected.name}</div>
                      <div className="text-xs text-[#6B8074]">
                        {card.card_type === 'stamps'
                          ? `Stamp card · ${selected.stamps_count}/${card.stamps_required}`
                          : card.card_type === 'points'
                            ? `Points card · ${selected.points_balance}/${card.points_required}`
                            : `${selected.tier_level} member · ${selected.visits_count} visits`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {selected.phone && (
                      <a
                        href={formatWhatsAppUrl(
                          selected.phone,
                          `Hi ${selected.name}! Thanks for visiting ${merchant?.business_name || 'us'}. Your updated BitePass card: ${getPublicUrl(
                            `/pass/${selected.pass_token}`
                          )}`
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                      </a>
                    )}
                    <a
                      href={getPublicUrl(`/pass/${selected.pass_token}`)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-bold text-[#143628] hover:underline"
                    >
                      Open Live Pass ↗
                    </a>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={loadingId === selected.id}
                    onClick={() => handleStampCustomer(selected)}
                    className="px-5 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-60"
                  >
                    <Stamp className="w-4 h-4" />
                    {card.card_type === 'points' ? `+${card.points_per_visit} Points` : '+1 Stamp'}
                  </button>

                  <button
                    type="button"
                    disabled={loadingId === selected.id}
                    onClick={() => handleRedeemCustomer(selected)}
                    className="px-5 py-2.5 rounded-xl bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-60"
                  >
                    <Gift className="w-4 h-4" /> Give reward
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Live Card Preview */}
        <div className="lg:col-span-5 flex justify-center">
          {selected && card ? (
            <PhoneWalletMockup>
              <LoyaltyCardPreview
                businessName={merchant?.business_name}
                logoUrl={card.logo_url || merchant?.logo_url}
                cardType={card.card_type}
                cardColor={card.card_color}
                rewardTitle={card.reward_title}
                stampsRequired={card.stamps_required}
                pointsRequired={card.points_required}
                levelsConfig={card.levels_config}
                cardholderName={selected.name}
                stampsCount={selected.stamps_count}
                pointsBalance={selected.points_balance}
                tierLevel={selected.tier_level}
                passToken={selected.pass_token}
              />
            </PhoneWalletMockup>
          ) : (
            <PhoneWalletMockup>
              <LoyaltyCardPreview businessName={merchant?.business_name} />
            </PhoneWalletMockup>
          )}
        </div>
      </div>
    </div>
  );
}
