import React, { useEffect, useRef, useState } from 'react';
import { Map as MapLibreMap, Marker as MapLibreMarker, setWorkerUrl } from 'maplibre-gl';
import maplibreWorkerCode from 'maplibre-gl/dist/maplibre-gl-worker.mjs?raw';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Crosshair, Loader2, Minus, Plus, Search } from 'lucide-react';

let workerConfigured = false;
function ensureMapLibreWorker() {
  if (workerConfigured) return;
  workerConfigured = true;
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    // Opaque file:// origins in Electron cannot fetch file:// or spawn blob: module workers.
    setWorkerUrl(`data:text/javascript;charset=utf-8,${encodeURIComponent(maplibreWorkerCode)}`);
  } else {
    const blob = new Blob([maplibreWorkerCode], { type: 'text/javascript' });
    setWorkerUrl(URL.createObjectURL(blob));
  }
}

const STYLE_URLS = {
  liberty: 'https://tiles.openfreemap.org/styles/liberty',
};

const ESRI_STREET_FALLBACK_STYLE = {
  version: 8,
  sources: {
    'esri-street': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: 'Tiles &copy; Esri',
      maxzoom: 19,
    },
  },
  layers: [
    {
      id: 'esri-street-layer',
      type: 'raster',
      source: 'esri-street',
      minzoom: 0,
      maxzoom: 20,
    },
  ],
};

const SATELLITE_HYBRID_STYLE = {
  version: 8,
  sources: {
    'esri-satellite': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: 'Tiles &copy; Esri',
      maxzoom: 19,
    },
    'esri-transport-labels': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 19,
    },
    'esri-place-labels': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 19,
    },
  },
  layers: [
    {
      id: 'esri-satellite-layer',
      type: 'raster',
      source: 'esri-satellite',
      minzoom: 0,
      maxzoom: 20,
    },
    {
      id: 'esri-transport-layer',
      type: 'raster',
      source: 'esri-transport-labels',
      minzoom: 0,
      maxzoom: 20,
    },
    {
      id: 'esri-places-layer',
      type: 'raster',
      source: 'esri-place-labels',
      minzoom: 0,
      maxzoom: 20,
    },
  ],
};

function clampCoords(lat, lng) {
  const safeLat = Number.isFinite(lat) && lat >= -90 && lat <= 90 ? lat : 23.0225;
  const safeLng = Number.isFinite(lng) && lng >= -180 && lng <= 180 ? lng : 72.5714;
  return [safeLat, safeLng];
}

function clampRadius(radiusMeters) {
  return Number.isFinite(radiusMeters) ? Math.min(2000, Math.max(50, radiusMeters)) : 150;
}

function createGeofenceGeoJSON(lat, lng, radiusMeters, steps = 64) {
  const coords = [];
  const earthRadius = 6371000;
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;
  const angularDist = radiusMeters / earthRadius;

  for (let i = 0; i <= steps; i += 1) {
    const bearing = (i * 2 * Math.PI) / steps;
    const pLat = Math.asin(
      Math.sin(latRad) * Math.cos(angularDist) +
      Math.cos(latRad) * Math.sin(angularDist) * Math.cos(bearing)
    );
    const pLng =
      lngRad +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angularDist) * Math.cos(latRad),
        Math.cos(angularDist) - Math.sin(latRad) * Math.sin(pLat)
      );
    coords.push([(pLng * 180) / Math.PI, (pLat * 180) / Math.PI]);
  }

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [coords],
        },
        properties: {},
      },
    ],
  };
}

function createMarkerElement() {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:relative;width:42px;height:42px;cursor:grab;';
  wrap.innerHTML = `
    <span style="position:absolute;inset:2px;border-radius:9999px;background:rgba(20,54,40,0.32);animation:perchPing 2s cubic-bezier(0,0,0.2,1) infinite;"></span>
    <div style="position:relative;width:36px;height:36px;margin:3px;border-radius:9999px;background:#143628;color:#ffffff;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px rgba(17,28,22,0.38);border:2.5px solid #ffffff;">
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>
    </div>
  `;
  return wrap;
}

function customizePerchStyle(styleJson, isDark) {
  if (!styleJson || !Array.isArray(styleJson.layers)) return styleJson;
  const cloned = JSON.parse(JSON.stringify(styleJson));

  for (const layer of cloned.layers) {
    const id = (layer.id || '').toLowerCase();

    // Ensure POIs and street labels show up clearly at lower zooms too.
    if (id.startsWith('poi_') && typeof layer.minzoom === 'number' && layer.minzoom > 14) {
      layer.minzoom = 14;
    }

    if (isDark) {
      if (layer.type === 'background' && layer.paint) {
        layer.paint['background-color'] = '#0F1814';
      } else if (layer.type === 'fill' && layer.paint) {
        if (id.includes('water')) {
          layer.paint['fill-color'] = '#122C26';
        } else if (id.includes('park') || id.includes('grass') || id.includes('wood') || id.includes('green')) {
          layer.paint['fill-color'] = '#162920';
        } else if (id.includes('building')) {
          layer.paint['fill-color'] = '#1B2822';
        } else if (id.includes('landuse') || id.includes('residential') || id.includes('commercial')) {
          layer.paint['fill-color'] = '#131E19';
        }
      } else if (layer.type === 'fill-extrusion' && layer.paint && id.includes('building')) {
        layer.paint['fill-extrusion-color'] = '#203028';
      } else if (layer.type === 'line' && layer.paint) {
        if (id.includes('highway') || id.includes('road') || id.includes('street') || id.includes('path')) {
          if (id.includes('casing')) {
            layer.paint['line-color'] = '#111A16';
          } else if (id.includes('motorway') || id.includes('trunk') || id.includes('primary')) {
            layer.paint['line-color'] = '#3A5A4A';
          } else {
            layer.paint['line-color'] = '#283B32';
          }
        }
      } else if (layer.type === 'symbol' && layer.paint) {
        layer.paint['text-color'] = '#E4EFE9';
        layer.paint['text-halo-color'] = '#0F1814';
        layer.paint['text-halo-width'] = 1.5;
      }
    } else {
      if (layer.type === 'background' && layer.paint) {
        layer.paint['background-color'] = '#F2F6F2';
      } else if (layer.type === 'fill' && layer.paint) {
        if (id.includes('water')) {
          layer.paint['fill-color'] = '#CBE3DC';
        } else if (id.includes('park') || id.includes('grass') || id.includes('wood') || id.includes('green')) {
          layer.paint['fill-color'] = '#D7EADB';
        } else if (id.includes('building')) {
          layer.paint['fill-color'] = '#E0E8E2';
        }
      } else if (layer.type === 'fill-extrusion' && layer.paint && id.includes('building')) {
        layer.paint['fill-extrusion-color'] = '#D8E2DB';
      }
    }
  }
  return cloned;
}

async function resolveMapStyle(mode) {
  if (mode === 'satellite') return SATELLITE_HYBRID_STYLE;

  try {
    const res = await fetch(STYLE_URLS.liberty);
    if (!res.ok) throw new Error('Primary style unavailable');
    const json = await res.json();
    return customizePerchStyle(json, mode === 'dark');
  } catch {
    return ESRI_STREET_FALLBACK_STYLE;
  }
}

function formatPhotonLabel(props) {
  const parts = [
    props.name,
    props.street,
    props.district || props.locality || props.county,
    props.city,
    props.state,
    props.country,
  ].filter(Boolean);
  return [...new Set(parts)].join(', ');
}

function parseDirectCoordsOrGoogleUrl(text) {
  const trimmed = text.trim();
  // Match raw "lat, lng"
  const rawMatch = trimmed.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (rawMatch) {
    const lat = Number(rawMatch[1]);
    const lng = Number(rawMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lat, lng, label: `${lat.toFixed(6)}, ${lng.toFixed(6)}` };
    }
  }
  // Match Google Maps !3dLAT!4dLNG (exact pin) or @LAT,LNG or ?q=LAT,LNG
  const patterns = [
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
    /@(-?\d+\.\d+),(-?\d+\.\d+)/,
    /[?&](?:q|ll)=(-?\d+\.\d+),(-?\d+\.\d+)/,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return { lat, lng, label: `Pinned from Google Maps (${lat.toFixed(5)}, ${lng.toFixed(5)})` };
      }
    }
  }
  return null;
}

const FILLER_PATTERN =
  /\b(char\s*rasta|charrasta|circle|chokdi|chowk|cross\s*road|crossroad|cross|junction|square|sq|nr|near|opp|opposite)\b/gi;

function buildSearchVariants(queryText) {
  const cleaned = queryText
    .replace(FILLER_PATTERN, ' ')
    .replace(/[,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const variants = [queryText.trim()];
  if (cleaned && cleaned.toLowerCase() !== queryText.trim().toLowerCase()) {
    variants.push(cleaned);
  }
  return variants;
}

async function fetchArcgisCandidates(q, biasLat, biasLng) {
  try {
    const locParam =
      Number.isFinite(biasLat) && Number.isFinite(biasLng) ? `&location=${biasLng},${biasLat}` : '';
    const res = await fetch(
      `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&SingleLine=${encodeURIComponent(
        q
      )}&maxLocations=5${locParam}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    const cands = Array.isArray(data?.candidates) ? data.candidates : [];
    return cands
      .filter((c) => c?.location && Number(c.score || 0) >= 65)
      .map((c, idx) => ({
        id: `arccand-${idx}-${c.location.y}-${c.location.x}`,
        lat: Number(c.location.y),
        lng: Number(c.location.x),
        label: c.address || q,
        source: 'arcgis-cand',
      }));
  } catch {
    return [];
  }
}

async function fetchArcgisSuggestions(q, biasLat, biasLng) {
  try {
    const locParam =
      Number.isFinite(biasLat) && Number.isFinite(biasLng) ? `&location=${biasLng},${biasLat}` : '';
    const res = await fetch(
      `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/suggest?f=json&text=${encodeURIComponent(
        q
      )}&maxSuggestions=6${locParam}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    const list = Array.isArray(data?.suggestions) ? data.suggestions : [];
    return list.map((s, idx) => ({
      id: `arcgis-${idx}-${s.magicKey?.slice(0, 16) || s.text}`,
      label: s.text,
      magicKey: s.magicKey,
      source: 'arcgis',
    }));
  } catch {
    return [];
  }
}

export async function resolveArcgisCandidate(item) {
  const res = await fetch(
    `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&magicKey=${encodeURIComponent(
      item.magicKey
    )}&SingleLine=${encodeURIComponent(item.label)}`
  );
  if (!res.ok) return null;
  const data = await res.json();
  const cand = data?.candidates?.[0];
  if (!cand?.location) return null;
  return {
    lat: Number(cand.location.y),
    lng: Number(cand.location.x),
    label: cand.address || item.label,
  };
}

async function fetchPhotonResults(q, biasLat, biasLng) {
  try {
    const bias =
      Number.isFinite(biasLat) && Number.isFinite(biasLng)
        ? `&lat=${biasLat}&lon=${biasLng}`
        : '';
    const res = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5${bias}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    const features = Array.isArray(data?.features) ? data.features : [];
    return features.map((f, idx) => ({
      id: `photon-${f.properties?.osm_id || idx}-${idx}`,
      lat: f.geometry.coordinates[1],
      lng: f.geometry.coordinates[0],
      label: formatPhotonLabel(f.properties || {}) || q,
      source: 'photon',
    }));
  } catch {
    return [];
  }
}

export async function searchPlacesFuzzy(queryText, biasLat, biasLng) {
  const direct = parseDirectCoordsOrGoogleUrl(queryText);
  if (direct) {
    return [{ id: 'direct-coords', ...direct, source: 'direct' }];
  }

  const variants = buildSearchVariants(queryText);
  const primaryWord = (variants[variants.length - 1].split(/\s+/)[0] || '').toLowerCase();

  const merged = [];
  const seenLabels = new Set();

  function addUnique(items) {
    for (const item of items) {
      const key = item.label.toLowerCase();
      if (!seenLabels.has(key)) {
        seenLabels.add(key);
        merged.push(item);
      }
    }
  }

  for (const variant of variants) {
    const [candList, arcList, phList] = await Promise.all([
      fetchArcgisCandidates(variant, biasLat, biasLng),
      fetchArcgisSuggestions(variant, biasLat, biasLng),
      fetchPhotonResults(variant, biasLat, biasLng),
    ]);
    addUnique(candList);
    addUnique(arcList);
    addUnique(phList);

    const hasPrimaryMatch =
      primaryWord.length >= 3 &&
      merged.some((m) => m.label.toLowerCase().includes(primaryWord));
    if (hasPrimaryMatch && merged.length >= 3) break;
  }

  if (primaryWord.length >= 3) {
    merged.sort((a, b) => {
      const aHit = a.label.toLowerCase().includes(primaryWord) ? 1 : 0;
      const bHit = b.label.toLowerCase().includes(primaryWord) ? 1 : 0;
      return bHit - aHit;
    });
  }

  if (merged.length > 0) {
    return merged.slice(0, 7);
  }

  for (const variant of [...variants].reverse()) {
    try {
      const nomRes = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(
          variant
        )}`,
        { headers: { Accept: 'application/json' } }
      );
      if (nomRes.ok) {
        const list = await nomRes.json();
        if (Array.isArray(list) && list.length > 0) {
          return list.map((item) => ({
            id: `nom-${item.place_id}`,
            lat: Number(item.lat),
            lng: Number(item.lon),
            label: item.display_name,
            source: 'nominatim',
          }));
        }
      }
    } catch {
      // ignore
    }
  }

  return [];
}

export default function ShopMapPicker({
  latitude,
  longitude,
  radiusMeters,
  shopName,
  shopAddress = '',
  onLocationChange,
  onAddressFound,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onChangeRef = useRef(onLocationChange);
  const latestCoordsRef = useRef({ lat: latitude, lng: longitude, radius: radiusMeters });
  const mapModeRef = useRef('perch');
  const skipNextAutoSearchRef = useRef(false);

  const [mapMode, setMapMode] = useState('perch'); // 'perch' | 'dark' | 'satellite'
  const [is3D, setIs3D] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [results, setResults] = useState([]);
  const [mapNotice, setMapNotice] = useState(null); // { type: 'info' | 'warning', text: string }
  const [mapError, setMapError] = useState('');

  useEffect(() => {
    onChangeRef.current = onLocationChange;
  }, [onLocationChange]);

  useEffect(() => {
    latestCoordsRef.current = {
      lat: clampCoords(latitude, longitude)[0],
      lng: clampCoords(latitude, longitude)[1],
      radius: clampRadius(radiusMeters),
    };
  }, [latitude, longitude, radiusMeters]);

  function syncGeofenceLayer(map) {
    if (!map) return;
    const { lat, lng, radius } = latestCoordsRef.current;
    const data = createGeofenceGeoJSON(lat, lng, radius);
    const existing = map.getSource('perch-geofence');
    if (existing) {
      existing.setData(data);
      return;
    }

    try {
      const isDarkOrSat = mapModeRef.current === 'dark' || mapModeRef.current === 'satellite';
      map.addSource('perch-geofence', { type: 'geojson', data });
      map.addLayer({
        id: 'perch-geofence-fill',
        type: 'fill',
        source: 'perch-geofence',
        paint: {
          'fill-color': isDarkOrSat ? '#34D399' : '#143628',
          'fill-opacity': isDarkOrSat ? 0.2 : 0.14,
        },
      });
      map.addLayer({
        id: 'perch-geofence-outline',
        type: 'line',
        source: 'perch-geofence',
        paint: {
          'line-color': isDarkOrSat ? '#6EE7B7' : '#143628',
          'line-width': 2.2,
        },
      });
    } catch {
      // Style still initializing; next style.load/load event will attach layer.
    }
  }

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;
    let cancelled = false;

    const [initLat, initLng] = clampCoords(latitude, longitude);

    async function initMap() {
      try {
        ensureMapLibreWorker();
        const initialStyle = await resolveMapStyle('perch');
        if (cancelled || !containerRef.current) return;

        const map = new MapLibreMap({
          container: containerRef.current,
          style: initialStyle,
          center: [initLng, initLat],
          zoom: 16,
          pitch: 35,
          bearing: 0,
          attributionControl: false,
        });

        const marker = new MapLibreMarker({
          element: createMarkerElement(),
          draggable: true,
          anchor: 'center',
        })
          .setLngLat([initLng, initLat])
          .addTo(map);

        function updatePosition(newLat, newLng) {
          const roundedLat = Number(newLat.toFixed(6));
          const roundedLng = Number(newLng.toFixed(6));
          latestCoordsRef.current.lat = roundedLat;
          latestCoordsRef.current.lng = roundedLng;
          marker.setLngLat([roundedLng, roundedLat]);
          const src = map.getSource('perch-geofence');
          if (src) {
            src.setData(
              createGeofenceGeoJSON(roundedLat, roundedLng, latestCoordsRef.current.radius)
            );
          }
          onChangeRef.current?.(roundedLat, roundedLng);
        }

        map.on('style.load', () => {
          syncGeofenceLayer(map);
        });
        map.on('load', () => {
          syncGeofenceLayer(map);
        });

        map.on('click', (e) => {
          updatePosition(e.lngLat.lat, e.lngLat.lng);
          setMapNotice(null);
          setResults([]);
        });

        marker.on('dragend', () => {
          const pos = marker.getLngLat();
          updatePosition(pos.lat, pos.lng);
          setMapNotice(null);
        });

        mapRef.current = map;
        markerRef.current = marker;

        setTimeout(() => map.resize(), 120);
      } catch {
        if (!cancelled) {
          setMapError('Unable to initialize interactive 3D map on this device.');
        }
      }
    }

    initMap();

    let observer;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(() => {
        mapRef.current?.resize();
      });
      observer.observe(containerRef.current);
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markerRef.current = null;
    };
    // Initializes MapLibre instance once on mount; external coordinate/style updates sync below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    const [safeLat, safeLng] = clampCoords(latitude, longitude);
    const safeRadius = clampRadius(radiusMeters);

    const prev = marker.getLngLat();
    const moved =
      Math.abs(prev.lat - safeLat) > 0.00001 || Math.abs(prev.lng - safeLng) > 0.00001;

    marker.setLngLat([safeLng, safeLat]);
    const src = map.getSource('perch-geofence');
    if (src) {
      src.setData(createGeofenceGeoJSON(safeLat, safeLng, safeRadius));
    }

    if (moved) {
      map.flyTo({
        center: [safeLng, safeLat],
        zoom: Math.max(map.getZoom(), 15.8),
        speed: 1.4,
      });
    }
  }, [latitude, longitude, radiusMeters]);

  // Live typeahead autocomplete while typing
  useEffect(() => {
    if (skipNextAutoSearchRef.current) {
      skipNextAutoSearchRef.current = false;
      return undefined;
    }
    const q = searchQuery.trim();
    if (q.length < 3) {
      return undefined;
    }

    const timer = setTimeout(async () => {
      try {
        const { lat, lng } = latestCoordsRef.current;
        const list = await searchPlacesFuzzy(q, lat, lng);
        setResults(list);
      } catch {
        // Ignore silent typeahead failure
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  async function switchMapMode(nextMode) {
    mapModeRef.current = nextMode;
    setMapMode(nextMode);
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ pitch: nextMode === 'satellite' ? 0 : is3D ? 35 : 0, duration: 250 });
    const style = await resolveMapStyle(nextMode);
    map.setStyle(style);
  }

  function toggle3D() {
    const next = !is3D;
    setIs3D(next);
    mapRef.current?.easeTo({ pitch: next ? 35 : 0, duration: 400 });
  }

  async function runSearch(queryText) {
    const q = queryText.trim();
    if (!q) return;
    setSearching(true);
    setMapNotice(null);
    try {
      const { lat, lng } = latestCoordsRef.current;
      const list = await searchPlacesFuzzy(q, lat, lng);
      if (list.length === 0) {
        setResults([]);
        setMapNotice({
          type: 'warning',
          text: 'No matching place found. Try area + city (e.g. "Dabholi, Surat"), click on the map, or paste a Google Maps link.',
        });
        return;
      }
      if (list.length === 1) {
        await selectPlace(list[0]);
      } else {
        setResults(list);
      }
    } catch {
      setMapNotice({
        type: 'warning',
        text: 'Location search unavailable. Click on the map or paste a Google Maps link.',
      });
    } finally {
      setSearching(false);
    }
  }

  async function selectPlace(item) {
    let lat = item.lat;
    let lng = item.lng;
    let label = item.label;

    if (item.source === 'arcgis' && item.magicKey && (!Number.isFinite(lat) || !Number.isFinite(lng))) {
      setSearching(true);
      try {
        const resolved = await resolveArcgisCandidate(item);
        if (!resolved) {
          setMapNotice({
            type: 'warning',
            text: 'Could not resolve coordinates for that suggestion. Try another result.',
          });
          return;
        }
        lat = resolved.lat;
        lng = resolved.lng;
        label = resolved.label || label;
      } finally {
        setSearching(false);
      }
    }

    const fixedLat = Number(Number(lat).toFixed(6));
    const fixedLng = Number(Number(lng).toFixed(6));
    skipNextAutoSearchRef.current = true;
    setSearchQuery(label);
    onLocationChange?.(fixedLat, fixedLng);
    if (label && item.source !== 'direct') {
      onAddressFound?.(label);
    }
    setResults([]);
    setMapNotice(null);
  }

  async function detectLocationViaIP() {
    try {
      const r1 = await fetch('https://ipwho.is/');
      if (r1.ok) {
        const d1 = await r1.json();
        if (d1?.success && Number.isFinite(Number(d1.latitude)) && Number.isFinite(Number(d1.longitude))) {
          return {
            lat: Number(d1.latitude),
            lng: Number(d1.longitude),
            label: [d1.city, d1.region, d1.country].filter(Boolean).join(', '),
          };
        }
      }
    } catch {
      // fall through to geojs backup
    }
    try {
      const r2 = await fetch('https://get.geojs.io/v1/ip/geo.json');
      if (r2.ok) {
        const d2 = await r2.json();
        if (Number.isFinite(Number(d2?.latitude)) && Number.isFinite(Number(d2?.longitude))) {
          return {
            lat: Number(d2.latitude),
            lng: Number(d2.longitude),
            label: [d2.city, d2.region, d2.country].filter(Boolean).join(', '),
          };
        }
      }
    } catch {
      // ignore
    }
    return null;
  }

  async function fallbackToIpLocation() {
    // If the user already typed a shop address (e.g. Surat), center on that address instead of ISP IP (which may route via Ahmedabad).
    const typedAddr = (shopAddress || '').trim();
    if (typedAddr.length >= 3) {
      try {
        const matches = await searchPlacesFuzzy(typedAddr);
        if (matches.length > 0) {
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
            onLocationChange?.(Number(Number(lat).toFixed(6)), Number(Number(lng).toFixed(6)));
            setMapNotice({
              type: 'info',
              text: `Centered on "${typedAddr}" — drag the pin to your exact shop.`,
            });
            setLocating(false);
            return;
          }
        }
      } catch {
        // continue to IP fallback below
      }
    }

    const ipLoc = await detectLocationViaIP();
    if (ipLoc) {
      const lat = Number(ipLoc.lat.toFixed(6));
      const lng = Number(ipLoc.lng.toFixed(6));
      onLocationChange?.(lat, lng);
      setMapNotice({
        type: 'info',
        text: `Approximate ISP city: ${ipLoc.label || 'your area'} (PC has no GPS — search your exact area above or click on the map).`,
      });
    } else {
      setMapNotice({
        type: 'warning',
        text: 'Could not detect location automatically. Search your area above or click on the map.',
      });
    }
    setLocating(false);
  }

  function handleDetectLocation() {
    setLocating(true);
    setMapNotice(null);
    if (!navigator.geolocation) {
      fallbackToIpLocation();
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onLocationChange?.(lat, lng);
        setMapNotice(null);
        setLocating(false);
      },
      () => {
        // Desktop PCs / Electron often lack hardware GPS; seamlessly fall back to worldwide IP location.
        fallbackToIpLocation();
      },
      { enableHighAccuracy: true, timeout: 5000, maximumAge: 60000 }
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="relative rounded-3xl overflow-hidden border border-[#D4DFD8] bg-[#E7EFEA] shadow-sm">
        {/* Map Canvas */}
        {mapError ? (
          <div className="h-80 flex items-center justify-center p-6 text-xs font-semibold text-[#5E7066]">
            {mapError}
          </div>
        ) : (
          <div ref={containerRef} className="h-80 w-full z-0" />
        )}

        {/* Top Floating Bar: Search + Style Switcher (no overlap) */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 z-10 flex items-start justify-between gap-2">
          <div className="pointer-events-auto flex-1 max-w-xs space-y-1.5 min-w-0">
            <div className="flex items-center gap-1.5 bg-white/92 backdrop-blur-md border border-[#DCE5DF] rounded-2xl px-3 py-1.5 shadow-md">
              <Search className="w-4 h-4 text-[#5E7066] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  if (val.trim().length < 3) {
                    setResults([]);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    runSearch(searchQuery);
                  }
                }}
                placeholder="Search area, circle, or paste Google link..."
                className="w-full min-w-0 bg-transparent text-xs font-medium text-[#111C16] placeholder:text-[#7D9186] focus:outline-none"
              />
              <button
                type="button"
                disabled={searching}
                onClick={() => runSearch(searchQuery)}
                className="px-2.5 py-1 rounded-xl bg-[#143628] text-white text-[11px] font-bold hover:bg-[#1B4735] cursor-pointer disabled:opacity-60 shrink-0"
              >
                {searching ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Go'}
              </button>
            </div>

            {results.length > 0 && (
              <div className="rounded-2xl bg-white/95 backdrop-blur-md border border-[#D4DFD8] divide-y divide-[#EEF3EF] shadow-lg max-h-44 overflow-auto">
                {results.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectPlace(item)}
                    className="w-full text-left px-3 py-2 text-[11px] font-medium text-[#111C16] hover:bg-[#E7F0EA] transition cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="pointer-events-auto hidden sm:flex items-center gap-1 shrink-0 bg-white/92 backdrop-blur-md border border-[#DCE5DF] rounded-2xl p-1 shadow-md">
            {[
              { id: 'perch', label: 'BitePass' },
              { id: 'dark', label: 'Dark' },
              { id: 'satellite', label: 'Satellite' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => switchMapMode(opt.id)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer ${mapMode === opt.id
                    ? 'bg-[#143628] text-white shadow-sm'
                    : 'text-[#4B6155] hover:bg-[#EEF3EF]'
                  }`}
              >
                {opt.label}
              </button>
            ))}
            {mapMode !== 'satellite' && (
              <button
                type="button"
                onClick={toggle3D}
                className={`px-2 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer ${is3D ? 'bg-[#F7B955] text-[#111C16]' : 'text-[#4B6155] hover:bg-[#EEF3EF]'
                  }`}
                title="Toggle 3D tilt"
              >
                3D
              </button>
            )}
          </div>
        </div>

        {/* Bottom-Right Custom Zoom + GPS Buttons */}
        <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={handleDetectLocation}
            disabled={locating}
            title="Detect My Location"
            className="w-9 h-9 rounded-xl bg-white/95 backdrop-blur-md border border-[#DCE5DF] shadow-md flex items-center justify-center text-[#143628] hover:bg-[#E7F0EA] cursor-pointer disabled:opacity-60"
          >
            {locating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crosshair className="w-4 h-4" />}
          </button>
          <div className="flex flex-col rounded-xl bg-white/95 backdrop-blur-md border border-[#DCE5DF] shadow-md overflow-hidden divide-y divide-[#EEF3EF]">
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn()}
              title="Zoom in"
              className="w-9 h-8 flex items-center justify-center text-[#111C16] hover:bg-[#F3F7F4] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut()}
              title="Zoom out"
              className="w-9 h-8 flex items-center justify-center text-[#111C16] hover:bg-[#F3F7F4] cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom-Left Floating Status Pill */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-md text-[#111C16] text-[11px] font-bold shadow-md border border-[#DCE5DF] inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#143628] animate-pulse" />
          <span>
            {shopName || 'Shop'} · {clampRadius(Number(radiusMeters))}m zone
          </span>
        </div>
      </div>

      {/* Mobile Style Switcher Bar */}
      <div className="flex sm:hidden items-center justify-between gap-2 bg-[#FAFBF9] border border-[#E2EAE4] rounded-2xl p-1.5">
        <div className="flex gap-1">
          {[
            { id: 'perch', label: 'BitePass' },
            { id: 'dark', label: 'Dark' },
            { id: 'satellite', label: 'Satellite' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => switchMapMode(opt.id)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer ${mapMode === opt.id ? 'bg-[#143628] text-white' : 'text-[#4B6155]'
                }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {mapMode !== 'satellite' && (
          <button
            type="button"
            onClick={toggle3D}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer ${is3D ? 'bg-[#F7B955] text-[#111C16]' : 'text-[#4B6155]'
              }`}
          >
            3D
          </button>
        )}
      </div>

      {mapNotice && (
        <div
          className={`text-xs font-medium px-3 py-2 rounded-xl border ${mapNotice.type === 'info'
              ? 'text-[#143628] bg-[#E7F0EA] border-[#C6DBD0]'
              : 'text-[#92400E] bg-[#FEF3C7] border-[#FDE68A]'
            }`}
        >
          {mapNotice.text}
        </div>
      )}
    </div>
  );
}
