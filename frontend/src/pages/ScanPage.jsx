import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { AlertCircle, Camera, CameraOff, CheckCircle2, Gift, MessageCircle, Search, Stamp } from 'lucide-react';
import { apiRequest, formatWhatsAppUrl, getPublicUrl } from '../api';
import LoyaltyCardPreview from '../components/LoyaltyCardPreview';
import { PhoneWalletMockup } from '../components/PhoneMockup';

export default function ScanPage({ merchant }) {
  const [tokenInput, setTokenInput] = useState('');
  const [customers, setCustomers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [card, setCard] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null); // { type: 'success' | 'warning' | 'error', text: string }
  const [cameraOn, setCameraOn] = useState(false);
  const [loading, setLoading] = useState(false);
  const scannerRef = useRef(null);

  useEffect(() => {
    apiRequest('/api/customers')
      .then((list) => {
        setCustomers(list);
        if (list.length > 0) {
          lookupCustomer(list[0].pass_token);
        }
      })
      .catch(console.error);

    return () => {
      stopCamera();
    };
  }, []);

  async function lookupCustomer(token) {
    if (!token.trim()) return;
    setStatusMsg(null);
    try {
      const res = await apiRequest(`/api/scan/lookup?token=${encodeURIComponent(token.trim())}`);
      setSelected(res.customer);
      setCard(res.card);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  }

  async function startCamera() {
    setStatusMsg(null);
    try {
      const qr = new Html5Qrcode('perch-qr-reader');
      scannerRef.current = qr;
      setCameraOn(true);
      await qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          setTokenInput(decodedText);
          lookupCustomer(decodedText);
          stopCamera();
        },
        () => {}
      );
    } catch (err) {
      setCameraOn(false);
      setStatusMsg({
        type: 'error',
        text: 'Camera unavailable on this device. Use quick-select or paste pass token below.',
      });
    }
  }

  async function stopCamera() {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // ignore cleanup error
      }
      scannerRef.current = null;
    }
    setCameraOn(false);
  }

  async function handleStamp() {
    if (!selected) return;
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await apiRequest('/api/scan/stamp', {
        method: 'POST',
        body: JSON.stringify({ pass_token: selected.pass_token }),
      });
      setSelected(res.customer);
      setCard(res.card);
      setCustomers((prev) =>
        prev.map((c) => (c.id === res.customer.id ? res.customer : c))
      );
      const label =
        res.card.card_type === 'stamps'
          ? `Stamp added: ${res.customer.stamps_count}/${res.card.stamps_required}`
          : res.card.card_type === 'points'
            ? `Points added: ${res.customer.points_balance} pts`
            : `Visit logged · ${res.customer.tier_level}`;
      setStatusMsg({ type: 'success', text: label });
    } catch (err) {
      setStatusMsg({
        type: err.status === 409 ? 'warning' : 'error',
        text: err.message,
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleRedeem() {
    if (!selected) return;
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await apiRequest('/api/scan/redeem', {
        method: 'POST',
        body: JSON.stringify({ pass_token: selected.pass_token }),
      });
      setSelected(res.customer);
      setCustomers((prev) =>
        prev.map((c) => (c.id === res.customer.id ? res.customer : c))
      );
      setStatusMsg({ type: 'success', text: res.message });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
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
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#111C16]">Scan a card</h1>
        <p className="text-sm text-[#5E7066] mt-1">
          Customer ka card scan karo, ek click mein stamp — double stamp protection ke saath.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Scanner Box */}
          <div className="bg-white rounded-3xl border border-[#E2EAE4] p-6 shadow-sm space-y-4">
            <div className="bg-[#0F241B] rounded-2xl p-5 text-white text-center relative overflow-hidden">
              <div className="text-[11px] uppercase tracking-widest text-white/60 font-bold mb-3">
                CAMERA SCANNER
              </div>

              <div
                id="perch-qr-reader"
                className={`${cameraOn ? 'block' : 'hidden'} max-w-[280px] mx-auto rounded-xl overflow-hidden`}
              />

              {!cameraOn && (
                <div className="py-6 flex flex-col items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl border-2 border-dashed border-[#F7B955]/70 flex items-center justify-center">
                    <Camera className="w-6 h-6 text-[#F7B955]" />
                  </div>
                  <button
                    type="button"
                    onClick={startCamera}
                    className="px-4 py-2 rounded-xl bg-white text-[#143628] text-xs font-extrabold hover:bg-[#E7F0EA] transition cursor-pointer"
                  >
                    Open Camera Scanner
                  </button>
                </div>
              )}

              {cameraOn && (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="mt-3 px-3 py-1.5 rounded-lg bg-white/15 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CameraOff className="w-3.5 h-3.5" /> Stop Camera
                </button>
              )}
            </div>

            {/* Manual Lookup or Quick-Select */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                lookupCustomer(tokenInput);
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#6B8074] absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Paste pass token, mobile number, or email..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm focus:outline-none focus:ring-2 focus:ring-[#143628]"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#EEF3EF] hover:bg-[#E0EAE3] text-[#143628] text-sm font-bold cursor-pointer"
              >
                Find
              </button>
            </form>

            {/* Quick Select Cardholders */}
            {customers.length > 0 && (
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B8074] mb-2">
                  Quick Select Customer
                </div>
                <div className="flex flex-wrap gap-2">
                  {customers.slice(0, 6).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => lookupCustomer(c.pass_token)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                        selected?.id === c.id
                          ? 'bg-[#143628] text-white'
                          : 'bg-[#F1F5F2] text-[#3C5246] hover:bg-[#E2EAE4]'
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Scanned Customer Action Card */}
          {selected && card && (
            <div className="bg-white rounded-3xl border border-[#E2EAE4] p-6 shadow-sm space-y-4">
              {statusMsg && (
                <div
                  className={`p-3 rounded-xl text-sm font-bold flex items-center gap-2 ${
                    statusMsg.type === 'success'
                      ? 'bg-[#E7F0EA] text-[#143628]'
                      : statusMsg.type === 'warning'
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : 'bg-red-50 text-red-700'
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

              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#143628] text-white font-extrabold flex items-center justify-center text-base">
                    {initials}
                  </div>
                  <div>
                    <div className="text-lg font-extrabold text-[#111C16]">{selected.name}</div>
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

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleStamp}
                  className="px-5 py-3 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-60"
                >
                  <Stamp className="w-4 h-4" />
                  {card.card_type === 'points'
                    ? `+${card.points_per_visit} Points`
                    : '+1 Stamp'}
                </button>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRedeem}
                  className="px-5 py-3 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] hover:bg-[#EEF3EF] text-[#111C16] text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-60"
                >
                  <Gift className="w-4 h-4 text-[#D97706]" />
                  Give reward
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Live Customer Phone Update Preview */}
        <div className="lg:col-span-5 flex justify-center">
          <PhoneWalletMockup title="Wallet">
            {selected && card ? (
              <LoyaltyCardPreview
                businessName={merchant?.business_name || 'Nexus Café'}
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
            ) : (
              <div className="text-center text-xs text-[#6B8074] py-16">
                Scan or select a cardholder to preview live card updates.
              </div>
            )}
          </PhoneWalletMockup>
        </div>
      </div>
    </div>
  );
}
