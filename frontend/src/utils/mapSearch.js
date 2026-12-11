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
  const rawMatch = trimmed.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (rawMatch) {
    const lat = Number(rawMatch[1]);
    const lng = Number(rawMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lat, lng, label: `${lat.toFixed(6)}, ${lng.toFixed(6)}` };
    }
  }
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
        q,
      )}&maxLocations=5${locParam}`,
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
        q,
      )}&maxSuggestions=6${locParam}`,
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
      item.magicKey,
    )}&SingleLine=${encodeURIComponent(item.label)}`,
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
      `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5${bias}`,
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
          variant,
        )}`,
        { headers: { Accept: 'application/json' } },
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
