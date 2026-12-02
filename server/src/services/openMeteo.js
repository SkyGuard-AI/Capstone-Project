/**
 * Open-Meteo Adapter
 * - Forecast API: single multi-location request every 10-15 min (free, no key)
 * - Geocoding API: resolve any city name to lat, lng, elevation_m
 * - Caches last fetch in memory so restarts or offline sandboxes never fail
 */

const cache = {
  lastFetchAt: null,
  readingsByStationId: new Map()
};

export async function getReadingsFromOpenMeteo(stations) {
  if (!stations || stations.length === 0) return { ok: false, data: new Map(), source: 'empty' };

  // Reuse cache if fetched within last 10 minutes
  if (cache.lastFetchAt && Date.now() - cache.lastFetchAt < 10 * 60 * 1000 && cache.readingsByStationId.size > 0) {
    return { ok: true, data: cache.readingsByStationId, source: 'cache', fetchedAt: cache.lastFetchAt };
  }

  try {
    const lats = stations.map((s) => s.lat.toFixed(4)).join(',');
    const lngs = stations.map((s) => s.lng.toFixed(4)).join(',');
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,relative_humidity_2m,surface_pressure&timezone=Asia%2FKolkata`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`Open-Meteo HTTP ${res.status}`);
    }

    const json = await res.json();
    const list = Array.isArray(json) ? json : [json];
    const nextMap = new Map();

    for (let i = 0; i < stations.length && i < list.length; i++) {
      const current = list[i]?.current;
      if (current && current.temperature_2m != null) {
        nextMap.set(stations[i].id, {
          temperature_c: Number(current.temperature_2m),
          humidity_pct: Number(current.relative_humidity_2m ?? 55),
          pressure_hpa: Number(current.surface_pressure ?? 1000),
          ts: new Date().toISOString(),
          source: 'open-meteo'
        });
      }
    }

    if (nextMap.size > 0) {
      cache.readingsByStationId = nextMap;
      cache.lastFetchAt = Date.now();
      return { ok: true, data: nextMap, source: 'open-meteo', fetchedAt: cache.lastFetchAt };
    }

    return { ok: false, data: cache.readingsByStationId, source: 'fallback' };
  } catch (err) {
    return {
      ok: false,
      data: cache.readingsByStationId,
      source: 'fallback',
      error: err.message
    };
  }
}

export function getCachedOpenMeteoReading(stationId) {
  return cache.readingsByStationId.get(stationId) || null;
}

export async function geocodeCity(cityName) {
  const query = encodeURIComponent(cityName.trim());
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${query}&count=5&language=en&format=json`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`Geocoding HTTP ${res.status}`);
    const data = await res.json();
    const results = data?.results || [];
    return results.map((r) => ({
      name: r.name,
      state: r.admin1 || r.country || 'India',
      country: r.country || 'India',
      lat: Number(r.latitude),
      lng: Number(r.longitude),
      elevation_m: Number(r.elevation ?? 100)
    }));
  } catch (err) {
    clearTimeout(timer);
    throw new Error(`Geocoding lookup failed: ${err.message}`);
  }
}
