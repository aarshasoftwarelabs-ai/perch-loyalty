import React, { useEffect, useState } from 'react';
import { Check, MapPin } from 'lucide-react';
import { apiRequest } from '../api';
import { PhoneLockScreenMockup } from '../components/PhoneMockup';

export default function ShopsPage({ merchant }) {
  const [name, setName] = useState(merchant?.business_name || 'Nexus Café');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState(23.0301);
  const [longitude, setLongitude] = useState(72.5594);
  const [radiusMeters, setRadiusMeters] = useState(150);
  const [nearbyEnabled, setNearbyEnabled] = useState(true);
  const [nearbyMessage, setNearbyMessage] = useState('Paas hi ho? Aaj ki coffee pe stamp pakka.');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    apiRequest('/api/shops/current')
      .then((shop) => {
        setName(shop.name);
        setAddress(shop.address);
        setLatitude(shop.latitude);
        setLongitude(shop.longitude);
        setRadiusMeters(shop.radius_meters);
        setNearbyEnabled(shop.nearby_enabled);
        setNearbyMessage(shop.nearby_message);
      })
      .catch(console.error);
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await apiRequest('/api/shops/current', {
        method: 'PUT',
        body: JSON.stringify({
          name,
          address,
          latitude: Number(latitude),
          longitude: Number(longitude),
          radius_meters: Number(radiusMeters),
          nearby_enabled: nearbyEnabled,
          nearby_message: nearbyMessage,
        }),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#111C16]">Shops - Geopush</h1>
        <p className="text-sm text-[#5E7066] mt-1">
          Jab customer café ke paas se guzarta hai, card khud yaad dila deta hai.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 bg-white rounded-3xl border border-[#E2EAE4] p-6 shadow-sm space-y-5"
        >
          {/* Stylized Map Grid matching Perch Geopush Screen */}
          <div className="relative h-56 rounded-2xl bg-[#E7EFEA] border border-[#D4DFD8] overflow-hidden flex items-center justify-center">
            <div
              className="absolute inset-0 opacity-40"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #C6D6CC 1px, transparent 1px), linear-gradient(to bottom, #C6D6CC 1px, transparent 1px)',
                backgroundSize: '32px 32px',
              }}
            />
            <div className="w-36 h-36 rounded-full bg-[#143628]/15 border border-[#143628]/30 flex items-center justify-center relative animate-pulse">
              <div className="flex flex-col items-center">
                <div className="w-10 h-10 rounded-full bg-[#143628] text-white flex items-center justify-center shadow-lg">
                  <MapPin className="w-5 h-5" />
                </div>
                <span className="mt-1.5 px-2.5 py-0.5 rounded-full bg-white text-[#111C16] text-xs font-bold shadow">
                  {name} · {radiusMeters}m
                </span>
              </div>
            </div>
          </div>

          {/* Nearby Message Toggle */}
          <div className="p-4 rounded-2xl bg-[#FAFBF9] border border-[#E2EAE4] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#5E7066]">
                NEARBY MESSAGE
              </span>
              <button
                type="button"
                onClick={() => setNearbyEnabled(!nearbyEnabled)}
                className={`w-12 h-6 rounded-full transition p-0.5 cursor-pointer ${
                  nearbyEnabled ? 'bg-[#143628]' : 'bg-gray-300'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    nearbyEnabled ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <input
              type="text"
              maxLength={150}
              value={nearbyMessage}
              onChange={(e) => setNearbyMessage(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-[#D4DFD8] bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#143628]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-1">
                Shop Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-1">
                Geofence Radius (m)
              </label>
              <input
                type="number"
                min={50}
                max={2000}
                value={radiusMeters}
                onChange={(e) => setRadiusMeters(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-1">
                Latitude
              </label>
              <input
                type="number"
                step="0.0001"
                value={latitude}
                onChange={(e) => setLatitude(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-1">
                Longitude
              </label>
              <input
                type="number"
                step="0.0001"
                value={longitude}
                onChange={(e) => setLongitude(Number(e.target.value))}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-sm font-bold cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Geopush'}
            </button>
            {saved && (
              <span className="inline-flex items-center gap-1 text-sm font-bold text-[#143628]">
                <Check className="w-4 h-4" /> Saved
              </span>
            )}
          </div>
        </form>

        <div className="lg:col-span-5 flex justify-center">
          <PhoneLockScreenMockup
            businessName={name}
            logoUrl={merchant?.logo_url}
            notificationBody={nearbyEnabled ? nearbyMessage : ''}
            isNearby={nearbyEnabled}
          />
        </div>
      </div>
    </div>
  );
}
