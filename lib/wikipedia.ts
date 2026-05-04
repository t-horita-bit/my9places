/**
 * 場所の代表画像を多段ソースから収集する。
 *  - Mapillary: 座標近くのストリート実写真 (キー必須)
 *  - Wikipedia ja/en: 場所名 直接 → 検索 → geosearch
 *  - Wikimedia Commons: 座標から近い写真
 *  - Pexels / Unsplash: 場所名で検索 (キー必須)
 *
 *  全てCORS対応。findPlaceImages() は複数候補を返す。
 *  画像の利用条件はソースごとに異なるため、出典クレジットを必ず表示すること。
 */

export type WikipediaImageSource =
  | "wikipedia-ja"
  | "wikipedia-en"
  | "wikimedia-commons"
  | "mapillary"
  | "pexels"
  | "unsplash";

export type WikipediaImage = {
  imageUrl: string;
  pageTitle: string;
  pageUrl: string;
  source: WikipediaImageSource;
  attribution?: string;
};

const MAPILLARY_TOKEN = process.env.NEXT_PUBLIC_MAPILLARY_TOKEN;
const PEXELS_KEY = process.env.NEXT_PUBLIC_PEXELS_API_KEY;
const UNSPLASH_KEY = process.env.NEXT_PUBLIC_UNSPLASH_ACCESS_KEY;

// =====================================================================
// Wikipedia
// =====================================================================

type SummaryResponse = {
  type?: string;
  title?: string;
  thumbnail?: { source?: string };
  originalimage?: { source?: string };
  content_urls?: {
    desktop?: { page?: string };
    mobile?: { page?: string };
  };
};

type SearchResponse = {
  query?: { search?: Array<{ title: string }> };
};

type GeosearchResponse = {
  query?: {
    geosearch?: Array<{
      pageid: number;
      title: string;
      lat: number;
      lon: number;
      dist?: number;
    }>;
  };
};

const WIKIPEDIA_SOURCE: Record<"ja" | "en", WikipediaImageSource> = {
  ja: "wikipedia-ja",
  en: "wikipedia-en",
};

async function fetchSummary(
  lang: "ja" | "en",
  title: string,
  signal?: AbortSignal
): Promise<WikipediaImage | null> {
  const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    title
  )}?redirect=true`;
  const res = await fetch(url, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as SummaryResponse;
  if (data.type === "disambiguation") return null;
  const imageUrl = data.thumbnail?.source ?? data.originalimage?.source;
  if (!imageUrl) return null;
  return {
    imageUrl,
    pageTitle: data.title ?? title,
    pageUrl:
      data.content_urls?.desktop?.page ??
      `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title)}`,
    source: WIKIPEDIA_SOURCE[lang],
  };
}

async function fetchSearchTopTitle(
  lang: "ja" | "en",
  query: string,
  signal?: AbortSignal
): Promise<string | null> {
  const params = new URLSearchParams({
    action: "query",
    list: "search",
    srsearch: query,
    srlimit: "1",
    format: "json",
    origin: "*",
  });
  const url = `https://${lang}.wikipedia.org/w/api.php?${params.toString()}`;
  const res = await fetch(url, { signal });
  if (!res.ok) return null;
  const data = (await res.json()) as SearchResponse;
  return data.query?.search?.[0]?.title ?? null;
}

async function fetchGeosearchTitles(
  lang: "ja" | "en",
  lat: number,
  lng: number,
  signal?: AbortSignal,
  radiusMeters = 1500,
  limit = 10
): Promise<string[]> {
  const params = new URLSearchParams({
    action: "query",
    list: "geosearch",
    gscoord: `${lat}|${lng}`,
    gsradius: String(radiusMeters),
    gslimit: String(limit),
    format: "json",
    origin: "*",
  });
  const url = `https://${lang}.wikipedia.org/w/api.php?${params.toString()}`;
  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as GeosearchResponse;
  return (data.query?.geosearch ?? []).map((g) => g.title);
}

/**
 * 場所名で Wikipedia (ja/en) の代表画像候補を取得。
 * 直接ヒット 2 + 検索ヒット 2 で最大 4 件。
 */
async function fetchWikipediaTitleAll(
  title: string,
  signal?: AbortSignal
): Promise<WikipediaImage[]> {
  const out: WikipediaImage[] = [];
  const tasks = [
    fetchSummary("ja", title, signal).catch(() => null),
    fetchSummary("en", title, signal).catch(() => null),
    fetchSearchTopTitle("ja", title, signal)
      .then((t) =>
        t && t !== title ? fetchSummary("ja", t, signal) : null
      )
      .catch(() => null),
    fetchSearchTopTitle("en", title, signal)
      .then((t) =>
        t && t !== title ? fetchSummary("en", t, signal) : null
      )
      .catch(() => null),
  ];
  const results = await Promise.all(tasks);
  for (const r of results) {
    if (r) out.push(r);
  }
  return out;
}

/**
 * 座標から近い Wikipedia 記事の画像を最大 4 件取得。
 */
async function fetchWikipediaGeoAll(
  lat: number,
  lng: number,
  signal?: AbortSignal,
  maxImages = 4
): Promise<WikipediaImage[]> {
  const out: WikipediaImage[] = [];
  for (const lang of ["ja", "en"] as const) {
    if (out.length >= maxImages) break;
    const titles = await fetchGeosearchTitles(lang, lat, lng, signal).catch(
      () => []
    );
    const summaries = await Promise.all(
      titles.slice(0, 6).map((t) =>
        fetchSummary(lang, t, signal).catch(() => null)
      )
    );
    for (const s of summaries) {
      if (!s) continue;
      out.push(s);
      if (out.length >= maxImages) break;
    }
  }
  return out;
}

// =====================================================================
// Wikimedia Commons
// =====================================================================

type CommonsImageInfo = {
  thumburl?: string;
  url?: string;
  descriptionurl?: string;
  extmetadata?: Record<string, { value?: string }>;
};

type CommonsResponse = {
  query?: {
    pages?: Record<
      string,
      {
        title?: string;
        imageinfo?: CommonsImageInfo[];
      }
    >;
  };
};

function stripHtml(s: string | undefined): string | undefined {
  if (!s) return undefined;
  return s
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchCommonsAllNearby(
  lat: number,
  lng: number,
  signal?: AbortSignal,
  radiusMeters = 500,
  maxImages = 6
): Promise<WikipediaImage[]> {
  const params = new URLSearchParams({
    action: "query",
    generator: "geosearch",
    ggsradius: String(radiusMeters),
    ggscoord: `${lat}|${lng}`,
    ggsnamespace: "6",
    ggslimit: "20",
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiurlwidth: "800",
    format: "json",
    origin: "*",
  });
  const url = `https://commons.wikimedia.org/w/api.php?${params.toString()}`;
  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as CommonsResponse;
  const pages = data.query?.pages;
  if (!pages) return [];
  const out: WikipediaImage[] = [];
  for (const key of Object.keys(pages)) {
    const p = pages[key];
    const info = p.imageinfo?.[0];
    if (!info) continue;
    const imageUrl = info.thumburl ?? info.url;
    if (!imageUrl) continue;
    if (!/\.(jpe?g|png|webp|gif)$/i.test(imageUrl)) continue;
    const rawTitle = p.title ?? "Wikimedia Commons";
    out.push({
      imageUrl,
      pageTitle: rawTitle.replace(/^File:/, "").replace(/_/g, " "),
      pageUrl:
        info.descriptionurl ??
        `https://commons.wikimedia.org/wiki/${encodeURIComponent(rawTitle)}`,
      source: "wikimedia-commons",
      attribution: stripHtml(info.extmetadata?.Artist?.value),
    });
    if (out.length >= maxImages) break;
  }
  return out;
}

// =====================================================================
// Mapillary
// =====================================================================

type MapillaryResponse = {
  data?: Array<{
    id: string;
    thumb_1024_url?: string;
    thumb_2048_url?: string;
    creator?: { username?: string };
  }>;
};

async function callMapillary(
  params: URLSearchParams,
  signal?: AbortSignal
): Promise<MapillaryResponse | null> {
  const url = `https://graph.mapillary.com/images?${params.toString()}`;
  const res = await fetch(url, { signal });
  if (!res.ok) {
    console.warn(
      "[my9places] Mapillary API request failed:",
      res.status,
      await res.text().catch(() => "")
    );
    return null;
  }
  return (await res.json()) as MapillaryResponse;
}

/**
 * Mapillaryから座標近くの実写真を最大 N 件取得。
 *  1) lat/lng/radius=25 で精密に検索
 *  2) ヒットしなければ bbox(~440m四方) で広域検索
 */
async function fetchMapillaryAllNearby(
  lat: number,
  lng: number,
  signal?: AbortSignal,
  maxImages = 6
): Promise<WikipediaImage[]> {
  if (!MAPILLARY_TOKEN) {
    console.info("[my9places] Mapillary token missing - skipping");
    return [];
  }
  const fields = "id,thumb_1024_url,thumb_2048_url,creator";

  const radiusParams = new URLSearchParams({
    fields,
    lat: String(lat),
    lng: String(lng),
    radius: "25",
    limit: "20",
    access_token: MAPILLARY_TOKEN,
  });
  let data = await callMapillary(radiusParams, signal);
  let items =
    data?.data?.filter((i) => i.thumb_1024_url || i.thumb_2048_url) ?? [];
  console.info(
    `[my9places] Mapillary radius found ${items.length} near ${lat},${lng}`
  );

  if (items.length === 0) {
    const delta = 0.002; // 約220m × 2 = 440m
    const bboxParams = new URLSearchParams({
      fields,
      bbox: `${lng - delta},${lat - delta},${lng + delta},${lat + delta}`,
      limit: "30",
      access_token: MAPILLARY_TOKEN,
    });
    data = await callMapillary(bboxParams, signal);
    items =
      data?.data?.filter((i) => i.thumb_1024_url || i.thumb_2048_url) ?? [];
    console.info(
      `[my9places] Mapillary bbox found ${items.length} near ${lat},${lng}`
    );
  }

  return items.slice(0, maxImages).map((item) => ({
    imageUrl: (item.thumb_1024_url ?? item.thumb_2048_url) as string,
    pageTitle: "Street view (Mapillary)",
    pageUrl: `https://www.mapillary.com/app/?focus=photo&pKey=${item.id}`,
    source: "mapillary",
    attribution: item.creator?.username,
  }));
}

// =====================================================================
// Pexels / Unsplash
// =====================================================================

type PexelsResponse = {
  photos?: Array<{
    id: number;
    url?: string;
    src?: { large?: string; medium?: string; original?: string };
    alt?: string;
    photographer?: string;
  }>;
};

async function searchPexelsAll(
  query: string,
  signal?: AbortSignal,
  perPage = 4
): Promise<WikipediaImage[]> {
  if (!PEXELS_KEY) return [];
  const params = new URLSearchParams({
    query,
    per_page: String(perPage),
    orientation: "landscape",
  });
  const url = `https://api.pexels.com/v1/search?${params.toString()}`;
  const res = await fetch(url, {
    signal,
    headers: { Authorization: PEXELS_KEY },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as PexelsResponse;
  const photos = data.photos ?? [];
  const out: WikipediaImage[] = [];
  for (const p of photos) {
    const imageUrl = p.src?.large ?? p.src?.medium ?? p.src?.original;
    if (!imageUrl) continue;
    out.push({
      imageUrl,
      pageTitle: p.alt || `${query} (Pexels)`,
      pageUrl: p.url ?? "https://www.pexels.com/",
      source: "pexels",
      attribution: p.photographer,
    });
  }
  return out;
}

type UnsplashResponse = {
  results?: Array<{
    id: string;
    description?: string | null;
    alt_description?: string | null;
    urls?: { regular?: string; full?: string; small?: string };
    links?: { html?: string };
    user?: { name?: string; username?: string };
  }>;
};

async function searchUnsplashAll(
  query: string,
  signal?: AbortSignal,
  perPage = 4
): Promise<WikipediaImage[]> {
  if (!UNSPLASH_KEY) return [];
  const params = new URLSearchParams({
    query,
    per_page: String(perPage),
    orientation: "landscape",
  });
  const url = `https://api.unsplash.com/search/photos?${params.toString()}`;
  const res = await fetch(url, {
    signal,
    headers: { Authorization: `Client-ID ${UNSPLASH_KEY}` },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as UnsplashResponse;
  const photos = data.results ?? [];
  const out: WikipediaImage[] = [];
  for (const p of photos) {
    const imageUrl = p.urls?.regular ?? p.urls?.full;
    if (!imageUrl) continue;
    out.push({
      imageUrl,
      pageTitle: p.description || p.alt_description || query,
      pageUrl: p.links?.html ?? "https://unsplash.com/",
      source: "unsplash",
      attribution: p.user?.name ?? p.user?.username,
    });
  }
  return out;
}

// =====================================================================
// Public API: 複数候補をまとめて取得
// =====================================================================

function mergeOrderedDeduped(
  mapillary: WikipediaImage[],
  wikiTitle: WikipediaImage[],
  wikiGeo: WikipediaImage[],
  commons: WikipediaImage[],
  pexels: WikipediaImage[],
  unsplash: WikipediaImage[]
): WikipediaImage[] {
  const ordered: WikipediaImage[] = [];
  if (mapillary.length > 0) ordered.push(mapillary[0]);
  ordered.push(
    ...wikiTitle,
    ...wikiGeo,
    ...mapillary.slice(1),
    ...commons,
    ...pexels,
    ...unsplash
  );
  const seen = new Set<string>();
  const deduped: WikipediaImage[] = [];
  for (const img of ordered) {
    if (seen.has(img.imageUrl)) continue;
    seen.add(img.imageUrl);
    deduped.push(img);
  }
  return deduped;
}

export type FindPlaceImageOptions = {
  lat?: number;
  lng?: number;
  signal?: AbortSignal;
  /** 各ソースの取得完了ごとに呼ぶ。早いソース（Wikipedia等）で先に UI を更新できる。 */
  onPartial?: (images: WikipediaImage[]) => void;
};

/**
 * 全ソースを並列に呼び出して候補画像を集める。
 * 並び順:
 *   [0]    Mapillary 1枚目 (メイン候補)
 *   [1..]  Wikipedia(タイトル) → Wikipedia(geosearch) → Mapillary残り → Commons → Pexels → Unsplash
 *  Mapillary が無い場合は Wikipedia 系がメインになる。
 */
export async function findPlaceImages(
  title: string,
  options: FindPlaceImageOptions = {}
): Promise<WikipediaImage[]> {
  const { lat, lng, signal, onPartial } = options;
  const cleaned = title.trim();
  const hasCoords = lat !== undefined && lng !== undefined;

  const buckets = {
    wikiTitle: [] as WikipediaImage[],
    wikiGeo: [] as WikipediaImage[],
    commons: [] as WikipediaImage[],
    mapillary: [] as WikipediaImage[],
    pexels: [] as WikipediaImage[],
    unsplash: [] as WikipediaImage[],
  };

  const emit = () => {
    if (!onPartial) return;
    onPartial(
      mergeOrderedDeduped(
        buckets.mapillary,
        buckets.wikiTitle,
        buckets.wikiGeo,
        buckets.commons,
        buckets.pexels,
        buckets.unsplash
      )
    );
  };

  const settle = (key: keyof typeof buckets, p: Promise<WikipediaImage[]>) =>
    p
      .then((items) => {
        buckets[key] = items;
        emit();
      })
      .catch(() => {
        buckets[key] = [];
        emit();
      });

  await Promise.all([
    settle(
      "wikiTitle",
      cleaned
        ? fetchWikipediaTitleAll(cleaned, signal)
        : Promise.resolve<WikipediaImage[]>([])
    ),
    settle(
      "wikiGeo",
      hasCoords
        ? fetchWikipediaGeoAll(lat!, lng!, signal)
        : Promise.resolve<WikipediaImage[]>([])
    ),
    settle(
      "commons",
      hasCoords
        ? fetchCommonsAllNearby(lat!, lng!, signal)
        : Promise.resolve<WikipediaImage[]>([])
    ),
    settle(
      "mapillary",
      hasCoords
        ? fetchMapillaryAllNearby(lat!, lng!, signal)
        : Promise.resolve<WikipediaImage[]>([])
    ),
    settle(
      "pexels",
      cleaned
        ? searchPexelsAll(cleaned, signal)
        : Promise.resolve<WikipediaImage[]>([])
    ),
    settle(
      "unsplash",
      cleaned
        ? searchUnsplashAll(cleaned, signal)
        : Promise.resolve<WikipediaImage[]>([])
    ),
  ]);

  return mergeOrderedDeduped(
    buckets.mapillary,
    buckets.wikiTitle,
    buckets.wikiGeo,
    buckets.commons,
    buckets.pexels,
    buckets.unsplash
  );
}

/** 後方互換用: 1枚だけ返す。新規コードは findPlaceImages を使う。 */
export async function findPlaceImage(
  title: string,
  options: FindPlaceImageOptions = {}
): Promise<WikipediaImage | null> {
  const all = await findPlaceImages(title, options);
  return all[0] ?? null;
}
