import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Loader2, Search } from 'lucide-react';

function clampCoords(lat, lng) {
  const safeLat = Number.isFinite(lat) && lat >= -90 && lat <= 90 ? lat : 23.0225;
  const safeLng = Number.isFinite(lng) && lng >= -180 && lng <= 180 ? lng : 72.5714;
  return [safeLat, safeLng];
}

function createPinIcon() {
  return L.divIcon({
    className: 'perch-map-pin',
    html: `<div style="width:34px;height:34px;border-radius:9999px;background:#143628;color:#ffffff;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(20,54,40,0.35);border:2.5px solid #ffffff;">
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>
    </div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
  });
}

export default function ShopMapPicker({
  latitude,
  longitude,
  radiusMeters,
  shopName,
  onLocationChange,
  onAddressFound,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const circleRef = useRef(null);
  const onChangeRef = useRef(onLocationChange);
  useEffect(() => {
    onChangeRef.current = onLocationChange;
  }, [onLocationChange]);

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [results, setResults] = useState([]);
  const [mapNotice, setMapNotice] = useState('');

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const [initLat, initLng] = clampCoords(latitude, longitude);
    const initRadius = Number.isFinite(radiusMeters)
      ? Math.min(2000, Math.max(50, radiusMeters))
      : 150;

    const map = L.map(containerRef.current, {
      center: [initLat, initLng],
      zoom: 16,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([initLat, initLng], {
      draggable: true,
      icon: createPinIcon(),
    }).addTo(map);

    const circle = L.circle([initLat, initLng], {
      radius: initRadius,
      color: '#143628',
      weight: 2,
      fillColor: '#143628',
      fillOpacity: 0.14,
    }).addTo(map);

    function emitPosition(lat, lng) {
      const roundedLat = Number(lat.toFixed(6));
      const roundedLng = Number(lng.toFixed(6));
      marker.setLatLng([roundedLat, roundedLng]);
      circle.setLatLng([roundedLat, roundedLng]);
      onChangeRef.current?.(roundedLat, roundedLng);
    }

    map.on('click', (e) => {
      emitPosition(e.latlng.lat, e.latlng.lng);
      setMapNotice('');
    });

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      emitPosition(pos.lat, pos.lng);
      setMapNotice('');
    });

    mapRef.current = map;
    markerRef.current = marker;
    circleRef.current = circle;

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    let observer;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(() => {
        map.invalidateSize();
      });
      observer.observe(containerRef.current);
    }

    return () => {
      clearTimeout(resizeTimer);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
    // Map initializes once on mount; external coordinate/radius updates sync in the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    const circle = circleRef.current;
    if (!map || !marker || !circle) return;

    const [safeLat, safeLng] = clampCoords(latitude, longitude);
    const safeRadius = Number.isFinite(radiusMeters)
      ? Math.min(2000, Math.max(50, radiusMeters))
      : 150;

    const prev = marker.getLatLng();
    const moved =
      Math.abs(prev.lat - safeLat) > 0.00001 || Math.abs(prev.lng - safeLng) > 0.00001;

    marker.setLatLng([safeLat, safeLng]);
    circle.setLatLng([safeLat, safeLng]);
    circle.setRadius(safeRadius);

    if (moved) {
      map.setView([safeLat, safeLng], Math.max(map.getZoom(), 15), { animate: true });
    }
  }, [latitude, longitude, radiusMeters]);

  async function handleSearch() {
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    setMapNotice('');
    setResults([]);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) {
        throw new Error('Location search failed');
      }
      const list = await res.json();
      if (!Array.isArray(list) || list.length === 0) {
        setMapNotice('No matching location found. Try city or area name, or click directly on the map.');
        return;
      }
      if (list.length === 1) {
        selectPlace(list[0]);
      } else {
        setResults(list);
      }
    } catch {
      setMapNotice('Search unavailable right now. Click or drag the pin on the map.');
    } finally {
      setSearching(false);
    }
  }

  function selectPlace(item) {
    const lat = Number(Number(item.lat).toFixed(6));
    const lng = Number(Number(item.lon).toFixed(6));
    onLocationChange?.(lat, lng);
    if (item.display_name) {
      onAddressFound?.(item.display_name);
    }
    setResults([]);
    setMapNotice('');
  }

  function handleDetectLocation() {
    if (!navigator.geolocation) {
      setMapNotice('GPS geolocation is not supported on this device. Search your address above.');
      return;
    }
    setLocating(true);
    setMapNotice('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onLocationChange?.(lat, lng);
        setLocating(false);
      },
      () => {
        setLocating(false);
        setMapNotice('Location permission off on this PC. Search your café area above or click on the map.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Search & GPS Toolbar (uses div, never nested form) */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#6B8074] absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearch();
              }
            }}
            placeholder="Search café area, street, or city..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm focus:outline-none focus:ring-2 focus:ring-[#143628]"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={searching}
            onClick={handleSearch}
            className="px-3.5 py-2 rounded-xl bg-[#EEF3EF] hover:bg-[#E0EAE3] text-[#143628] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            Search
          </button>
          <button
            type="button"
            disabled={locating}
            onClick={handleDetectLocation}
            className="px-3.5 py-2 rounded-xl bg-[#143628] hover:bg-[#1B4735] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Crosshair className="w-3.5 h-3.5" />}
            My Location
          </button>
        </div>
      </div>

      {/* Search Results Dropdown */}
      {results.length > 0 && (
        <div className="rounded-2xl border border-[#D4DFD8] bg-white divide-y divide-[#EEF3EF] shadow-sm max-h-44 overflow-auto">
          {results.map((item) => (
            <button
              key={item.place_id}
              type="button"
              onClick={() => selectPlace(item)}
              className="w-full text-left px-3.5 py-2 text-xs text-[#111C16] hover:bg-[#F3F7F4] transition cursor-pointer"
            >
              {item.display_name}
            </button>
          ))}
        </div>
      )}

      {mapNotice && (
        <div className="text-xs font-medium text-[#92400E] bg-[#FEF3C7] border border-[#FDE68A] px-3 py-2 rounded-xl">
          {mapNotice}
        </div>
      )}

      {/* Interactive Leaflet Map */}
      <div className="relative rounded-2xl overflow-hidden border border-[#D4DFD8] bg-[#E7EFEA]">
        <div ref={containerRef} className="h-64 w-full z-0" />
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-[400] px-2.5 py-1 rounded-full bg-white/95 text-[#111C16] text-[11px] font-bold shadow border border-[#E2EAE4]">
          {shopName || 'Shop'} · {radiusMeters}m radius · Click or drag pin
        </div>
      </div>
    </div>
  );
}
