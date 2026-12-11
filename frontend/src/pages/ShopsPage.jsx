import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, ExternalLink, Loader2, MapPin } from 'lucide-react';
import { apiRequest } from '../api';
import { PhoneLockScreenMockup } from '../components/PhoneMockup';
import ShopMapPicker from '../components/ShopMapPicker';
import { resolveArcgisCandidate, searchPlacesFuzzy } from '../utils/mapSearch';

export default function ShopsPage({ merchant }) {
  const [name, setName] = useState(merchant?.business_name || 'Nexus Café');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState(23.0225);
  const [longitude, setLongitude] = useState(72.5714);
  const [latInput, setLatInput] = useState('23.0225');
  const [lngInput, setLngInput] = useState('72.5714');
  const [radiusMeters, setRadiusMeters] = useState(150);
  const [nearbyEnabled, setNearbyEnabled] = useState(true);
  const [nearbyMessage, setNearbyMessage] = useState('Paas hi ho? Aaj ki coffee pe stamp pakka.');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [locatingAddr, setLocatingAddr] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    apiRequest('/api/shops/current')
      .then((shop) => {
        setName(shop.name);
        setAddress(shop.address || '');
        setLatitude(shop.latitude);
        setLongitude(shop.longitude);
        setLatInput(String(shop.latitude));
        setLngInput(String(shop.longitude));
        setRadiusMeters(shop.radius_meters);
        setNearbyEnabled(shop.nearby_enabled);
        setNearbyMessage(shop.nearby_message);
      })
      .catch((err) => setErrorMsg(err.message));
  }, []);

  function syncCoords(newLat, newLng) {
    setLatitude(newLat);
    setLongitude(newLng);
    setLatInput(String(newLat));
    setLngInput(String(newLng));
  }

  function handleLatChange(val) {
    setLatInput(val);
    const parsed = Number(val);
    if (val.trim() !== '' && Number.isFinite(parsed) && parsed >= -90 && parsed <= 90) {
      setLatitude(parsed);
    }
  }

  function handleLngChange(val) {
    setLngInput(val);
    const parsed = Number(val);
    if (val.trim() !== '' && Number.isFinite(parsed) && parsed >= -180 && parsed <= 180) {
      setLongitude(parsed);
    }
  }

  async function handleLocateAddress() {
    const q = address.trim();
    if (!q) {
      setErrorMsg('Please enter a shop address first.');
      return;
    }
    setErrorMsg('');
    setLocatingAddr(true);
    try {
      const matches = await searchPlacesFuzzy(q, latitude, longitude);
      if (matches.length === 0) {
        setErrorMsg('Address not found on map. Try "Area, City" (e.g. "Dabholi, Surat") or click on the map.');
        return;
      }
      let lat = matches[0].lat;
      let lng = matches[0].lng;
      if (matches[0].source === 'arcgis' && matches[0].magicKey) {
        const resolved = await resolveArcgisCandidate(matches[0]);
        if (resolved) {
          lat = resolved.lat;
          lng = resolved.lng;
        }
      }
      if (Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
        syncCoords(Number(Number(lat).toFixed(6)), Number(Number(lng).toFixed(6)));
      }
    } catch {
      setErrorMsg('Could not locate address right now. Try searching inside the map box.');
    } finally {
      setLocatingAddr(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setErrorMsg('');
    setSaved(false);

    const parsedLat = Number(latInput);
    const parsedLng = Number(lngInput);
    const parsedRadius = Number(radiusMeters);

    if (!name.trim()) {
      setErrorMsg('Please enter a shop name.');
      return;
    }
    if (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90) {
      setErrorMsg('Latitude must be between -90 and 90.');
      return;
    }
    if (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180) {
      setErrorMsg('Longitude must be between -180 and 180.');
      return;
    }
    if (!Number.isFinite(parsedRadius) || parsedRadius < 50 || parsedRadius > 2000) {
      setErrorMsg('Geofence radius must be between 50m and 2000m.');
      return;
    }
    if (!nearbyMessage.trim()) {
      setErrorMsg('Please enter a nearby reminder message.');
      return;
    }

    setSaving(true);
    try {
      const updated = await apiRequest('/api/shops/current', {
        method: 'PUT',
        body: JSON.stringify({
          name: name.trim(),
          address: address.trim().slice(0, 300),
          latitude: parsedLat,
          longitude: parsedLng,
          radius_meters: Math.round(parsedRadius),
          nearby_enabled: nearbyEnabled,
          nearby_message: nearbyMessage.trim(),
        }),
      });
      syncCoords(updated.latitude, updated.longitude);
      setRadiusMeters(updated.radius_meters);
      setSaved(true);
      setTimeout(() => setSaved(false), 2200);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  }

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;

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
          {/* Live Interactive Map Picker */}
          <ShopMapPicker
            latitude={latitude}
            longitude={longitude}
            radiusMeters={radiusMeters}
            shopName={name}
            shopAddress={address}
            onLocationChange={syncCoords}
            onAddressFound={(foundAddr) => setAddress(foundAddr.slice(0, 300))}
          />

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
                maxLength={150}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066]">
                  Geofence Radius
                </label>
                <span className="text-xs font-extrabold text-[#143628]">{radiusMeters} m</span>
              </div>
              <input
                type="range"
                min={50}
                max={2000}
                step={25}
                value={Math.min(2000, Math.max(50, Number(radiusMeters) || 150))}
                onChange={(e) => setRadiusMeters(Number(e.target.value))}
                className="w-full accent-[#143628] cursor-pointer"
              />
              <div className="flex items-center gap-1.5 mt-1.5">
                {[100, 150, 300, 500, 1000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRadiusMeters(preset)}
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold transition cursor-pointer ${
                      Number(radiusMeters) === preset
                        ? 'bg-[#143628] text-white'
                        : 'bg-[#EEF3EF] text-[#4B6155] hover:bg-[#DCE7DF]'
                    }`}
                  >
                    {preset >= 1000 ? '1km' : `${preset}m`}
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-1">
                Shop Address
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={300}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Shop address or landmark..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm"
                />
                <button
                  type="button"
                  disabled={locatingAddr}
                  onClick={handleLocateAddress}
                  className="px-3.5 py-2 rounded-xl bg-[#EEF3EF] hover:bg-[#E0EAE3] text-[#143628] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
                >
                  {locatingAddr ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <MapPin className="w-3.5 h-3.5" />
                  )}
                  Find on Map
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-1">
                Latitude
              </label>
              <input
                type="number"
                step="any"
                value={latInput}
                onChange={(e) => handleLatChange(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#5E7066] mb-1">
                Longitude
              </label>
              <input
                type="number"
                step="any"
                value={lngInput}
                onChange={(e) => handleLngChange(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Geopush'}
              </button>
              {saved && (
                <span className="inline-flex items-center gap-1 text-sm font-bold text-[#143628]">
                  <Check className="w-4 h-4" /> Saved
                </span>
              )}
            </div>

            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#143628] hover:underline"
            >
              Open in Google Maps <ExternalLink className="w-3.5 h-3.5" />
            </a>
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
