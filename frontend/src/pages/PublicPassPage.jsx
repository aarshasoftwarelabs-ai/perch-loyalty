import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Code2,
  Gift,
  MapPin,
  RefreshCw,
  Smartphone,
  Stamp,
  X,
} from 'lucide-react';
import { apiRequest, getToken } from '../api';
import LoyaltyCardPreview from '../components/LoyaltyCardPreview';

export default function PublicPassPage() {
  const { passToken } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [stubModal, setStubModal] = useState(null); // { title, payload }
  const [nearbyToast, setNearbyToast] = useState(false);
  const [loggedMerchant, setLoggedMerchant] = useState(null);
  const [staffBusy, setStaffBusy] = useState(false);
  const [staffStatus, setStaffStatus] = useState(null);

  async function fetchPass() {
    try {
      const res = await apiRequest(`/api/public/pass/${passToken}`);
      setData(res);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    if (getToken()) {
      apiRequest('/api/auth/me')
        .then(setLoggedMerchant)
        .catch(() => setLoggedMerchant(null));
    }
  }, []);

  useEffect(() => {
    fetchPass();
    const interval = setInterval(fetchPass, 4000);
    return () => clearInterval(interval);
  }, [passToken]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-sm text-red-600">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-sm text-[#5E7066]">
        Loading your Wallet pass...
      </div>
    );
  }

  const { customer, card, merchant, shop, messages, wallet_stubs } = data;
  const isOwnerStaff = loggedMerchant && loggedMerchant.slug === merchant.slug;
  const canRedeem =
    (card.card_type === 'stamps' && customer.stamps_count >= card.stamps_required) ||
    (card.card_type === 'points' && customer.points_balance >= card.points_required);

  async function handleStaffStamp() {
    setStaffBusy(true);
    setStaffStatus(null);
    try {
      const res = await apiRequest('/api/scan/stamp', {
        method: 'POST',
        body: JSON.stringify({ pass_token: customer.pass_token }),
      });
      await fetchPass();
      const label =
        res.card.card_type === 'stamps'
          ? `Stamp added: ${res.customer.stamps_count}/${res.card.stamps_required}`
          : res.card.card_type === 'points'
            ? `Points added: ${res.customer.points_balance} pts`
            : `Visit logged · ${res.customer.tier_level}`;
      setStaffStatus({ type: 'success', text: label });
    } catch (err) {
      setStaffStatus({
        type: err.status === 409 ? 'warning' : 'error',
        text: err.message,
      });
    } finally {
      setStaffBusy(false);
    }
  }

  async function handleStaffRedeem() {
    setStaffBusy(true);
    setStaffStatus(null);
    try {
      const res = await apiRequest('/api/scan/redeem', {
        method: 'POST',
        body: JSON.stringify({ pass_token: customer.pass_token }),
      });
      await fetchPass();
      setStaffStatus({ type: 'success', text: res.message });
    } catch (err) {
      setStaffStatus({ type: 'error', text: err.message });
    } finally {
      setStaffBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#EEF3EF] py-6 px-4">
      <div className="max-w-sm mx-auto space-y-4">
        {/* Merchant Staff Quick-Stamp Bar (only visible when shop owner/staff is logged in) */}
        {isOwnerStaff && (
          <div className="bg-white rounded-2xl border border-[#C6DBD0] p-3.5 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#143628]">
                Staff Quick Action · {merchant.business_name}
              </span>
            </div>
            {staffStatus && (
              <div
                className={`p-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                  staffStatus.type === 'success'
                    ? 'bg-[#E7F0EA] text-[#143628]'
                    : 'bg-red-50 text-red-700'
                }`}
              >
                {staffStatus.type === 'success' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                )}
                {staffStatus.text}
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={staffBusy}
                onClick={handleStaffStamp}
                className="flex-1 py-2.5 px-3 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Stamp className="w-3.5 h-3.5" />
                {card.card_type === 'points' ? `+${card.points_per_visit} Points` : '+1 Stamp'}
              </button>
              {canRedeem && (
                <button
                  type="button"
                  disabled={staffBusy}
                  onClick={handleStaffRedeem}
                  className="py-2.5 px-3 rounded-xl bg-[#F7B955] hover:bg-[#eab04c] text-[#111C16] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Gift className="w-3.5 h-3.5" /> Redeem
                </button>
              )}
            </div>
          </div>
        )}
        {/* Simulated Geopush Banner */}
        {nearbyToast && shop?.nearby_enabled && (
          <div className="bg-white rounded-2xl p-3.5 shadow-lg border border-[#D4DFD8] flex items-start justify-between gap-2 animate-bounce">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#FEF3C7] text-[#92400E] flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-extrabold text-[#111C16]">
                  {merchant.business_name} · Nearby
                </div>
                <div className="text-xs text-[#4B6155] mt-0.5">{shop.nearby_message}</div>
              </div>
            </div>
            <button onClick={() => setNearbyToast(false)} className="text-gray-400">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Wallet Header */}
        <div className="flex items-center justify-between px-1">
          <h1 className="text-2xl font-extrabold text-[#111C16] tracking-tight">Wallet</h1>
          <button
            onClick={fetchPass}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#143628] bg-white px-3 py-1.5 rounded-full border border-[#D4DFD8] cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" /> Live Sync
          </button>
        </div>

        {/* Main Loyalty Card */}
        <LoyaltyCardPreview
          businessName={merchant.business_name}
          logoUrl={merchant.logo_url}
          cardType={card.card_type}
          cardColor={card.card_color}
          rewardTitle={card.reward_title}
          stampsRequired={card.stamps_required}
          pointsRequired={card.points_required}
          levelsConfig={card.levels_config}
          cardholderName={customer.name}
          stampsCount={customer.stamps_count}
          pointsBalance={customer.points_balance}
          tierLevel={customer.tier_level}
          lastVisitLabel={
            customer.last_visit_at
              ? new Date(customer.last_visit_at).toLocaleDateString()
              : 'New'
          }
          passToken={customer.pass_token}
        />

        {/* Google / Apple Wallet Stub Buttons */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() =>
              setStubModal({
                title: 'Google Wallet Pass Stub',
                payload: wallet_stubs.google,
              })
            }
            className="py-2.5 px-3 rounded-xl bg-[#111C16] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#1D2D24]"
          >
            <Smartphone className="w-3.5 h-3.5" /> Google Wallet
          </button>
          <button
            onClick={() =>
              setStubModal({
                title: 'Apple Wallet (.pkpass) Stub',
                payload: wallet_stubs.apple,
              })
            }
            className="py-2.5 px-3 rounded-xl bg-white border border-[#D4DFD8] text-[#111C16] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#F7FAF8]"
          >
            <Code2 className="w-3.5 h-3.5" /> Apple Wallet
          </button>
        </div>

        {/* Nearby Geopush Simulation */}
        {shop?.nearby_enabled && (
          <button
            onClick={() => setNearbyToast(true)}
            className="w-full py-2.5 px-4 rounded-xl bg-[#FEF3C7] text-[#92400E] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer hover:bg-[#FDE68A]"
          >
            <MapPin className="w-3.5 h-3.5" /> Simulate Walking Near {shop.name}
          </button>
        )}

        {/* Latest Offers from Merchant */}
        <div className="bg-white rounded-2xl border border-[#DCE5DF] p-4 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#5E7066]">
            <Bell className="w-3.5 h-3.5 text-[#143628]" /> Offers & Updates
          </div>
          {messages.length === 0 ? (
            <p className="text-xs text-[#6B8074]">No offers right now.</p>
          ) : (
            <div className="space-y-2">
              {messages.map((m) => (
                <div key={m.id} className="p-2.5 rounded-xl bg-[#F6F8F6] text-xs text-[#111C16]">
                  <div className="font-bold text-[#143628]">{m.title}</div>
                  <div className="mt-0.5 text-[#3C5246]">{m.body}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Wallet Stub Payload Modal */}
      {stubModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-[#111C16]">{stubModal.title}</h3>
              <button
                onClick={() => setStubModal(null)}
                className="p-1 rounded-lg hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#5E7066]">{stubModal.payload.instructions}</p>
            <pre className="bg-[#0F1713] text-[#D1FAE5] text-[11px] p-3 rounded-xl overflow-auto max-h-64">
              {JSON.stringify(stubModal.payload, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
