import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, Upload } from 'lucide-react';
import { apiRequest } from '../api';
import LoyaltyCardPreview from '../components/LoyaltyCardPreview';
import { PhoneWalletMockup } from '../components/PhoneMockup';
import { MerchantAvatar } from '../components/BrandLogo';

const COLOR_SWATCHES = [
  { name: 'Charcoal', hex: '#141B17' },
  { name: 'Forest', hex: '#143628' },
  { name: 'Deep Teal', hex: '#0F4C5C' },
  { name: 'Sage Slate', hex: '#3E5649' },
  { name: 'Espresso', hex: '#5C3A21' },
];

export default function CardsPage({ merchant, onLogoUpdated }) {
  const [cardType, setCardType] = useState('stamps');
  const [cardColor, setCardColor] = useState('#143628');
  const [logoUrl, setLogoUrl] = useState(null);
  const [rewardTitle, setRewardTitle] = useState('Cold Coffee');
  const [stampsRequired, setStampsRequired] = useState(10);
  const [pointsPerVisit, setPointsPerVisit] = useState(50);
  const [pointsRequired, setPointsRequired] = useState(500);
  const [levelsConfig, setLevelsConfig] = useState([
    { name: 'Bronze', min_visits: 0, perk: 'Welcome drink' },
    { name: 'Silver', min_visits: 5, perk: '5% off every order' },
    { name: 'Gold', min_visits: 12, perk: 'Free oat milk' },
  ]);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest('/api/cards/current')
      .then((card) => {
        if (!active) return;
        setCardType(card.card_type);
        setCardColor(card.card_color);
        setLogoUrl(card.logo_url || merchant?.logo_url || null);
        setRewardTitle(card.reward_title);
        setStampsRequired(card.stamps_required);
        setPointsPerVisit(card.points_per_visit);
        setPointsRequired(card.points_required);
        try {
          const parsed = JSON.parse(card.levels_config);
          if (Array.isArray(parsed) && parsed.length > 0) setLevelsConfig(parsed);
        } catch {
          // keep default
        }
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message);
      });
    return () => {
      active = false;
    };
  }, [merchant]);

  async function handleLogoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiRequest('/api/upload-logo', {
        method: 'POST',
        body: formData,
      });
      setLogoUrl(res.logo_url);
      if (onLogoUpdated) onLogoUpdated(res.logo_url);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);
    setSavedBanner(false);
    try {
      await apiRequest('/api/cards/current', {
        method: 'PUT',
        body: JSON.stringify({
          card_type: cardType,
          card_color: cardColor,
          logo_url: logoUrl,
          reward_title: rewardTitle,
          stamps_required: Number(stampsRequired),
          points_per_visit: Number(pointsPerVisit),
          points_required: Number(pointsRequired),
          levels_config: levelsConfig,
        }),
      });
      if (onLogoUpdated) onLogoUpdated(logoUrl);
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2500);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#111C16]">Card design</h1>
        <p className="text-sm text-[#5E7066] mt-1">
          Café ka logo, apne colours, aur apna reward — sab aapki marzi ka.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Designer Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 bg-white rounded-3xl border border-[#E2EAE4] p-6 md:p-8 shadow-sm space-y-6"
        >
          {/* Card Type Switcher (Stamps / Points / Levels) */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-2">
              Card Mode
            </label>
            <div className="grid grid-cols-3 gap-2 p-1 bg-[#F2F6F3] rounded-2xl">
              {[
                { id: 'stamps', label: 'Stamps' },
                { id: 'points', label: 'Points' },
                { id: 'levels', label: 'Levels' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCardType(t.id)}
                  className={`py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                    cardType === t.id
                      ? 'bg-[#143628] text-white shadow-sm'
                      : 'text-[#4B6155] hover:text-[#111C16]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Logo Upload */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-2">
              Logo
            </label>
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl border-2 border-dashed border-[#C7D6CD] bg-[#FAFBF9] flex items-center justify-center overflow-hidden">
                <MerchantAvatar
                  logoUrl={logoUrl}
                  businessName={merchant?.business_name}
                  size="lg"
                />
              </div>
              <label className="px-4 py-2.5 rounded-xl border border-[#D4DFD8] bg-white hover:bg-[#F4F7F4] text-sm font-bold text-[#111C16] inline-flex items-center gap-2 cursor-pointer transition">
                <Upload className="w-4 h-4 text-[#143628]" />
                {uploading ? 'Uploading...' : 'Upload logo'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoUpload}
                />
              </label>
            </div>
          </div>

          {/* Card Colour Swatches */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-2">
              Card Colour
            </label>
            <div className="flex items-center gap-3 flex-wrap">
              {COLOR_SWATCHES.map((swatch) => {
                const selected = cardColor.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    title={swatch.name}
                    onClick={() => setCardColor(swatch.hex)}
                    className={`w-10 h-10 rounded-full transition cursor-pointer flex items-center justify-center ${
                      selected ? 'ring-2 ring-offset-2 ring-[#143628] scale-105' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  >
                    {selected && <Check className="w-4 h-4 text-white" />}
                  </button>
                );
              })}
              <input
                type="color"
                value={cardColor}
                onChange={(e) => setCardColor(e.target.value)}
                title="Custom colour"
                className="w-10 h-10 rounded-full cursor-pointer border border-[#D4DFD8] p-0.5 bg-white"
              />
            </div>
          </div>

          {/* Reward & Rules */}
          {cardType === 'stamps' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-1.5">
                  Reward
                </label>
                <input
                  type="text"
                  required
                  value={rewardTitle}
                  onChange={(e) => setRewardTitle(e.target.value)}
                  placeholder="Cold Coffee"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] focus:outline-none focus:ring-2 focus:ring-[#143628] text-sm font-medium"
                />
                <div className="text-xs text-[#6B8074] mt-1">{stampsRequired} stamps ke baad</div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-1.5">
                  Stamps Required
                </label>
                <input
                  type="number"
                  min={3}
                  max={20}
                  value={stampsRequired}
                  onChange={(e) => setStampsRequired(Number(e.target.value))}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] focus:outline-none focus:ring-2 focus:ring-[#143628] text-sm font-medium"
                />
              </div>
            </div>
          )}

          {cardType === 'points' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-1.5">
                  Reward
                </label>
                <input
                  type="text"
                  required
                  value={rewardTitle}
                  onChange={(e) => setRewardTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-1.5">
                  Points / Visit
                </label>
                <input
                  type="number"
                  min={5}
                  max={1000}
                  value={pointsPerVisit}
                  onChange={(e) => setPointsPerVisit(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-1.5">
                  Points Goal
                </label>
                <input
                  type="number"
                  min={50}
                  max={10000}
                  value={pointsRequired}
                  onChange={(e) => setPointsRequired(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm"
                />
              </div>
            </div>
          )}

          {cardType === 'levels' && (
            <div className="space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066]">
                Bronze → Gold Tiers
              </label>
              {levelsConfig.map((lvl, i) => (
                <div key={lvl.name} className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-3 text-sm font-bold text-[#111C16]">{lvl.name}</div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      min={0}
                      value={lvl.min_visits}
                      onChange={(e) => {
                        const next = [...levelsConfig];
                        next[i] = { ...lvl, min_visits: Number(e.target.value) };
                        setLevelsConfig(next);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-xs"
                      title="Minimum visits"
                    />
                  </div>
                  <div className="col-span-6">
                    <input
                      type="text"
                      value={lvl.perk}
                      onChange={(e) => {
                        const next = [...levelsConfig];
                        next[i] = { ...lvl, perk: e.target.value };
                        setLevelsConfig(next);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-xs"
                      placeholder="Perk description"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {errorMsg}
            </div>
          )}

          <div className="flex items-center gap-4 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-sm font-bold transition cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save card'}
            </button>

            {savedBanner && (
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#143628]">
                <Check className="w-4 h-4 bg-[#E7F0EA] rounded-full p-0.5" /> Card saved
              </span>
            )}
          </div>
        </form>

        {/* Live Phone Wallet Preview */}
        <div className="lg:col-span-5 flex justify-center">
          <PhoneWalletMockup title="Wallet">
            <LoyaltyCardPreview
              businessName={merchant?.business_name || 'Nexus Café'}
              logoUrl={logoUrl}
              cardType={cardType}
              cardColor={cardColor}
              rewardTitle={rewardTitle}
              stampsRequired={stampsRequired}
              pointsRequired={pointsRequired}
              levelsConfig={levelsConfig}
              cardholderName="Aisha K."
              stampsCount={cardType === 'stamps' ? Math.min(3, stampsRequired) : 0}
              pointsBalance={320}
              tierLevel="Gold"
              passToken="aisha-nexus-demo-001"
            />
          </PhoneWalletMockup>
        </div>
      </div>
    </div>
  );
}
