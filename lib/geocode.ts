/**
 * Nominatim (OpenStreetMap) 検索 / 逆ジオコーディングのラッパ。
 * 無料・APIキー不要。Nominatim利用規約により低頻度アクセスのみで使う。
 *  - https://operations.osmfoundation.org/policies/nominatim/
 */

const ENDPOINT = "https://nominatim.openstreetmap.org";

export type GeocodeResult = {
  lat: number;
  lng: number;
  displayName: string;
  shortName: string;
};

type NominatimSearchItem = {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  name?: string;
  address?: Record<string, string>;
};

function pickShortName(item: NominatimSearchItem): string {
  if (item.name && item.name.trim().length > 0) return item.name;
  const a = item.address ?? {};
  return (
    a.attraction ||
    a.tourism ||
    a.shop ||
    a.amenity ||
    a.building ||
    a.station ||
    a.train_station ||
    a.bus_station ||
    a.road ||
    a.neighbourhood ||
    a.suburb ||
    a.city ||
    a.town ||
    a.village ||
    a.hamlet ||
    a.county ||
    a.state ||
    item.display_name.split(",")[0] ||
    ""
  );
}

function toResult(item: NominatimSearchItem): GeocodeResult {
  return {
    lat: Number(item.lat),
    lng: Number(item.lon),
    displayName: item.display_name,
    shortName: pickShortName(item),
  };
}

export async function searchPlaces(
  query: string,
  signal?: AbortSignal
): Promise<GeocodeResult[]> {
  const trimmed = query.trim();
  if (trimmed.length === 0) return [];

  /** ブラウザからは Next 経由（適切な UA + キャッシュ）。SSR 時は直接 Nominatim。 */
  if (typeof window !== "undefined") {
    const params = new URLSearchParams({ q: trimmed });
    const res = await fetch(`/api/geocode/search?${params.toString()}`, {
      signal,
    });
    if (!res.ok) throw new Error(`search failed: ${res.status}`);
    return (await res.json()) as GeocodeResult[];
  }

  const params = new URLSearchParams({
    q: trimmed,
    format: "jsonv2",
    limit: "8",
    addressdetails: "1",
    "accept-language": "ja,en",
  });
  const res = await fetch(`${ENDPOINT}/search?${params.toString()}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`search failed: ${res.status}`);
  const data = (await res.json()) as NominatimSearchItem[];
  return data.map(toResult);
}

export async function reverseGeocode(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<GeocodeResult | null> {
  if (typeof window !== "undefined") {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lng),
    });
    const res = await fetch(`/api/geocode/reverse?${params.toString()}`, {
      signal,
    });
    if (!res.ok) throw new Error(`reverse failed: ${res.status}`);
    const data = (await res.json()) as GeocodeResult | null;
    return data;
  }

  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lng),
    format: "jsonv2",
    addressdetails: "1",
    zoom: "18",
    "accept-language": "ja,en",
  });
  const res = await fetch(`${ENDPOINT}/reverse?${params.toString()}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`reverse failed: ${res.status}`);
  const data = (await res.json()) as NominatimSearchItem | { error: string };
  if ("error" in data) return null;
  return toResult(data);
}

/** 緯度経度のみで Google Maps を開く URL（名称検索に寄せない）。 */
export function buildGoogleMapsUrl(lat: number, lng: number): string {
  const q = encodeURIComponent(`${lat},${lng}`);
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}
