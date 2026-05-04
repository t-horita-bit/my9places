import { NextResponse } from "next/server";

const NOMINATIM = "https://nominatim.openstreetmap.org";

/** Nominatim 利用規約に沿った UA（サーバーからのみ設定可能） */
const USER_AGENT =
  process.env.NOMINATIM_USER_AGENT ??
  "my9places/1.0 (local editor; https://nominatim.openstreetmap.org usage policy compliant)";

export const runtime = "nodejs";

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

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() ?? "";
  if (q.length === 0) {
    return NextResponse.json({ error: "q required" }, { status: 400 });
  }

  const params = new URLSearchParams({
    q,
    format: "jsonv2",
    limit: "8",
    addressdetails: "1",
    "accept-language": "ja,en",
  });

  const upstream = `${NOMINATIM}/search?${params.toString()}`;
  try {
    const res = await fetch(upstream, {
      headers: {
        Accept: "application/json",
        "User-Agent": USER_AGENT,
      },
      next: { revalidate: 600 },
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `nominatim ${res.status}` },
        { status: 502 }
      );
    }
    const data = (await res.json()) as NominatimSearchItem[];
    const out = data.map((item) => ({
      lat: Number(item.lat),
      lng: Number(item.lon),
      displayName: item.display_name,
      shortName: pickShortName(item),
    }));
    return NextResponse.json(out, {
      headers: { "Cache-Control": "private, max-age=300" },
    });
  } catch {
    return NextResponse.json({ error: "upstream failed" }, { status: 502 });
  }
}
