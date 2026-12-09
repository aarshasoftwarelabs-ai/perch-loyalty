import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BellRing, CheckCircle2, Wallet } from 'lucide-react';
import { apiRequest } from '../api';
import { MerchantAvatar, PerchBirdMark } from '../components/BrandLogo';

export default function PublicJoinPage() {
  const { joinCode } = useParams();
  const navigate = useNavigate();
  const storageKey = `bitepass_pass_${joinCode}`;
  const [info, setInfo] = useState(null);
  const [savedPass, setSavedPass] = useState(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [optIn, setOptIn] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest(`/api/public/join/${joinCode}`)
      .then(setInfo)
      .catch((err) => setError(err.message));

    const existingToken = localStorage.getItem(storageKey);
    if (existingToken) {
      apiRequest(`/api/public/pass/${existingToken}`)
        .then(setSavedPass)
        .catch(() => {
          localStorage.removeItem(storageKey);
          setSavedPass(null);
        });
    }
  }, [joinCode, storageKey]);

  async function handleJoin(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await apiRequest(`/api/public/join/${joinCode}`, {
        method: 'POST',
        body: JSON.stringify({
          name,
          phone,
          email: email.trim() ? email.trim() : null,
          marketing_opt_in: optIn,
        }),
      });
      localStorage.setItem(storageKey, res.pass_token);
      navigate(`/pass/${res.pass_token}?checkedin=1`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickCheckIn() {
    if (!savedPass?.customer?.pass_token) return;
    setCheckingIn(true);
    setError('');
    try {
      await apiRequest(`/api/public/pass/${savedPass.customer.pass_token}/checkin`, {
        method: 'POST',
      });
      navigate(`/pass/${savedPass.customer.pass_token}?checkedin=1`);
    } catch (err) {
      setError(err.message);
    } finally {
      setCheckingIn(false);
    }
  }

  if (error && !info) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-center text-sm text-red-600">
        {error}
      </div>
    );
  }

  if (!info) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-sm text-[#5E7066]">
        Loading loyalty card...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#EEF3EF] flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-[34px] shadow-2xl overflow-hidden border border-[#DCE5DF]">
        {/* Merchant Header */}
        <div
          className="px-6 py-7 text-white flex flex-col items-center text-center"
          style={{ backgroundColor: info.card_color || '#143628' }}
        >
          <MerchantAvatar logoUrl={info.logo_url} businessName={info.business_name} size="md" />
          <div className="mt-2.5 text-lg font-extrabold tracking-tight">{info.business_name}</div>
        </div>

        {/* Returning Customer: 1-Tap Check-In (no need to re-enter phone/name) */}
        {savedPass ? (
          <div className="p-6 space-y-4 text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E7F0EA] text-[#143628] text-xs font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" /> Card Saved on This Phone
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[#111C16]">
                Welcome back, {savedPass.customer.name}!
              </h1>
              <p className="text-xs text-[#5E7066] mt-1">
                {info.card_type === 'stamps'
                  ? `Your progress: ${savedPass.customer.stamps_count}/${info.stamps_required} stamps`
                  : info.card_type === 'points'
                    ? `Your balance: ${savedPass.customer.points_balance} pts`
                    : `${savedPass.customer.tier_level} Member`}
              </p>
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs font-semibold">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={checkingIn}
              onClick={handleQuickCheckIn}
              className="w-full py-3.5 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-sm font-extrabold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60 shadow-sm"
            >
              <BellRing className="w-4 h-4" />
              {checkingIn ? 'Sending to Counter...' : 'Tap to Check-In for Stamp'}
            </button>

            <button
              type="button"
              onClick={() => navigate(`/pass/${savedPass.customer.pass_token}`)}
              className="w-full py-2.5 rounded-xl bg-[#EEF3EF] hover:bg-[#E0EAE3] text-[#143628] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5" /> View My Loyalty Pass
            </button>

            <button
              type="button"
              onClick={() => {
                localStorage.removeItem(storageKey);
                setSavedPass(null);
              }}
              className="text-[11px] font-semibold text-[#6B8074] hover:text-[#111C16] underline cursor-pointer"
            >
              Not {savedPass.customer.name}? Register another number
            </button>
          </div>
        ) : (
          /* First-time Join Form */
          <form onSubmit={handleJoin} className="p-6 space-y-4">
            <div>
              <h1 className="text-xl font-extrabold text-[#111C16]">Join our loyalty card</h1>
              <p className="text-xs text-[#5E7066] mt-1">
                {info.card_type === 'stamps'
                  ? `Har visit pe stamp. ${info.stamps_required} stamps pe ${info.reward_title}.`
                  : info.card_type === 'points'
                    ? `Har visit pe ${info.points_per_visit} points. ${info.points_required} points pe ${info.reward_title}.`
                    : 'Earn Bronze to Gold member perks on every visit.'}
              </p>
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs font-semibold">
                {error}
              </div>
            )}

            <div>
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-[#5E7066] mb-1">
                NAME
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aisha K."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm focus:outline-none focus:ring-2 focus:ring-[#143628]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-[#5E7066] mb-1">
                MOBILE / WHATSAPP NUMBER
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98765 43210"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm focus:outline-none focus:ring-2 focus:ring-[#143628]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-[#5E7066] mb-1">
                EMAIL (OPTIONAL)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aisha.k@gmail.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm focus:outline-none focus:ring-2 focus:ring-[#143628]"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[#3C5246] cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={optIn}
                onChange={(e) => setOptIn(e.target.checked)}
                className="w-4 h-4 rounded accent-[#143628]"
              />
              WhatsApp offers aur stamp updates bhejein
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#111C16] hover:bg-[#1D2D24] text-white text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              <Wallet className="w-4 h-4" />
              {submitting ? 'Adding...' : 'Add to Wallet'}
            </button>

            <div className="pt-2 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[#6B8074]">
              <PerchBirdMark className="w-3.5 h-3.5 text-[#143628]" />
              No app install needed · Powered by BitePass
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
