import React, { useEffect, useState } from 'react';
import { Award, Check, Palette, Sparkles, Stamp, Trash2, Upload } from 'lucide-react';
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

const TIER_BADGES = {
  Bronze: 'bg-[#FDE8D7] text-[#8A4B16]',
  Silver: 'bg-[#E6ECE8] text-[#35463D]',
  Gold: 'bg-[#FEF3C7] text-[#92400E]',
};

export default function CardsPage({ merchant }) {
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

  useEffect(() => {
    apiRequest('/api/cards/current')
      .then((card) => {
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
      .catch(console.error);
  }, [merchant]);

  async function handleLogoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiRequest('/api/upload-logo', {
        method: 'POST',
        body: formData,
      });
      setLogoUrl(res.logo_url);
    } catch (err) {
      alert(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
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
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2500);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E7F0EA] text-[#143628] text-[11px] font-bold uppercase tracking-wider mb-2">
            <Palette className="w-3 h-3" /> Loyalty Card Studio
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111C16]">
            Card design
          </h1>
          <p className="text-sm text-[#5E7066] mt-1">
            Café ka logo, apne colours, aur apna reward — sab aapki marzi ka.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Designer Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 bg-white rounded-3xl border border-[#DCE6DF] p-6 md:p-7 shadow-sm space-y-6"
        >
          {/* Card Type Switcher (Stamps / Points / Levels) */}
          <div>
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#5E7066] mb-2.5">
              1 · Select Card Mode
            </label>
            <div className="grid grid-cols-3 gap-2.5 p-1.5 bg-[#F2F6F3] rounded-2xl border border-[#E5EDE7]">
              {[
                { id: 'stamps', label: 'Stamps', sub: 'Punch card', icon: Stamp },
                { id: 'points', label: 'Points', sub: 'Earn & burn', icon: Sparkles },
                { id: 'levels', label: 'Levels', sub: 'VIP tiers', icon: Award },
              ].map((t) => {
                const Icon = t.icon;
                const active = cardType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCardType(t.id)}
                    className={`py-2.5 px-3 rounded-xl text-left transition cursor-pointer flex items-center gap-2.5 ${
                      active
                        ? 'bg-[#143628] text-white shadow-sm shadow-[#143628]/20'
                        : 'text-[#4B6155] hover:bg-white/70 hover:text-[#111C16]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#F7B955]' : ''}`} />
                    <div className="min-w-0">
                      <div className="text-sm font-bold leading-tight">{t.label}</div>
                      <div
                        className={`text-[10px] truncate ${
                          active ? 'text-white/75' : 'text-[#6B8074]'
                        }`}
                      >
                        {t.sub}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Brand Logo + Card Colour */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[#F8FAF8] border border-[#E5EDE7]">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#5E7066] mb-3">
                2 · Brand Logo
              </label>
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl border border-[#D4DFD8] bg-white flex items-center justify-center overflow-hidden shadow-xs shrink-0">
                  <MerchantAvatar
                    logoUrl={logoUrl}
                    businessName={merchant?.business_name}
                    size="lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <label className="px-3.5 py-2 rounded-xl border border-[#D4DFD8] bg-white hover:bg-[#EFF4F0] text-xs font-bold text-[#111C16] inline-flex items-center gap-1.5 cursor-pointer transition shadow-2xs">
                      <Upload className="w-3.5 h-3.5 text-[#143628]" />
                      {uploading ? 'Uploading...' : 'Upload logo'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleLogoUpload}
                      />
                    </label>
                    {logoUrl && (
                      <button
                        type="button"
                        onClick={() => setLogoUrl('')}
                        title="Remove logo"
                        className="p-2 rounded-xl border border-[#E5EDE7] bg-white hover:bg-red-50 text-[#6B8074] hover:text-red-600 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="text-[10px] text-[#6B8074]">PNG, JPG or SVG · Max 2MB</div>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#F8FAF8] border border-[#E5EDE7]">
              <div className="flex items-center justify-between mb-3">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#5E7066]">
                  3 · Card Colour
                </label>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-white border border-[#DCE6DF] text-[#3C5246]">
                  {cardColor.toUpperCase()}
                </span>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap pt-1">
                {COLOR_SWATCHES.map((swatch) => {
                  const selected = cardColor.toLowerCase() === swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      title={swatch.name}
                      onClick={() => setCardColor(swatch.hex)}
                      className={`w-9 h-9 rounded-full transition cursor-pointer flex items-center justify-center ${
                        selected
                          ? 'ring-2 ring-offset-2 ring-[#143628] scale-105'
                          : 'hover:scale-105'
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
                  className="w-9 h-9 rounded-full cursor-pointer border border-[#D4DFD8] p-0.5 bg-white"
                />
              </div>
            </div>
          </div>

          {/* Reward & Rules */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#F8FAF8] border border-[#E5EDE7]">
            {cardType === 'stamps' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#5E7066] mb-1.5">
                    4 · Free Reward Title
                  </label>
                  <input
                    type="text"
                    required
                    value={rewardTitle}
                    onChange={(e) => setRewardTitle(e.target.value)}
                    placeholder="Cold Coffee"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#D4DFD8] bg-white focus:outline-none focus:ring-2 focus:ring-[#143628] text-sm font-medium"
                  />
                  <div className="text-[11px] text-[#6B8074] mt-1.5">
                    Unlocked after {stampsRequired} stamps
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#5E7066] mb-1.5">
                    Stamps Required
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={20}
                    value={stampsRequired}
                    onChange={(e) => setStampsRequired(Number(e.target.value))}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#D4DFD8] bg-white focus:outline-none focus:ring-2 focus:ring-[#143628] text-sm font-semibold"
                  />
                  <div className="text-[11px] text-[#6B8074] mt-1.5">Between 3 and 20 stamps</div>
                </div>
              </div>
            )}

            {cardType === 'points' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#5E7066] mb-1.5">
                    4 · Reward Title
                  </label>
                  <input
                    type="text"
                    required
                    value={rewardTitle}
                    onChange={(e) => setRewardTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4DFD8] bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#143628]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#5E7066] mb-1.5">
                    Points / Visit
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={1000}
                    value={pointsPerVisit}
                    onChange={(e) => setPointsPerVisit(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4DFD8] bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#143628]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#5E7066] mb-1.5">
                    Points Goal
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={10000}
                    value={pointsRequired}
                    onChange={(e) => setPointsRequired(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#D4DFD8] bg-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#143628]"
                  />
                </div>
              </div>
            )}

            {cardType === 'levels' && (
              <div className="space-y-3">
                <div className="grid grid-cols-12 gap-2 items-center text-[10px] font-extrabold uppercase tracking-wider text-[#6B8074] px-1">
                  <div className="col-span-3">4 · Tier</div>
                  <div className="col-span-3">Min Visits</div>
                  <div className="col-span-6">Member Perk</div>
                </div>
                {levelsConfig.map((lvl, i) => (
                  <div
                    key={lvl.name}
                    className="grid grid-cols-12 gap-2.5 items-center bg-white p-2 rounded-xl border border-[#E5EDE7]"
                  >
                    <div className="col-span-3 pl-1">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                          TIER_BADGES[lvl.name] || 'bg-[#E7F0EA] text-[#143628]'
                        }`}
                      >
                        {lvl.name}
                      </span>
                    </div>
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
                        className="w-full px-3 py-2 rounded-lg border border-[#D4DFD8] bg-[#FAFBF9] text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#143628]"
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
                        className="w-full px-3 py-2 rounded-lg border border-[#D4DFD8] bg-[#FAFBF9] text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#143628]"
                        placeholder="Perk description"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-4">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-3 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-sm font-bold transition cursor-pointer disabled:opacity-60 shadow-sm shadow-[#143628]/20"
              >
                {saving ? 'Saving...' : 'Save card'}
              </button>

              {savedBanner && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E7F0EA] text-xs font-bold text-[#143628]">
                  <Check className="w-3.5 h-3.5" /> Card saved
                </span>
              )}
            </div>
            <span className="hidden sm:inline text-xs text-[#6B8074]">
              Syncs instantly to all passes
            </span>
          </div>
        </form>

        {/* Live Phone Wallet Preview */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center relative py-2">
          <div
            className="absolute inset-x-10 inset-y-8 rounded-full blur-3xl opacity-20 pointer-events-none"
            style={{ backgroundColor: cardColor }}
          />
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
