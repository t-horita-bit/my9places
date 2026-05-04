import { NextResponse } from "next/server";

const NOMINATIM = "https://nominatim.openstreetmap.org";

const USER_AGENT =
  process.env.NOMINATIM_USER_AGENT ??
  "my9places/1.0 (local editor; https://nominatim.openstreetmap.org usage policy compliant)";

export const runtime = "nodejs";

type NominatimSearchItem = {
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

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const latRaw = searchParams.get("lat");
  const lonRaw = searchParams.get("lon");
  const lat = latRaw != null ? Number(latRaw) : NaN;
  const lon = lonRaw != null ? Number(lonRaw) : NaN;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return NextResponse.json({ error: "lat/lon required" }, { status: 400 });
  }

  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    format: "jsonv2",
    addressdetails: "1",
    zoom: "18",
    "accept-language": "ja,en",
  });

  const upstream = `${NOMINATIM}/reverse?${params.toString()}`;
  try {
    const res = await fetch(upstream, {
      headers: {
        Accept: "application/json",
        "User-Agent": USER_AGENT,
      },
      next: { revalidate: 300 },
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `nominatim ${res.status}` },
        { status: 502 }
      );
    }
    const data = (await res.json()) as NominatimSearchItem | { error: string };
    if ("error" in data) {
      return NextResponse.json(null);
    }
    const out = {
      lat: Number(data.lat),
      lng: Number(data.lon),
      displayName: data.display_name,
      shortName: pickShortName(data),
    };
    return NextResponse.json(out, {
      headers: { "Cache-Control": "private, max-age=180" },
    });
  } catch {
    return NextResponse.json({ error: "upstream failed" }, { status: 502 });
  }
}
